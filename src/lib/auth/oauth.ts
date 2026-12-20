/**
 * Helpers for sign-in with Google and GitHub (NextAuth v4).
 *
 * Kept free of NextAuth and Prisma imports so they can be unit tested.
 */

/**
 * True when an OAuth client ID and secret are both set to real values.
 *
 * `.env.example` ships placeholders such as `your-google-client-id`. Copied
 * as-is they are "set", so the sign-in button showed and Google answered
 * `Error 401: invalid_client`. Placeholders now count as not configured.
 */
export function hasOAuthCredentials(
  clientId: string | undefined,
  clientSecret: string | undefined
): boolean {
  return [clientId, clientSecret].every((value) => {
    const v = value?.trim() ?? '';
    return v !== '' && !/^your[-_]|changeme|placeholder|^<.*>$/i.test(v);
  });
}

/** Columns of the Prisma `Account` model (prisma/schema.prisma). */
const ACCOUNT_COLUMNS = [
  'userId',
  'type',
  'provider',
  'providerAccountId',
  'refresh_token',
  'access_token',
  'expires_at',
  'token_type',
  'scope',
  'id_token',
  'session_state',
] as const;

/**
 * Keep only the fields the `Account` table has.
 *
 * NextAuth hands the adapter every field of the provider's token response.
 * Providers add fields over time (GitHub and Google can return
 * `refresh_token_expires_in`), and Prisma rejects unknown fields, which made
 * the first sign-in (account creation) fail with `OAuthCreateAccount`.
 */
export function pickAccountColumns<T extends Record<string, unknown>>(account: T): T {
  const picked: Record<string, unknown> = {};
  for (const key of ACCOUNT_COLUMNS) {
    const value = account[key];
    if (value === undefined) continue;
    // session_state is a string column; some providers send other types.
    picked[key] = key === 'session_state' && typeof value !== 'string' ? String(value) : value;
  }
  return picked as T;
}

export interface GitHubEmail {
  email: string;
  primary: boolean;
  verified: boolean;
}

/**
 * The address to use for a GitHub account: the primary address if it is
 * verified, otherwise any verified address. Unverified addresses are never
 * used, because accounts are linked by email address.
 */
export function pickVerifiedGitHubEmail(emails: GitHubEmail[]): string | null {
  const verified = emails.filter((e) => e.verified);
  return (verified.find((e) => e.primary) ?? verified[0])?.email ?? null;
}

/**
 * Where to send the user after sign-in. Accepts a path on this site or an
 * absolute URL on the same origin (the middleware sends absolute URLs);
 * anything else falls back to the dashboard.
 */
export function safeCallbackUrl(raw: string | null | undefined, origin: string): string {
  const fallback = '/dashboard';
  if (!raw) return fallback;
  if (raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/\\')) return raw;
  try {
    const url = new URL(raw);
    if (url.origin === origin) return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    // not a URL
  }
  return fallback;
}

/** Messages for the `?error=` codes NextAuth sends to the login page. */
export function signInErrorMessage(code: string): string {
  switch (code) {
    case 'OAuthSignin':
      return 'Could not start sign-in with that provider. Please try again.';
    case 'OAuthCallback':
    case 'Callback':
      return 'Sign-in was interrupted. Please try again.';
    case 'OAuthCreateAccount':
      return 'Could not create your account. Please try again or contact support.';
    case 'OAuthAccountNotLinked':
      return 'This email is already linked to another sign-in method. Use the one you signed up with.';
    case 'AccessDenied':
      return 'Sign-in needs a verified email address. Verify your email with the provider and try again.';
    case 'Configuration':
      return 'Sign-in is not configured on this server. Please contact support.';
    case 'SessionRequired':
      return 'Please sign in to access this page.';
    default:
      return 'Sign-in failed. Please try again.';
  }
}
