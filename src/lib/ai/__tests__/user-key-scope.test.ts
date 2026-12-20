import { describe, expect, it, vi } from 'vitest';

vi.mock('@anthropic-ai/sdk', () => {
  class APIError extends Error {
    constructor(public status: number, message: string) {
      super(message);
    }
  }
  return {
    default: class {
      static APIError = APIError;
      apiKey: string | undefined;
      constructor(opts?: { apiKey?: string }) {
        this.apiKey = opts?.apiKey;
      }
    },
  };
});

process.env.ANTHROPIC_API_KEY = 'platform-key';
const Anthropic = (await import('@anthropic-ai/sdk')).default as unknown as {
  APIError: new (status: number, message: string) => Error;
};
const { getAnthropicClient, withAnthropicKey, userKeyErrorMessage } = await import('../claude');

const keyInUse = () => (getAnthropicClient() as unknown as { apiKey: string }).apiKey;
const tick = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('withAnthropicKey', () => {
  it('uses the platform key outside a scope', () => {
    expect(keyInUse()).toBe('platform-key');
  });

  it('uses the user key for every call inside the scope, across awaits', async () => {
    const seen = await withAnthropicKey('user-key', async () => {
      const before = keyInUse();
      await tick(5);
      return [before, keyInUse()];
    });
    expect(seen).toEqual(['user-key', 'user-key']);
    expect(keyInUse()).toBe('platform-key');
  });

  it('keeps concurrent scopes and unscoped calls apart', async () => {
    const run = (key: string, delay: number) =>
      withAnthropicKey(key, async () => {
        await tick(delay);
        return keyInUse();
      });
    const unscoped = (async () => {
      await tick(3);
      return keyInUse();
    })();

    expect(await Promise.all([run('alice', 10), run('bob', 1), unscoped])).toEqual([
      'alice',
      'bob',
      'platform-key',
    ]);
  });
});

describe('userKeyErrorMessage', () => {
  it('recognises a rejected key from the error or its message text', () => {
    expect(userKeyErrorMessage(new Anthropic.APIError(401, 'nope'))).toMatch(/key was rejected/);
    expect(
      userKeyErrorMessage(
        new Error('401 {"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}')
      )
    ).toMatch(/key was rejected/);
  });

  it('recognises an empty credit balance', () => {
    expect(
      userKeyErrorMessage('400 Your credit balance is too low to access the Anthropic API.')
    ).toMatch(/out of credit/);
  });

  it('ignores other errors', () => {
    expect(userKeyErrorMessage(new Error('overloaded'))).toBeNull();
    expect(userKeyErrorMessage(new Anthropic.APIError(529, 'overloaded'))).toBeNull();
  });
});
