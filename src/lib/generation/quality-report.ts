/**
 * Quality report for a generated app.
 *
 * This replaces the old 0-100 "quality scores", which were not measurements:
 * "test coverage" was test files divided by source files, the "Lighthouse"
 * score was 70 plus 5 per optimization, and type safety started at 70.
 *
 * The report keeps three things apart:
 * - `measured`: deterministic checks run on the final files, every time.
 * - `aiReview`: findings the AI review passes reported (multi-agent runs
 *   only). Counts of what the model said, not verified facts.
 * - `notMeasured`: what nobody checked, so the UI never implies otherwise.
 *
 * There is no overall score or grade on purpose.
 */

import type { GeneratedFile } from './bolt-generator';
import type { ValidationIssue, Validator } from './validators/types';
import { syntaxValidator } from './validators/syntax-validator';
import { completenessValidator } from './validators/completeness-validator';
import { nextjsValidator } from './validators/nextjs-validator';
import { dependencyValidator } from './validators/dependency-validator';
import { importValidator } from './validators/import-validator';

const VALIDATORS: Validator[] = [
  syntaxValidator,
  completenessValidator,
  nextjsValidator,
  dependencyValidator,
  importValidator,
];

const MAX_EXAMPLES = 10;

/** Comment markers that mean "this part was not actually written". */
const PLACEHOLDER_PATTERNS: RegExp[] = [
  /\/\/\s*(TODO|FIXME)\b.*$/gim,
  /\/\/\s*(implement this|coming soon|replace with real)\b.*$/gim,
  /throw new Error\(\s*['"`]Not implemented['"`]\s*\)/gi,
];

const SOURCE_FILE = /\.(ts|tsx|js|jsx)$/;
const TEST_FILE = /(\.|\/)(test|spec)\.(ts|tsx|js|jsx)$|\/__tests__\//;
const NON_TESTABLE = /(\.d\.ts$|\.config\.(ts|js|mjs)$|(^|\/)(middleware|layout|loading|error|not-found)\.(ts|tsx)$)/;

export interface IssueExample {
  file: string;
  line?: number;
  message: string;
}

export interface CountBySeverity {
  [severity: string]: number;
}

export interface AiReviewSummary {
  note: string;
  security?: { findings: CountBySeverity; filesRewritten: number };
  codeReview?: { findings: CountBySeverity };
  accessibility?: { findings: CountBySeverity; filesRewritten: number };
  completeness?: { findings: CountBySeverity };
  performance?: { suggestionsApplied: number; filesRewritten: number };
  typeSafety?: { routersAdded: number; schemasAdded: number };
  tests?: { testFilesAdded: number };
}

export interface QualityReport {
  version: 1;
  generatedAt: string;
  measured: {
    files: number;
    validation: {
      errors: number;
      warnings: number;
      byCheck: Record<string, { errors: number; warnings: number }>;
      examples: IssueExample[];
    };
    placeholders: {
      count: number;
      examples: IssueExample[];
    };
    tests: {
      testFiles: number;
      sourceFiles: number;
      /** Source files with a test file of the same base name. Tests were not run. */
      sourceFilesWithTestFile: number;
    };
  };
  aiReview: AiReviewSummary | null;
  notMeasured: string[];
}

const NOT_MEASURED = [
  'Whether the app builds or runs (no build or install is run)',
  'Test results and line coverage (tests are generated, never run)',
  'Runtime performance and Lighthouse scores',
  'Accessibility conformance (no automated audit such as axe is run)',
  'Security beyond the static checks and AI review listed here',
];

export function countBySeverity<T extends { severity: string }>(items: T[]): CountBySeverity {
  const counts: CountBySeverity = {};
  for (const item of items) {
    counts[item.severity] = (counts[item.severity] ?? 0) + 1;
  }
  return counts;
}

/** Number of files in `after` whose content differs from `before`. */
export function countChangedFiles(before: GeneratedFile[], after: GeneratedFile[]): number {
  const original = new Map(before.map((f) => [f.path, f.content]));
  return after.filter((f) => original.has(f.path) && original.get(f.path) !== f.content).length;
}

function baseName(path: string): string {
  const file = path.split('/').pop() ?? path;
  return file.replace(/\.(test|spec)(?=\.)/, '').replace(/\.(ts|tsx|js|jsx)$/, '').toLowerCase();
}

function scanPlaceholders(files: GeneratedFile[]) {
  const examples: IssueExample[] = [];
  let count = 0;

  for (const file of files) {
    if (!SOURCE_FILE.test(file.path)) continue;
    const lines = file.content.split('\n');
    lines.forEach((line, index) => {
      for (const pattern of PLACEHOLDER_PATTERNS) {
        pattern.lastIndex = 0;
        if (pattern.test(line)) {
          count++;
          if (examples.length < MAX_EXAMPLES) {
            examples.push({ file: file.path, line: index + 1, message: line.trim().slice(0, 160) });
          }
          break;
        }
      }
    });
  }

  return { count, examples };
}

function countTests(files: GeneratedFile[]) {
  const testFiles = files.filter((f) => TEST_FILE.test(f.path));
  const sourceFiles = files.filter(
    (f) => SOURCE_FILE.test(f.path) && !TEST_FILE.test(f.path) && !NON_TESTABLE.test(f.path)
  );
  const testedNames = new Set(testFiles.map((f) => baseName(f.path)));

  return {
    testFiles: testFiles.length,
    sourceFiles: sourceFiles.length,
    sourceFilesWithTestFile: sourceFiles.filter((f) => testedNames.has(baseName(f.path))).length,
  };
}

async function runValidators(files: GeneratedFile[]) {
  const byCheck: Record<string, { errors: number; warnings: number }> = {};
  const all: ValidationIssue[] = [];

  for (const validator of VALIDATORS) {
    let issues: ValidationIssue[];
    try {
      issues = (await validator.validate(files)).issues;
    } catch (error) {
      issues = [
        {
          severity: 'error',
          type: 'validator-error',
          message: `Check could not run: ${error instanceof Error ? error.message : 'unknown error'}`,
          file: 'system',
          fixable: false,
        },
      ];
    }
    byCheck[validator.name] = {
      errors: issues.filter((i) => i.severity === 'error').length,
      warnings: issues.filter((i) => i.severity === 'warning').length,
    };
    all.push(...issues);
  }

  const errors = all.filter((i) => i.severity === 'error');
  const warnings = all.filter((i) => i.severity === 'warning');

  return {
    errors: errors.length,
    warnings: warnings.length,
    byCheck,
    examples: [...errors, ...warnings]
      .slice(0, MAX_EXAMPLES)
      .map((i) => ({ file: i.file, line: i.line, message: i.message })),
  };
}

export async function buildQualityReport(
  files: GeneratedFile[],
  aiReview: AiReviewSummary | null = null
): Promise<QualityReport> {
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    measured: {
      files: files.length,
      validation: await runValidators(files),
      placeholders: scanPlaceholders(files),
      tests: countTests(files),
    },
    aiReview,
    notMeasured: NOT_MEASURED,
  };
}

export const AI_REVIEW_NOTE =
  'Counts of findings reported by AI review passes. They are the model’s opinion, not verified results.';
