/**
 * AI prompt classifier: decides which generation mode a prompt needs.
 *
 * - PERSONAL: simple browser tools (calculator, timer)
 * - SINGLE_USER: production-grade apps for one user (trading system)
 * - SAAS: multi-tenant platforms to sell (CRM with billing)
 *
 * Also rates prompt quality and suggests enhancements for thin prompts.
 * Returns null when the classifier is unavailable; callers fall back to
 * keyword rules.
 */

import { generateText } from '@/lib/ai/claude';

// ============================================================================
// TYPES
// ============================================================================

export interface ClassificationResult {
  mode: 'PERSONAL' | 'SINGLE_USER' | 'SAAS';
  confidence: number; // 0-1 (0.95 = 95% confident)
  reasoning: string;
  promptQuality: 'EXCELLENT' | 'GOOD' | 'MINIMAL';
  suggestedEnhancements?: string[]; // 3-4 feature suggestions for simple prompts
  detectedFeatures: {
    needsBackend: boolean;
    needsDatabase: boolean;
    needsAuth: boolean;
    needsPayments: boolean;
    isMultiTenant: boolean;
  };
}

// ============================================================================
// CLASSIFICATION PROMPT
// ============================================================================

const CLASSIFICATION_SYSTEM_PROMPT = `You are an expert software architect analyzing user prompts to classify application types.

Your task: Determine the GENERATION MODE and PROMPT QUALITY.

## GENERATION MODES:

1. **PERSONAL** - Simple browser tools
   - No backend needed (pure client-side)
   - localStorage for data
   - Examples: calculator, timer, todo list, color picker

2. **SINGLE_USER** - Production-grade app for ONE user
   - Needs backend/database (API integrations, real-time, complex logic)
   - For the user's own use (NOT to sell to others)
   - Examples: "my trading system", "CRM for my business", "dashboard for my data"

3. **SAAS** - Multi-tenant platform
   - Explicit monetization intent (sell, subscription, billing)
   - User registration/authentication needed
   - Multiple users/organizations
   - Examples: "CRM to sell to companies", "SaaS with billing", "multi-tenant app"

## PROMPT QUALITY:

- **EXCELLENT**: Detailed (20+ words), specific features listed
- **GOOD**: Clear intent (10-20 words), some details
- **MINIMAL**: Too simple (< 10 words), vague

## OUTPUT FORMAT (JSON):

{
  "mode": "SINGLE_USER",
  "confidence": 0.95,
  "reasoning": "Prompt mentions 'my accounts' and 'trading' which needs backend for API integrations but no multi-user intent.",
  "promptQuality": "EXCELLENT",
  "suggestedEnhancements": ["Add emergency stop button", "Include P&L tracking", "Support multiple brokers"],
  "detectedFeatures": {
    "needsBackend": true,
    "needsDatabase": true,
    "needsAuth": false,
    "needsPayments": false,
    "isMultiTenant": false
  }
}

## DECISION RULES:

**SAAS if:**
- Contains: "subscription", "billing", "monetize", "sell to", "user registration", "sign up page", "multi-tenant"
- Confidence: 0.95+ (very confident)

**SINGLE_USER if:**
- Contains: "api", "real-time", "database", "trading", "crm", "dashboard", "my account"
- AND no SAAS keywords
- Confidence: 0.85-0.95

**PERSONAL if:**
- Simple tool: "calculator", "timer", "converter", "todo"
- No backend indicators
- Confidence: 0.90+

## PROMPT ENHANCEMENT:

For MINIMAL quality prompts, suggest 3-4 specific features to add.

**Good suggestions:**
- Specific, actionable features
- Relevant to the app type
- Short (3-5 words each)

**Bad suggestions:**
- Vague ("make it better")
- Too many (>4)
- Generic ("add dark mode")

CRITICAL: Return ONLY valid JSON, no markdown, no explanation.`;

// ============================================================================
// CLASSIFICATION
// ============================================================================

export async function classifyPromptMode(prompt: string): Promise<ClassificationResult | null> {
  try {
    const { text } = await generateText({
      tier: 'fast',
      effort: 'low',
      maxTokens: 4000,
      system: CLASSIFICATION_SYSTEM_PROMPT,
      prompt: `Classify this prompt:\n\n"${prompt}"\n\nReturn JSON only.`,
    });

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.warn('   Classifier returned no JSON, falling back to keyword rules');
      return null;
    }

    const result = JSON.parse(jsonMatch[0]) as ClassificationResult;
    if (!['PERSONAL', 'SINGLE_USER', 'SAAS'].includes(result.mode)) {
      result.mode = 'SINGLE_USER';
    }
    result.confidence = Math.max(0, Math.min(1, Number(result.confidence) || 0));
    return result;
  } catch (error) {
    console.warn('   Classifier unavailable, falling back to keyword rules:', error);
    return null;
  }
}
