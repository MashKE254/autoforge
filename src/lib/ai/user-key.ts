/**
 * A user's own Anthropic API key ("bring your own key").
 *
 * Stored encrypted (AES-256-GCM, src/lib/encryption.ts) in the
 * IntegrationCredential table, one row per user. Generation and edits run
 * on it through withAnthropicKey() in src/lib/ai/claude.ts.
 */
import { prisma } from '@/lib/prisma';
import { decrypt, encrypt } from '@/lib/encryption';

const INTEGRATION_ID = 'anthropic';

export interface UserKeyStatus {
  hasKey: boolean;
  /** Last 4 characters, for display. Never the key itself. */
  last4: string | null;
}

/** The user's decrypted key, or null if they haven't saved one. */
export async function getUserAnthropicKey(userId: string): Promise<string | null> {
  const row = await prisma.integrationCredential.findUnique({
    where: { userId_integrationId: { userId, integrationId: INTEGRATION_ID } },
    select: { apiKey: true, isActive: true },
  });
  if (!row?.isActive || !row.apiKey) return null;
  return decrypt(row.apiKey);
}

export async function getUserAnthropicKeyStatus(userId: string): Promise<UserKeyStatus> {
  const row = await prisma.integrationCredential.findUnique({
    where: { userId_integrationId: { userId, integrationId: INTEGRATION_ID } },
    select: { isActive: true, metadata: true },
  });
  if (!row?.isActive) return { hasKey: false, last4: null };
  const last4 = (row.metadata as { last4?: string } | null)?.last4 ?? null;
  return { hasKey: true, last4 };
}

export async function saveUserAnthropicKey(userId: string, apiKey: string): Promise<UserKeyStatus> {
  const last4 = apiKey.slice(-4);
  const data = {
    type: 'api-key',
    apiKey: encrypt(apiKey),
    metadata: { last4 },
    isActive: true,
  };
  await prisma.integrationCredential.upsert({
    where: { userId_integrationId: { userId, integrationId: INTEGRATION_ID } },
    create: { userId, integrationId: INTEGRATION_ID, ...data },
    update: data,
  });
  return { hasKey: true, last4 };
}

export async function deleteUserAnthropicKey(userId: string): Promise<void> {
  await prisma.integrationCredential.deleteMany({
    where: { userId, integrationId: INTEGRATION_ID },
  });
}
