/**
 * The single generation entry point.
 *
 * Every app AutoForge builds goes through `unifiedGenerator.generate()`:
 *
 * 1. A specialist `generatorType` from the recommender (saas, workflow,
 *    agent, api) routes straight to that generator.
 * 2. Otherwise the mode decides: PREVIEW (mock-data UI), PERSONAL
 *    (localStorage tool), or SINGLE_USER / SAAS (managed stack). AUTO asks
 *    the AI classifier, with keyword rules as the fallback.
 * 3. SINGLE_USER / SAAS prompts get integration modules, then either one
 *    Bolt pass or, for complex prompts (or generatorType "orchestrated"),
 *    the multi-agent orchestrator.
 *
 * Generators here only produce files. Job status and file storage belong
 * to `runGenerationJob` (src/lib/generation/run-job.ts).
 */

import { boltGenerator, GeneratedFile, GenerationResult, StreamCallbacks } from './bolt-generator';
import { personalToolGenerator } from './personal-tool-generator';
import { saasGenerator } from './saas-generator';
import { workflowGenerator } from './workflow-generator';
import { agentGenerator } from './agent-generator';
import { apiGenerator } from './api-generator';
import { dynamicModuleGenerator, DynamicModule, DynamicModuleGenerator } from './dynamic-module-generator';
import { multiAgentOrchestrator, MultiAgentResult } from './orchestrator/multi-agent-orchestrator';
import { classifyPromptMode, ClassificationResult } from './mode-classifier';

// ============================================================================
// PUBLIC TYPES
// ============================================================================

export const GENERATION_MODES = ['AUTO', 'PREVIEW', 'PERSONAL', 'SINGLE_USER', 'SAAS'] as const;
export type RequestedMode = (typeof GENERATION_MODES)[number];
export type ResolvedMode = Exclude<RequestedMode, 'AUTO'>;

/** Generator types the recommender can ask for. */
export const GENERATOR_TYPES = ['bolt', 'saas', 'workflow', 'agent', 'api', 'orchestrated'] as const;
export type GeneratorType = (typeof GENERATOR_TYPES)[number];

export type GenerationStrategy =
  | 'preview'
  | 'personal'
  | 'simple'
  | 'multi-agent'
  | 'saas-generator'
  | 'workflow-generator'
  | 'agent-generator'
  | 'api-generator';

export interface GenerateOptions {
  mode?: RequestedMode;
  generatorType?: GeneratorType;
  callbacks?: GenerationCallbacks;
}

export interface GenerationCallbacks extends StreamCallbacks {
  onModeSelected?: (mode: ResolvedMode) => void;
  onStrategySelected?: (strategy: GenerationStrategy) => void;
  onClassificationResult?: (result: ClassificationResult) => void;
  onComplexityAnalysis?: (analysis: ComplexityAnalysis) => void;
  onModulesDetected?: (modules: DynamicModule[]) => void;
}

export type AppGenerationResult = (GenerationResult | MultiAgentResult) & {
  mode: ResolvedMode;
  strategy: GenerationStrategy;
};

// ============================================================================
// COMPLEXITY DETECTION
// ============================================================================

export interface ComplexityAnalysis {
  score: number;  // 0-100
  isComplex: boolean;
  reasons: string[];
}

function analyzePromptComplexity(prompt: string): ComplexityAnalysis {
  const lower = prompt.toLowerCase();
  let score = 0;
  const reasons: string[] = [];
  
  // Length-based scoring
  const wordCount = prompt.split(/\s+/).length;
  if (wordCount > 100) {
    score += 20;
    reasons.push('Long detailed prompt');
  } else if (wordCount > 50) {
    score += 10;
    reasons.push('Detailed prompt');
  }
  
  // Feature count (numbered lists, bullet points)
  const listItems = (prompt.match(/(\d+\.|[-•])\s+/g) || []).length;
  if (listItems >= 5) {
    score += 25;
    reasons.push(`${listItems} distinct features requested`);
  } else if (listItems >= 3) {
    score += 15;
    reasons.push(`${listItems} features requested`);
  }
  
  // Multi-page indicators
  const pageKeywords = ['dashboard', 'settings', 'page', 'screen', 'view', 'panel', 'section'];
  const pageMatches = pageKeywords.filter(k => lower.includes(k)).length;
  if (pageMatches >= 3) {
    score += 20;
    reasons.push('Multiple pages/views required');
  }
  
  // Integration complexity
  const integrationKeywords = [
    'api', 'webhook', 'integration', 'connect', 'sync',
    'stripe', 'payment', 'billing', 'subscription',
    'auth', 'authentication', 'login', 'signup',
    'database', 'prisma', 'storage',
    'websocket', 'real-time', 'realtime', 'live',
    'mt4', 'mt5', 'broker', 'trading',
  ];
  const integrationMatches = integrationKeywords.filter(k => lower.includes(k)).length;
  if (integrationMatches >= 4) {
    score += 25;
    reasons.push('Complex integrations required');
  } else if (integrationMatches >= 2) {
    score += 15;
    reasons.push('Multiple integrations needed');
  }
  
  // Domain complexity
  const complexDomains = [
    'saas', 'platform', 'marketplace', 'copier', 'automation',
    'crm', 'erp', 'inventory', 'booking', 'scheduling',
    'analytics', 'reporting', 'monitoring',
  ];
  const domainMatches = complexDomains.filter(k => lower.includes(k)).length;
  if (domainMatches >= 2) {
    score += 15;
    reasons.push('Complex domain requirements');
  }
  
  // Multi-user/role indicators
  const roleKeywords = ['admin', 'user', 'master', 'follower', 'subscriber', 'manager', 'team'];
  const roleMatches = roleKeywords.filter(k => lower.includes(k)).length;
  if (roleMatches >= 2) {
    score += 10;
    reasons.push('Multiple user roles');
  }
  
  // "Complete" or "full" indicators
  if (lower.includes('complete') || lower.includes('full') || lower.includes('entire')) {
    score += 10;
    reasons.push('Comprehensive application requested');
  }
  
  return {
    score: Math.min(score, 100),
    isComplex: score >= 40,
    reasons,
  };
}


// ============================================================================
// UNIFIED GENERATOR
// ============================================================================

const SPECIALISTS = {
  saas: { strategy: 'saas-generator', mode: 'SAAS', generator: saasGenerator },
  workflow: { strategy: 'workflow-generator', mode: 'SINGLE_USER', generator: workflowGenerator },
  agent: { strategy: 'agent-generator', mode: 'SINGLE_USER', generator: agentGenerator },
  api: { strategy: 'api-generator', mode: 'SINGLE_USER', generator: apiGenerator },
} as const;

export class UnifiedGenerator {
  async generate(prompt: string, options: GenerateOptions = {}): Promise<AppGenerationResult> {
    const { generatorType, callbacks } = options;
    const requestedMode = options.mode ?? 'AUTO';

    // ------------------------------------------------------------------
    // 1. Specialist generators requested by the recommender
    // ------------------------------------------------------------------
    if (generatorType && generatorType in SPECIALISTS) {
      const specialist = SPECIALISTS[generatorType as keyof typeof SPECIALISTS];
      console.log(`\n🎯 Specialist generator: ${specialist.strategy}`);
      callbacks?.onModeSelected?.(specialist.mode);
      callbacks?.onStrategySelected?.(specialist.strategy);
      const result = await specialist.generator.generate(prompt, callbacks);
      return { ...result, mode: specialist.mode, strategy: specialist.strategy };
    }

    // ------------------------------------------------------------------
    // 2. Preview: mock data, no integrations
    // ------------------------------------------------------------------
    if (requestedMode === 'PREVIEW') {
      console.log(`\n🎬 PREVIEW MODE (mock data, no integrations)`);
      callbacks?.onModeSelected?.('PREVIEW');
      callbacks?.onStrategySelected?.('preview');
      callbacks?.onProgress?.('Generating preview with mock data...');
      const result = await boltGenerator.generate(prompt, callbacks, { preview: true });
      return { ...result, mode: 'PREVIEW', strategy: 'preview' };
    }

    // ------------------------------------------------------------------
    // 3. Resolve the mode (AI classifier, keyword fallback)
    // ------------------------------------------------------------------
    let mode: Exclude<ResolvedMode, 'PREVIEW'>;
    if (requestedMode === 'AUTO') {
      callbacks?.onProgress?.('Analyzing prompt with AI classifier...');
      const classification = await classifyPromptMode(prompt);
      if (classification) {
        mode = classification.mode;
        console.log(`   ✓ AI classification: ${mode} (${(classification.confidence * 100).toFixed(0)}% confident)`);
        callbacks?.onClassificationResult?.(classification);
      } else {
        mode = this.determineMode(prompt);
      }
    } else {
      mode = requestedMode;
    }

    console.log(`\n🎯 GENERATION MODE: ${mode}`);
    callbacks?.onModeSelected?.(mode);

    if (mode === 'PERSONAL') {
      callbacks?.onStrategySelected?.('personal');
      callbacks?.onProgress?.('Generating personal tool...');
      const result = await personalToolGenerator.generate(prompt, callbacks);
      return { ...result, mode, strategy: 'personal' };
    }

    // ------------------------------------------------------------------
    // 4. SINGLE_USER / SAAS: integration modules + bolt or multi-agent
    // ------------------------------------------------------------------
    const singleUser = mode === 'SINGLE_USER';

    callbacks?.onProgress?.('Analyzing required integrations...');
    const moduleResult = await dynamicModuleGenerator.generateModules(prompt);
    const modules = moduleResult.modules;
    callbacks?.onModulesDetected?.(modules);

    let enhancedPrompt = prompt;
    if (modules.length > 0) {
      enhancedPrompt = `${prompt}\n\n${DynamicModuleGenerator.getModulesPrompt(modules)}`;
      callbacks?.onProgress?.(`Generated ${modules.length} integration modules...`);
    }

    const complexity = analyzePromptComplexity(prompt);
    callbacks?.onComplexityAnalysis?.(complexity);

    const skipQualityAgents = process.env.SKIP_QUALITY_CHECKS === 'true';
    const useMultiAgent =
      !skipQualityAgents && (generatorType === 'orchestrated' || complexity.isComplex);

    let result: GenerationResult | MultiAgentResult;
    let strategy: GenerationStrategy;

    if (useMultiAgent) {
      strategy = 'multi-agent';
      callbacks?.onStrategySelected?.(strategy);
      callbacks?.onProgress?.(`Complex application (score ${complexity.score}). Running the multi-agent pipeline...`);
      result = await multiAgentOrchestrator.generate(enhancedPrompt, callbacks, { singleUser });
    } else {
      strategy = 'simple';
      callbacks?.onStrategySelected?.(strategy);
      callbacks?.onProgress?.('Starting single-pass generation...');
      result = await boltGenerator.generate(enhancedPrompt, callbacks, { singleUser });
    }

    if (result.success && modules.length > 0) {
      await this.addModuleFiles(result.files, modules);
    }

    return { ...result, mode, strategy };
  }

  /** Append generated integration modules and their npm dependencies. */
  private async addModuleFiles(files: GeneratedFile[], modules: DynamicModule[]): Promise<void> {
    for (const file of DynamicModuleGenerator.getModuleFiles(modules)) {
      files.push({ path: file.path, content: file.content, language: 'typescript' });
    }

    const packageJsonFile = files.find((f) => f.path === 'package.json');
    const moduleDeps = DynamicModuleGenerator.getAllDependencies(modules);
    if (!packageJsonFile || moduleDeps.length === 0) return;

    try {
      const packageJson = JSON.parse(packageJsonFile.content);
      packageJson.dependencies = packageJson.dependencies || {};
      for (const dep of moduleDeps) {
        if (packageJson.dependencies[dep]) continue;
        if (await this.validateNpmPackage(dep)) {
          packageJson.dependencies[dep] = 'latest';
        } else {
          console.warn(`   ⚠️  Skipping package that is not on npm: ${dep}`);
        }
      }
      packageJsonFile.content = JSON.stringify(packageJson, null, 2);
    } catch (error) {
      console.error('   Failed to add module dependencies to package.json:', error);
    }
  }

  /**
   * Validate if an npm package actually exists
   * Checks npm registry to prevent adding fake/hallucinated packages
   */
  private async validateNpmPackage(packageName: string): Promise<boolean> {
    try {
      // Basic validation: check format
      if (!packageName || typeof packageName !== 'string') {
        return false;
      }

      // Reject packages with invalid characters (except @scope/name format)
      if (!/^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/.test(packageName)) {
        console.warn(`   Invalid package name format: ${packageName}`);
        return false;
      }

      // Check npm registry
      const response = await fetch(`https://registry.npmjs.org/${encodeURIComponent(packageName)}`);

      if (response.status === 200) {
        return true; // Package exists
      } else if (response.status === 404) {
        console.warn(`   Package not found on npm: ${packageName}`);
        return false;
      } else {
        // If npm is down or we get an error, log but don't fail
        console.warn(`   Could not verify package ${packageName} (status ${response.status}), skipping`);
        return false;
      }
    } catch (error) {
      console.warn(`   Error validating package ${packageName}:`, error);
      return false; // Fail safe - don't add unverified packages
    }
  }

  /**
   * Determine the generation mode based on prompt analysis
   *
   * PERSONAL: Simple browser tools (calculator, timer, todo)
   * - No backend needed
   * - localStorage only
   * - Basic code quality
   *
   * SINGLE_USER: Production-grade app for one user
   * - Needs backend/database (API integrations, real-time, complex logic)
   * - No multi-tenant features
   * - Industry-level code quality (tests, security, type-safety)
   *
   * SAAS: Multi-tenant platform
   * - Explicit monetization intent ("subscription", "billing", "sell")
   * - User management needs ("sign up", "user registration")
   * - Multi-user references
   *
   * Returns 'PERSONAL' | 'SINGLE_USER' | 'SAAS'
   */
  private determineMode(prompt: string): 'PERSONAL' | 'SINGLE_USER' | 'SAAS' {
    const lower = prompt.toLowerCase();

    // ========================================================================
    // STEP 1: Check for explicit SAAS indicators (monetization intent)
    // ========================================================================
    const saasKeywords = [
      'saas',
      'subscription',
      'multi-user',
      'multi-tenant',
      'sign up',
      'signup',
      'user registration',
      'user accounts',
      'billing',
      'payments',
      'stripe',
      'landing page',
      'pricing page',
      'monetize',
      'sell access',
      'sell to',
      'checkout',
    ];

    const matchedSaasKeyword = saasKeywords.find(keyword => lower.includes(keyword));
    if (matchedSaasKeyword) {
      console.log(`   ✓ SAAS keyword detected: "${matchedSaasKeyword}" → Multi-tenant platform`);
      return 'SAAS';
    }

    // ========================================================================
    // STEP 2: Check if backend/database is needed (SINGLE_USER indicators)
    // ========================================================================
    const backendIndicators = [
      // API integrations (need server-side keys)
      'api', 'integration', 'webhook', 'connect to', 'sync with',

      // Real-time features (need WebSocket server)
      'real-time', 'realtime', 'live', 'websocket', 'streaming',

      // Database requirements
      'database', 'postgres', 'supabase', 'store data', 'persist',

      // Trading/financial (needs backend)
      'trading', 'trades', 'broker', 'mt4', 'mt5', 'forex',
      'master account', 'follower account', 'copy trad',

      // Complex domains (usually need backend)
      'crm', 'erp', 'inventory', 'booking', 'scheduling',
      'automation', 'workflow', 'pipeline',

      // File processing (needs server)
      'pdf generation', 'generate pdf', 'report generation',
      'email send', 'notification', 'sms',

      // AI/ML (needs backend)
      'ai assistant', 'chatbot', 'gpt', 'claude', 'llm',
      'machine learning', 'vector database', 'embeddings',
    ];

    const matchedBackendIndicator = backendIndicators.find(indicator => lower.includes(indicator));
    if (matchedBackendIndicator) {
      console.log(`   ✓ Backend indicator detected: "${matchedBackendIndicator}" → Production-grade single-user`);
      return 'SINGLE_USER';
    }

    // Check for "account" or "user" references (even for own accounts)
    // This catches "my master account", "my follower accounts" etc.
    const accountRefs = (lower.match(/\b(account|user)s?\b/g) || []).length;
    if (accountRefs >= 3) {
      console.log(`   ✓ Multiple account references (${accountRefs}) → Production-grade single-user`);
      return 'SINGLE_USER';
    }

    // ========================================================================
    // STEP 3: Default to PERSONAL for simple tools
    // ========================================================================
    console.log(`   ✓ Simple browser tool detected → localStorage personal tool`);
    return 'PERSONAL';
  }
}

export const unifiedGenerator = new UnifiedGenerator();

export type { GeneratedFile, GenerationResult, StreamCallbacks };
