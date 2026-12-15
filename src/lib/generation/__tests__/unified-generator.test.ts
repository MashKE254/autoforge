import { beforeEach, describe, expect, it, vi } from 'vitest';

const ok = (name: string) => ({ success: true, files: [{ path: `${name}.ts`, content: '', language: 'typescript' }] });

const mocks = vi.hoisted(() => ({
  bolt: vi.fn(),
  personal: vi.fn(),
  saas: vi.fn(),
  workflow: vi.fn(),
  agent: vi.fn(),
  api: vi.fn(),
  multiAgent: vi.fn(),
  classify: vi.fn(),
  modules: vi.fn(),
}));

vi.mock('../bolt-generator', () => ({ boltGenerator: { generate: mocks.bolt } }));
vi.mock('../personal-tool-generator', () => ({ personalToolGenerator: { generate: mocks.personal } }));
vi.mock('../saas-generator', () => ({ saasGenerator: { generate: mocks.saas } }));
vi.mock('../workflow-generator', () => ({ workflowGenerator: { generate: mocks.workflow } }));
vi.mock('../agent-generator', () => ({ agentGenerator: { generate: mocks.agent } }));
vi.mock('../api-generator', () => ({ apiGenerator: { generate: mocks.api } }));
vi.mock('../orchestrator/multi-agent-orchestrator', () => ({ multiAgentOrchestrator: { generate: mocks.multiAgent } }));
vi.mock('../mode-classifier', () => ({ classifyPromptMode: mocks.classify }));
vi.mock('../dynamic-module-generator', () => ({
  dynamicModuleGenerator: { generateModules: mocks.modules },
  DynamicModuleGenerator: { getModulesPrompt: () => '', getModuleFiles: () => [], getAllDependencies: () => [] },
}));

const { unifiedGenerator } = await import('../unified-generator');

describe('unifiedGenerator.generate routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.bolt.mockResolvedValue(ok('bolt'));
    mocks.personal.mockResolvedValue(ok('personal'));
    mocks.saas.mockResolvedValue(ok('saas'));
    mocks.workflow.mockResolvedValue(ok('workflow'));
    mocks.agent.mockResolvedValue(ok('agent'));
    mocks.api.mockResolvedValue(ok('api'));
    mocks.multiAgent.mockResolvedValue({ ...ok('multi'), aiReview: null, agentReports: {} });
    mocks.modules.mockResolvedValue({ modules: [] });
    delete process.env.SKIP_QUALITY_CHECKS;
  });

  it.each([
    ['saas', mocks.saas, 'SAAS'],
    ['workflow', mocks.workflow, 'SINGLE_USER'],
    ['agent', mocks.agent, 'SINGLE_USER'],
    ['api', mocks.api, 'SINGLE_USER'],
  ] as const)('routes generatorType %s to its specialist', async (generatorType, generator, mode) => {
    const result = await unifiedGenerator.generate('build it', { generatorType });
    expect(generator).toHaveBeenCalledWith('build it', undefined);
    expect(result.mode).toBe(mode);
    expect(mocks.classify).not.toHaveBeenCalled();
  });

  it('PREVIEW uses one bolt pass with mock data', async () => {
    const result = await unifiedGenerator.generate('a dashboard', { mode: 'PREVIEW' });
    expect(mocks.bolt).toHaveBeenCalledWith('a dashboard', undefined, { preview: true });
    expect(result).toMatchObject({ mode: 'PREVIEW', strategy: 'preview' });
  });

  it('AUTO uses the classifier result', async () => {
    mocks.classify.mockResolvedValue({ mode: 'PERSONAL', confidence: 0.9, reasoning: '' });
    const result = await unifiedGenerator.generate('a timer', { mode: 'AUTO' });
    expect(mocks.personal).toHaveBeenCalled();
    expect(result.mode).toBe('PERSONAL');
  });

  it('AUTO falls back to keyword rules when the classifier fails', async () => {
    mocks.classify.mockResolvedValue(null);
    const result = await unifiedGenerator.generate('a saas with subscription billing', { mode: 'AUTO' });
    expect(result.mode).toBe('SAAS');
  });

  it('simple SINGLE_USER prompts get one bolt pass', async () => {
    const result = await unifiedGenerator.generate('notes app', { mode: 'SINGLE_USER' });
    expect(mocks.bolt).toHaveBeenCalledWith('notes app', undefined, { singleUser: true });
    expect(result.strategy).toBe('simple');
    expect(mocks.multiAgent).not.toHaveBeenCalled();
  });

  it('generatorType orchestrated runs the multi-agent pipeline', async () => {
    const result = await unifiedGenerator.generate('notes app', { mode: 'SAAS', generatorType: 'orchestrated' });
    expect(mocks.multiAgent).toHaveBeenCalledWith('notes app', undefined, { singleUser: false });
    expect(result.strategy).toBe('multi-agent');
  });

  it('SKIP_QUALITY_CHECKS forces the single pass', async () => {
    process.env.SKIP_QUALITY_CHECKS = 'true';
    await unifiedGenerator.generate('notes app', { mode: 'SAAS', generatorType: 'orchestrated' });
    expect(mocks.multiAgent).not.toHaveBeenCalled();
    expect(mocks.bolt).toHaveBeenCalled();
  });
});
