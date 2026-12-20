/**
 * MULTI-AGENT ORCHESTRATOR
 *
 * Runs specialized agents over a generated app:
 * 1. ArchitectAgent designs the structure
 * 2. BoltGenerator writes the initial code
 * 3. AccessibilityAgent -> SecurityAgent -> PerformanceAgent edit files,
 *    one after another so no agent overwrites another's edits. TestAgent
 *    and TypeSafetyAgent add new files alongside them.
 * 4. CodeReviewAgent and CompletenessAgent report findings
 * 5. DocumentationAgent writes docs
 *
 * The agents' findings are summarized in `aiReview`. They are what the
 * models reported, not verified results; measured checks are added by
 * buildQualityReport (src/lib/generation/quality-report.ts).
 */

import { GeneratedFile, GenerationResult, StreamCallbacks } from '../bolt-generator';
import { architectAgent, ArchitectureDesign } from '../agents/architect-agent';
import { testAgent } from '../agents/test-agent';
import { accessibilityAgent } from '../agents/accessibility-agent';
import { typeSafetyAgent } from '../agents/type-safety-agent';
import { securityAgent } from '../agents/security-agent';
import { performanceAgent } from '../agents/performance-agent';
import { codeReviewAgent } from '../agents/code-review-agent';
import { documentationAgent } from '../agents/documentation-agent';
import { completenessAgent } from '../agents/completeness-agent';
import { boltGenerator } from '../bolt-generator';
import {
  AI_REVIEW_NOTE,
  AiReviewSummary,
  countBySeverity,
  countChangedFiles,
} from '../quality-report';

// ============================================================================
// TYPES
// ============================================================================

export interface MultiAgentResult extends GenerationResult {
  architecture?: ArchitectureDesign;
  aiReview: AiReviewSummary | null;
  agentReports: {
    architecture?: string;
    testing?: string;
    accessibility?: string;
    typeSafety?: string;
    security?: string;
    performance?: string;
    codeReview?: string;
    documentation?: string;
    completeness?: string;
  };
}

export interface OrchestrationPhase {
  name: string;
  agent: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  duration?: number;
}

type OrchestratorCallbacks = StreamCallbacks & {
  onPhaseStart?: (phase: string, agent: string) => void;
  onPhaseComplete?: (phase: string, duration: number) => void;
};

// ============================================================================
// MULTI-AGENT ORCHESTRATOR
// ============================================================================

export class MultiAgentOrchestrator {
  private phases: OrchestrationPhase[] = [];

  async generate(
    prompt: string,
    callbacks?: OrchestratorCallbacks,
    options: { singleUser?: boolean } = {}
  ): Promise<MultiAgentResult> {
    callbacks?.onProgress?.('🚀 Starting multi-agent generation...');
    this.phases = this.initializePhases();

    try {
      // PHASE 1: ARCHITECTURE
      const architecture = await this.executePhase('Architecture Design', 'ArchitectAgent', () => {
        callbacks?.onProgress?.('🏗️  ArchitectAgent designing application architecture...');
        return architectAgent.design(prompt);
      }, callbacks);
      callbacks?.onProgress?.(`✅ Architecture: ${architecture.techStack.framework} + ${architecture.techStack.database}`);

      // PHASE 2: CODE GENERATION
      const initialCode = await this.executePhase('Code Generation', 'BoltGenerator', () =>
        boltGenerator.generate(
          prompt,
          { onProgress: (msg) => callbacks?.onProgress?.(`  → ${msg}`) },
          { singleUser: options.singleUser }
        ), callbacks);

      if (!initialCode.success) {
        throw new Error(initialCode.error || 'Code generation failed');
      }
      const baseFiles = initialCode.files;
      callbacks?.onProgress?.(`✅ Generated ${baseFiles.length} initial files`);

      // PHASE 3: ENHANCEMENT
      // Agents that rewrite existing files run in sequence on the latest
      // files; agents that only add new files run alongside them.
      callbacks?.onProgress?.('🔧 Running enhancement agents...');

      const editChain = async () => {
        const a11y = await this.executePhase('Accessibility Enhancement', 'AccessibilityAgent', () =>
          accessibilityAgent.enhanceAccessibility(baseFiles, {
            onProgress: (msg) => callbacks?.onProgress?.(`    ${msg}`),
          }), callbacks);
        const afterA11y = this.mergeFiles(baseFiles, a11y.enhancedFiles);

        const security = await this.executePhase('Security Scanning', 'SecurityAgent', () =>
          securityAgent.scan(afterA11y), callbacks);
        const afterSecurity = this.mergeFiles(afterA11y, security.fixedFiles);

        const performance = await this.executePhase('Performance Optimization', 'PerformanceAgent', () =>
          performanceAgent.optimize(afterSecurity), callbacks);
        const afterPerformance = this.mergeFiles(afterSecurity, performance.optimizedFiles);

        return { a11y, afterA11y, security, afterSecurity, performance, files: afterPerformance };
      };

      const [edits, testResult, typeSafetyResult] = await Promise.all([
        editChain(),
        this.executePhase('Test Generation', 'TestAgent', () =>
          testAgent.generateTests(baseFiles, {
            onProgress: (msg) => callbacks?.onProgress?.(`    ${msg}`),
          }), callbacks),
        this.executePhase('Type Safety Enhancement', 'TypeSafetyAgent', () =>
          typeSafetyAgent.enhanceTypeSafety(baseFiles, {
            onProgress: (msg) => callbacks?.onProgress?.(`    ${msg}`),
          }), callbacks),
      ]);

      let files = this.mergeFiles(edits.files, [
        ...testResult.testFiles,
        ...typeSafetyResult.tRPCRouters,
        ...typeSafetyResult.zodSchemas,
        ...typeSafetyResult.configFiles,
      ]);

      // PHASE 4: REVIEW (reports only, no edits)
      const codeReview = await this.executePhase('Code Review', 'CodeReviewAgent', () => {
        callbacks?.onProgress?.('📝 CodeReviewAgent reviewing code...');
        return codeReviewAgent.review(files);
      }, callbacks);

      // PHASE 5: DOCUMENTATION
      const docs = await this.executePhase('Documentation', 'DocumentationAgent', () =>
        documentationAgent.generate(files, architecture), callbacks);
      files = this.mergeFiles(files, docs.files);

      // PHASE 6: COMPLETENESS REVIEW
      const completeness = await this.executePhase('Completeness Review', 'CompletenessAgent', () =>
        completenessAgent.validate(files, {
          onProgress: (msg) => callbacks?.onProgress?.(`   ${msg}`),
        }), callbacks);

      const aiReview: AiReviewSummary = {
        note: AI_REVIEW_NOTE,
        accessibility: {
          findings: countBySeverity(edits.a11y.reports.flatMap((r) => r.issues)),
          filesRewritten: countChangedFiles(baseFiles, edits.afterA11y),
        },
        security: {
          findings: countBySeverity(edits.security.issues),
          filesRewritten: countChangedFiles(edits.afterA11y, edits.afterSecurity),
        },
        performance: {
          suggestionsApplied: edits.performance.optimizations.length,
          filesRewritten: countChangedFiles(edits.afterSecurity, edits.files),
        },
        codeReview: { findings: countBySeverity(codeReview.issues) },
        completeness: { findings: countBySeverity(completeness.issues) },
        typeSafety: {
          routersAdded: typeSafetyResult.tRPCRouters.length,
          schemasAdded: typeSafetyResult.zodSchemas.length,
        },
        tests: { testFilesAdded: testResult.testFiles.length },
      };

      callbacks?.onProgress?.(`\n🎉 Multi-agent generation complete: ${files.length} files`);

      return {
        success: true,
        files,
        tokensUsed: initialCode.tokensUsed,
        architecture,
        aiReview,
        agentReports: {
          architecture: `Architecture designed with ${architecture.techStack.framework}`,
          testing: testResult.summary,
          accessibility: edits.a11y.summary,
          typeSafety: typeSafetyResult.summary,
          security: `${edits.security.issues.length} issues reported, ${edits.security.fixedFiles.length} files rewritten`,
          performance: edits.performance.summary,
          codeReview: codeReview.summary,
          documentation: docs.summary,
          completeness: completeness.summary,
        },
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      callbacks?.onProgress?.(`❌ Multi-agent generation failed: ${errorMessage}`);
      return { success: false, files: [], error: errorMessage, aiReview: null, agentReports: {} };
    }
  }

  /**
   * Execute a phase and track progress
   */
  private async executePhase<T>(
    phaseName: string,
    agentName: string,
    executor: () => Promise<T>,
    callbacks?: OrchestratorCallbacks
  ): Promise<T> {
    const startTime = Date.now();

    const phase = this.phases.find(p => p.name === phaseName);
    if (phase) {
      phase.status = 'running';
    }

    callbacks?.onPhaseStart?.(phaseName, agentName);

    try {
      const result = await executor();

      const duration = Date.now() - startTime;

      if (phase) {
        phase.status = 'completed';
        phase.duration = duration;
        }

      callbacks?.onPhaseComplete?.(phaseName, duration);

      return result;
    } catch (error) {
      if (phase) {
        phase.status = 'failed';
      }
      throw error;
    }
  }

  /**
   * Initialize orchestration phases
   */
  private initializePhases(): OrchestrationPhase[] {
    return [
      { name: 'Architecture Design', agent: 'ArchitectAgent', status: 'pending' },
      { name: 'Code Generation', agent: 'BoltGenerator', status: 'pending' },
      { name: 'Test Generation', agent: 'TestAgent', status: 'pending' },
      { name: 'Accessibility Enhancement', agent: 'AccessibilityAgent', status: 'pending' },
      { name: 'Type Safety Enhancement', agent: 'TypeSafetyAgent', status: 'pending' },
      { name: 'Security Scanning', agent: 'SecurityAgent', status: 'pending' },
      { name: 'Performance Optimization', agent: 'PerformanceAgent', status: 'pending' },
      { name: 'Code Review', agent: 'CodeReviewAgent', status: 'pending' },
      { name: 'Documentation', agent: 'DocumentationAgent', status: 'pending' },
      { name: 'Completeness Review', agent: 'CompletenessAgent', status: 'pending' },
    ];
  }

  /**
   * Merge enhanced files with existing files (replace by path)
   */
  private mergeFiles(existing: GeneratedFile[], updates: GeneratedFile[]): GeneratedFile[] {
    const merged = [...existing];

    for (const update of updates) {
      const index = merged.findIndex(f => f.path === update.path);
      if (index >= 0) {
        merged[index] = update;
      } else {
        merged.push(update);
      }
    }

    return merged;
  }

  /**
   * Get current orchestration status
   */
  getStatus(): OrchestrationPhase[] {
    return this.phases;
  }
}

// Export singleton
export const multiAgentOrchestrator = new MultiAgentOrchestrator();
