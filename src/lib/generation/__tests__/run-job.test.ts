import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  generate: vi.fn(),
  update: vi.fn(),
  findUnique: vi.fn(),
  userKey: vi.fn(),
  deleteMany: vi.fn(),
  createMany: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    generationJob: { update: mocks.update, findUnique: mocks.findUnique },
    generatedFile: { deleteMany: mocks.deleteMany, createMany: mocks.createMany },
  },
}));
vi.mock('../unified-generator', () => ({ unifiedGenerator: { generate: mocks.generate } }));
vi.mock('@/lib/ai/user-key', () => ({ getUserAnthropicKey: mocks.userKey }));

const { runGenerationJob } = await import('../run-job');
const { getAnthropicClient } = await import('@/lib/ai/claude');

const REJECTED_KEY_ERROR =
  '401 {"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}';

describe('runGenerationJob', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.update.mockResolvedValue({});
    mocks.findUnique.mockResolvedValue({ userId: 'u1' });
    mocks.userKey.mockResolvedValue(null);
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

  it("runs generation on the owner's own key when they saved one", async () => {
    mocks.userKey.mockResolvedValue('sk-ant-user');
    let keyDuringGeneration: string | undefined;
    mocks.generate.mockImplementation(async () => {
      keyDuringGeneration = (getAnthropicClient() as unknown as { apiKey: string }).apiKey;
      return { success: true, files: [{ path: 'a.ts', content: 'export {}' }], mode: 'PERSONAL', strategy: 'personal' };
    });

    const out = await runGenerationJob({ jobId: 'job3', prompt: 'byok prompt one', mode: 'AUTO' });

    expect(out.success).toBe(true);
    expect(mocks.userKey).toHaveBeenCalledWith('u1');
    expect(keyDuringGeneration).toBe('sk-ant-user');
  });

  it("explains a rejected own key and doesn't retry on the platform key", async () => {
    mocks.userKey.mockResolvedValue('sk-ant-bad');
    mocks.generate.mockResolvedValue({ success: false, files: [], error: REJECTED_KEY_ERROR });

    const out = await runGenerationJob({ jobId: 'job4', prompt: 'byok prompt two', mode: 'AUTO' });

    expect(out.success).toBe(false);
    expect(mocks.generate).toHaveBeenCalledTimes(1);
    expect(mocks.update.mock.calls[0][0].data.errorLog).toMatch(/Anthropic API key was rejected/);
  });

  it("doesn't blame the user's key when the platform key fails", async () => {
    mocks.generate.mockResolvedValue({ success: false, files: [], error: REJECTED_KEY_ERROR });

    await runGenerationJob({ jobId: 'job5', prompt: 'byok prompt three', mode: 'AUTO' });

    expect(mocks.update.mock.calls[0][0].data.errorLog).toBe(REJECTED_KEY_ERROR);
  });
});
