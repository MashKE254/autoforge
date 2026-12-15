/**
 * Single entry point for every Claude call AutoForge makes.
 *
 * - Model IDs live here (overridable with env vars), not scattered across files.
 * - Requests always stream and wait for the final message, so long outputs
 *   don't hit HTTP timeouts.
 * - Text is read from `text` blocks by type: current models can open a
 *   response with `thinking` blocks, so `content[0].text` is not safe.
 * - Refusals (`stop_reason: "refusal"`) raise ClaudeRefusalError instead of
 *   returning an empty string.
 * - The generation model gets server-side fallback, so a safety decline is
 *   retried on a fallback model inside the same call.
 */

import { AsyncLocalStorage } from 'node:async_hooks';
import Anthropic from '@anthropic-ai/sdk';
import type {
  BetaMessage,
  BetaMessageParam,
  BetaTextBlockParam,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';

export const CLAUDE_MODELS = {
  /** App generation, multi-agent passes, code edits, recommendations. */
  generation: process.env.CLAUDE_GENERATION_MODEL || 'claude-sonnet-5-5',
  /** Cheap, fast work: prompt classification and integration analysis. */
  fast: process.env.CLAUDE_FAST_MODEL || 'claude-haiku-5-5',
} as const;

export type ClaudeTier = keyof typeof CLAUDE_MODELS;
export type ClaudeEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

/** Models that accept `fallbacks: "default"`. */
const SERVER_FALLBACK_MODELS = new Set([
  'claude-sonnet-5-5',
  'claude-opus-5-5',
  'claude-opus-5',
  'claude-fable-5-1',
  'claude-fable-5-2',
]);

let sharedClient: Anthropic | null = null;

/** Client for a user's own API key, active inside withAnthropicKey(). */
const scopedClient = new AsyncLocalStorage<Anthropic>();

/**
 * The client for the current call: the user's own key inside
 * withAnthropicKey(), otherwise the platform key (ANTHROPIC_API_KEY).
 */
export function getAnthropicClient(): Anthropic {
  const scoped = scopedClient.getStore();
  if (scoped) return scoped;
  if (!sharedClient) {
    sharedClient = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return sharedClient;
}

/**
 * Run `fn` with every Claude call inside it (however deep) billed to
 * `apiKey`, a user's own Anthropic API key. Calls outside keep using the
 * platform key, including ones running at the same time.
 */
export function withAnthropicKey<T>(apiKey: string, fn: () => Promise<T>): Promise<T> {
  return scopedClient.run(new Anthropic({ apiKey }), fn);
}

/**
 * A message for errors that mean a user's own key can't be used, or null
 * for any other error. Accepts the error itself or its message: some
 * generators catch errors and pass on only the message text, which for API
 * errors holds the error type (e.g. `401 {"type":"error","error":
 * {"type":"authentication_error",...}}`).
 */
export function userKeyErrorMessage(error: unknown): string | null {
  const status = error instanceof Anthropic.APIError ? error.status : undefined;
  const text = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  if (status === 401 || status === 403 || /authentication_error|permission_error/.test(text)) {
    return 'Your Anthropic API key was rejected. Update it in Settings.';
  }
  if (/credit balance/i.test(text)) {
    return 'Your Anthropic account is out of credit. Add credit in the Anthropic Console or remove your key in Settings.';
  }
  return null;
}

export class ClaudeRefusalError extends Error {
  constructor(public readonly category: string | null, explanation?: string | null) {
    super(
      `Claude declined this request${category ? ` (${category})` : ''}` +
        (explanation ? `: ${explanation}` : '')
    );
    this.name = 'ClaudeRefusalError';
  }
}

export interface ClaudeTextRequest {
  tier?: ClaudeTier;
  /** A string, or text blocks (e.g. with cache_control) for caching. */
  system?: string | BetaTextBlockParam[];
  /** A single user prompt. Use `messages` instead for multi-turn input. */
  prompt?: string;
  messages?: BetaMessageParam[];
  /** Covers thinking plus the reply, so leave headroom. */
  maxTokens: number;
  effort: ClaudeEffort;
  /** Called with each chunk of reply text as it streams in. */
  onText?: (delta: string) => void;
}

export interface ClaudeTextResult {
  text: string;
  stopReason: string | null;
  /** True when the reply was cut off by `maxTokens`. */
  truncated: boolean;
  model: string;
  usage: { inputTokens: number; outputTokens: number };
}

export function textFromMessage(message: Pick<BetaMessage, 'content'>): string {
  return message.content
    .map((block) => (block.type === 'text' ? block.text : ''))
    .join('');
}

/**
 * Start a streaming request with AutoForge's defaults (model, effort,
 * server-side fallback). Iterate it for raw events, then pass it to
 * `finishStream` to get the final text and catch refusals.
 */
export function streamMessage(request: ClaudeTextRequest) {
  const tier = request.tier ?? 'generation';
  const model = CLAUDE_MODELS[tier];
  const messages: BetaMessageParam[] =
    request.messages ?? [{ role: 'user', content: request.prompt ?? '' }];

  const useFallback = tier === 'generation' && SERVER_FALLBACK_MODELS.has(model);

  const stream = getAnthropicClient().beta.messages.stream({
    model,
    max_tokens: request.maxTokens,
    ...(request.system ? { system: request.system } : {}),
    messages,
    output_config: { effort: request.effort },
    ...(useFallback
      ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
      : {}),
  });

  if (request.onText) {
    stream.on('text', request.onText);
  }

  return stream;
}

export async function finishStream(
  stream: ReturnType<typeof streamMessage>
): Promise<ClaudeTextResult> {
  const message = await stream.finalMessage();

  if (message.stop_reason === 'refusal') {
    const details = message.stop_details;
    throw new ClaudeRefusalError(details?.category ?? null, details?.explanation ?? null);
  }

  return {
    text: textFromMessage(message),
    stopReason: message.stop_reason,
    truncated: message.stop_reason === 'max_tokens',
    model: message.model,
    usage: {
      inputTokens: message.usage.input_tokens,
      outputTokens: message.usage.output_tokens,
    },
  };
}

export async function generateText(request: ClaudeTextRequest): Promise<ClaudeTextResult> {
  return finishStream(streamMessage(request));
}
