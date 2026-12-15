/**
 * Runs one generation job end to end: generate files, measure them, store
 * the result on the GenerationJob row.
 *
 * Both the API route (in-process, after the response is sent) and the
 * Trigger.dev task call this, so a job behaves the same wherever it runs.
 */
import { prisma } from '@/lib/prisma';
import { getCachedGeneration, cacheGeneration } from '@/lib/generation-cache';
import {
  unifiedGenerator,
  type GeneratorType,
  type RequestedMode,
  type ResolvedMode,
} from './unified-generator';
import type { GeneratedFile } from './bolt-generator';
import { buildQualityReport, type QualityReport } from './quality-report';

export interface GenerationJobInput {
  jobId: string;
  prompt: string;
  mode: RequestedMode;
  generatorType?: GeneratorType;
}

export interface GenerationJobOutput {
  success: boolean;
  fileCount: number;
  mode?: ResolvedMode;
  error?: string;
}

export async function runGenerationJob(input: GenerationJobInput): Promise<GenerationJobOutput> {
  const { jobId, prompt, mode, generatorType } = input;
  const log = (message: string) => console.log(`[generation ${jobId}] ${message}`);

  try {
    let files: GeneratedFile[];
    let resolvedMode: ResolvedMode | undefined;
    let qualityReport: QualityReport;

    const cached = await getCachedGeneration(prompt, mode, generatorType);
    if (cached) {
      log('using cached result');
      files = cached.files.map((f) => ({ ...f, language: f.language || 'typescript' }));
      resolvedMode = cached.classificationType as ResolvedMode | undefined;
      qualityReport = await buildQualityReport(files);
    } else {
      const result = await unifiedGenerator.generate(prompt, {
        mode,
        generatorType,
        callbacks: {
          onProgress: log,
          onModeSelected: (m) => log(`mode: ${m}`),
          onStrategySelected: (s) => log(`strategy: ${s}`),
        },
      });

      if (!result.success || result.files.length === 0) {
        throw new Error(result.error || 'No files were generated');
      }

      files = result.files;
      resolvedMode = result.mode;
      qualityReport = await buildQualityReport(files, 'aiReview' in result ? result.aiReview : null);

      await cacheGeneration(prompt, mode, files, generatorType, result.tokensUsed, result.mode, [result.strategy]);
    }

    await prisma.generatedFile.deleteMany({ where: { generationJobId: jobId } });
    await prisma.generatedFile.createMany({
      data: files.map((file) => ({
        generationJobId: jobId,
        path: file.path,
        content: file.content,
        language: file.language || 'typescript',
        size: file.content.length,
      })),
      skipDuplicates: true,
    });

    await prisma.generationJob.update({
      where: { id: jobId },
      data: {
        status: 'COMPLETED',
        generationCompletedAt: new Date(),
        filesJson: JSON.stringify(files),
        completedModules: files.length,
        totalModules: files.length,
        qualityReport: qualityReport as object,
        ...(resolvedMode ? { generationMode: resolvedMode } : {}),
      },
    });

    log(`completed: ${files.length} files`);
    return { success: true, fileCount: files.length, mode: resolvedMode };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error(`[generation ${jobId}] failed:`, error);

    await prisma.generationJob
      .update({
        where: { id: jobId },
        data: { status: 'FAILED', errorLog: message, generationCompletedAt: new Date() },
      })
      .catch((dbError: { code?: string }) => {
        // P2025: the job was deleted (e.g. merged as a duplicate) meanwhile.
        if (dbError.code !== 'P2025') console.error('Failed to mark job as failed:', dbError);
      });

    return { success: false, fileCount: 0, error: message };
  }
}
