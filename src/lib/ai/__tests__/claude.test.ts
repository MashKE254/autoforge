import { beforeEach, describe, expect, it, vi } from 'vitest';

const stream = vi.fn();

vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    beta = { messages: { stream } };
  },
}));

const { generateText, ClaudeRefusalError, CLAUDE_MODELS } = await import('../claude');

function fakeStream(message: Record<string, unknown>) {
  return { on: vi.fn(), finalMessage: vi.fn().mockResolvedValue(message) };
}

const usage = { input_tokens: 10, output_tokens: 20 };

describe('generateText', () => {
  beforeEach(() => stream.mockReset());

  it('joins text blocks and skips thinking blocks', async () => {
    stream.mockReturnValue(
      fakeStream({
        model: CLAUDE_MODELS.generation,
        stop_reason: 'end_turn',
        usage,
        content: [
          { type: 'thinking', thinking: '' },
          { type: 'text', text: 'Hello ' },
          { type: 'text', text: 'world' },
        ],
      })
    );

    const result = await generateText({ prompt: 'hi', maxTokens: 1000, effort: 'low' });

    expect(result.text).toBe('Hello world');
    expect(result.truncated).toBe(false);
    expect(result.usage).toEqual({ inputTokens: 10, outputTokens: 20 });
  });

  it('sends effort, no temperature, and server-side fallback for the generation model', async () => {
    stream.mockReturnValue(fakeStream({ model: 'm', stop_reason: 'end_turn', usage, content: [] }));

    await generateText({ prompt: 'hi', maxTokens: 1000, effort: 'medium' });

    const params = stream.mock.calls[0][0];
    expect(params).toMatchObject({
      model: 'claude-sonnet-5-5',
      max_tokens: 1000,
      output_config: { effort: 'medium' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });
    expect(params).not.toHaveProperty('temperature');
  });

  it('does not request fallback for the fast model', async () => {
    stream.mockReturnValue(fakeStream({ model: 'm', stop_reason: 'end_turn', usage, content: [] }));

    await generateText({ tier: 'fast', prompt: 'hi', maxTokens: 1000, effort: 'low' });

    const params = stream.mock.calls[0][0];
    expect(params.model).toBe('claude-haiku-5-5');
    expect(params).not.toHaveProperty('fallbacks');
  });

  it('throws ClaudeRefusalError on a refusal', async () => {
    stream.mockReturnValue(
      fakeStream({
        model: 'm',
        stop_reason: 'refusal',
        stop_details: { type: 'refusal', category: 'cyber', explanation: 'no' },
        usage,
        content: [],
      })
    );

    await expect(generateText({ prompt: 'x', maxTokens: 10, effort: 'low' })).rejects.toBeInstanceOf(
      ClaudeRefusalError
    );
  });

  it('flags truncated output', async () => {
    stream.mockReturnValue(
      fakeStream({ model: 'm', stop_reason: 'max_tokens', usage, content: [{ type: 'text', text: 'cut' }] })
    );

    const result = await generateText({ prompt: 'x', maxTokens: 10, effort: 'low' });
    expect(result.truncated).toBe(true);
  });
});
