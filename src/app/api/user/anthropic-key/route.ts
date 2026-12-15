/**
 * The signed-in user's own Anthropic API key ("bring your own key").
 *
 * GET    → { hasKey, last4 }  (never the key itself)
 * POST   { apiKey } → checks the key with Anthropic, then stores it encrypted
 * DELETE → removes it; generation goes back to the platform key
 */
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import Anthropic from '@anthropic-ai/sdk';
import { authOptions } from '../../auth/[...nextauth]/route';
import { isEncryptionConfigured } from '@/lib/encryption';
import {
  deleteUserAnthropicKey,
  getUserAnthropicKeyStatus,
  saveUserAnthropicKey,
} from '@/lib/ai/user-key';

async function currentUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return session?.user?.id ?? null;
}

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json(await getUserAnthropicKeyStatus(userId));
}

export async function POST(request: NextRequest) {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!isEncryptionConfigured()) {
    // Never store a key unencrypted.
    return NextResponse.json(
      { error: 'Saving API keys is not available on this server yet.' },
      { status: 503 }
    );
  }

  const body = (await request.json().catch(() => null)) as { apiKey?: unknown } | null;
  const apiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';
  if (!apiKey) {
    return NextResponse.json({ error: 'Enter an API key.' }, { status: 400 });
  }

  // Check the key before storing it. Listing models costs nothing.
  try {
    await new Anthropic({ apiKey, maxRetries: 0 }).models.list({ limit: 1 });
  } catch (error) {
    if (
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError
    ) {
      return NextResponse.json(
        { error: 'Anthropic rejected this key. Check that you copied all of it.' },
        { status: 400 }
      );
    }
    console.error('Could not check Anthropic key:', error);
    return NextResponse.json(
      { error: 'Could not reach Anthropic to check the key. Please try again.' },
      { status: 502 }
    );
  }

  return NextResponse.json(await saveUserAnthropicKey(userId, apiKey));
}

export async function DELETE() {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  await deleteUserAnthropicKey(userId);
  return NextResponse.json({ hasKey: false, last4: null });
}
