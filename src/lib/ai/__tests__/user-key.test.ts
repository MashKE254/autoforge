import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  findUnique: vi.fn(),
  upsert: vi.fn(),
  deleteMany: vi.fn(),
}));
vi.mock('@/lib/prisma', () => ({ prisma: { integrationCredential: db } }));

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
const { getUserAnthropicKey, getUserAnthropicKeyStatus, saveUserAnthropicKey } = await import('../user-key');

describe('user Anthropic key storage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('stores the key encrypted and keeps only its last 4 characters in clear', async () => {
    const status = await saveUserAnthropicKey('u1', 'sk-ant-api03-secret-wxyz');
    expect(status).toEqual({ hasKey: true, last4: 'wxyz' });

    const saved = db.upsert.mock.calls[0][0];
    expect(saved.create.apiKey).not.toContain('secret');
    expect(saved.create).toMatchObject({ userId: 'u1', integrationId: 'anthropic', metadata: { last4: 'wxyz' } });

    db.findUnique.mockResolvedValue({ apiKey: saved.create.apiKey, isActive: true });
    expect(await getUserAnthropicKey('u1')).toBe('sk-ant-api03-secret-wxyz');
  });

  it('returns no key when none is saved or it was deactivated', async () => {
    db.findUnique.mockResolvedValue(null);
    expect(await getUserAnthropicKey('u1')).toBeNull();
    expect(await getUserAnthropicKeyStatus('u1')).toEqual({ hasKey: false, last4: null });

    db.findUnique.mockResolvedValue({ apiKey: 'x', isActive: false, metadata: { last4: 'abcd' } });
    expect(await getUserAnthropicKey('u1')).toBeNull();
  });
});
