import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  generate: vi.fn(),
  update: vi.fn(),
  deleteMany: vi.fn(),
  createMany: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    generationJob: { update: mocks.update },
    generatedFile: { deleteMany: mocks.deleteMany, createMany: mocks.createMany },
  },
}));
vi.mock('../unified-generator', () => ({ unifiedGenerator: { generate: mocks.generate } }));

const { runGenerationJob } = await import('../run-job');

describe('runGenerationJob', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.update.mockResolvedValue({});
  });

  it('stores files, the resolved mode and a quality report', async () => {
    mocks.generate.mockResolvedValue({
      success: true,
      files: [{ path: 'src/app/page.tsx', content: 'export default function P() { return null; }', language: 'typescript' }],
      tokensUsed: 5,
      mode: 'PERSONAL',
      strategy: 'personal',
    });

    const out = await runGenerationJob({ jobId: 'job1', prompt: 'a personal timer app', mode: 'AUTO' });

    expect(out).toEqual({ success: true, fileCount: 1, mode: 'PERSONAL' });
    expect(mocks.createMany).toHaveBeenCalled();
    const data = mocks.update.mock.calls[0][0].data;
    expect(data).toMatchObject({ status: 'COMPLETED', generationMode: 'PERSONAL', completedModules: 1 });
    expect(data.qualityReport.measured.files).toBe(1);
    expect(data.qualityReport.aiReview).toBeNull();
  });

  it('marks the job FAILED with the error when generation fails', async () => {
    mocks.generate.mockResolvedValue({ success: false, files: [], error: 'model refused', mode: 'SAAS', strategy: 'simple' });

    const out = await runGenerationJob({ jobId: 'job2', prompt: 'a different prompt here', mode: 'SAAS' });

    expect(out.success).toBe(false);
    expect(mocks.createMany).not.toHaveBeenCalled();
    expect(mocks.update.mock.calls[0][0].data).toMatchObject({ status: 'FAILED', errorLog: 'model refused' });
  });
});
