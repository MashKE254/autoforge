import { describe, expect, it } from 'vitest';
import { buildQualityReport, countBySeverity, countChangedFiles } from '../quality-report';
import type { GeneratedFile } from '../bolt-generator';

const file = (path: string, content: string): GeneratedFile => ({ path, content, language: 'typescript' });

describe('buildQualityReport', () => {
  it('counts placeholder markers with file and line', async () => {
    const report = await buildQualityReport([
      file('src/lib/a.ts', 'export const a = 1;\n// TODO: wire this up\n'),
      file('src/lib/b.ts', "export function b() {\n  throw new Error('Not implemented');\n}\n"),
      file('README.md', '// TODO in docs is ignored'),
    ]);

    expect(report.measured.placeholders.count).toBe(2);
    expect(report.measured.placeholders.examples[0]).toMatchObject({ file: 'src/lib/a.ts', line: 2 });
  });

  it('counts source files that have a matching test file, without claiming coverage', async () => {
    const report = await buildQualityReport([
      file('src/lib/math.ts', 'export const add = (a: number, b: number) => a + b;'),
      file('src/lib/__tests__/math.test.ts', "import { add } from '../math';"),
      file('src/lib/strings.ts', 'export const up = (s: string) => s.toUpperCase();'),
      file('src/app/layout.tsx', 'export default function L() { return null; }'),
    ]);

    expect(report.measured.tests).toEqual({ testFiles: 1, sourceFiles: 2, sourceFilesWithTestFile: 1 });
    expect(report.notMeasured.join(' ')).toMatch(/never run/);
  });

  it('has no overall score or grade', async () => {
    const report = await buildQualityReport([file('src/a.ts', 'export {};')]);
    const json = JSON.stringify(report);
    expect(json).not.toMatch(/"(score|grade|overallScore)"/);
    expect(report.aiReview).toBeNull();
    expect(Object.keys(report.measured.validation.byCheck).length).toBeGreaterThan(0);
  });
});

describe('helpers', () => {
  it('countBySeverity groups findings', () => {
    expect(countBySeverity([{ severity: 'high' }, { severity: 'high' }, { severity: 'low' }])).toEqual({
      high: 2,
      low: 1,
    });
  });

  it('countChangedFiles ignores added files and unchanged ones', () => {
    const before = [file('a.ts', '1'), file('b.ts', '2')];
    const after = [file('a.ts', '1'), file('b.ts', 'changed'), file('c.ts', 'new')];
    expect(countChangedFiles(before, after)).toBe(1);
  });
});
