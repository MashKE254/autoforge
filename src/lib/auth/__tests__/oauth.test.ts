import { describe, expect, it } from 'vitest';
import {
  pickAccountColumns,
  pickVerifiedGitHubEmail,
  safeCallbackUrl,
  signInErrorMessage,
} from '../oauth';

describe('pickAccountColumns', () => {
  it('drops token fields the Account table has no column for', () => {
    const account = {
      userId: 'u1',
      type: 'oauth',
      provider: 'github',
      providerAccountId: '42',
      access_token: 'tok',
      token_type: 'bearer',
      scope: 'read:user,user:email',
      refresh_token_expires_in: 15897600,
    };
    expect(pickAccountColumns(account)).toEqual({
      userId: 'u1',
      type: 'oauth',
      provider: 'github',
      providerAccountId: '42',
      access_token: 'tok',
      token_type: 'bearer',
      scope: 'read:user,user:email',
    });
  });

  it('stores a non-string session_state as a string', () => {
    const picked = pickAccountColumns({ provider: 'google', session_state: 7 });
    expect(picked).toEqual({ provider: 'google', session_state: '7' });
  });
});

describe('pickVerifiedGitHubEmail', () => {
  it('prefers the verified primary address', () => {
    expect(
      pickVerifiedGitHubEmail([
        { email: 'other@example.com', primary: false, verified: true },
        { email: 'main@example.com', primary: true, verified: true },
      ])
    ).toBe('main@example.com');
  });

  it('never uses an unverified address, even the primary one', () => {
    expect(
      pickVerifiedGitHubEmail([
        { email: 'main@example.com', primary: true, verified: false },
        { email: 'backup@example.com', primary: false, verified: true },
      ])
    ).toBe('backup@example.com');
    expect(
      pickVerifiedGitHubEmail([{ email: 'main@example.com', primary: true, verified: false }])
    ).toBeNull();
  });
});

describe('safeCallbackUrl', () => {
  const origin = 'https://autoforge.example';

  it('keeps paths on this site, with their query', () => {
    expect(safeCallbackUrl('/pricing?plan=pro', origin)).toBe('/pricing?plan=pro');
  });

  it('turns a same-origin absolute URL (from the middleware) into a path', () => {
    expect(safeCallbackUrl('https://autoforge.example/generate?generator=saas', origin)).toBe(
      '/generate?generator=saas'
    );
  });

  it('rejects other sites and protocol-relative URLs', () => {
    expect(safeCallbackUrl('https://evil.example/steal', origin)).toBe('/dashboard');
    expect(safeCallbackUrl('//evil.example', origin)).toBe('/dashboard');
    expect(safeCallbackUrl('/\\evil.example', origin)).toBe('/dashboard');
    expect(safeCallbackUrl('javascript:alert(1)', origin)).toBe('/dashboard');
  });

  it('defaults to the dashboard', () => {
    expect(safeCallbackUrl(null, origin)).toBe('/dashboard');
  });
});

describe('signInErrorMessage', () => {
  it('explains a rejected unverified email', () => {
    expect(signInErrorMessage('AccessDenied')).toMatch(/verified email/);
  });
});
