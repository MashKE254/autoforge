import NextAuth, { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import GithubProvider from "next-auth/providers/github";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { Adapter, AdapterAccount } from "next-auth/adapters";

// CRITICAL FIX:
// Import the global prisma client using a relative path to avoid
// circular dependency errors with the '@/' alias.
// This file is at: src/app/api/auth/[...nextauth]/
// The client is at: src/lib/prisma.ts
import { prisma } from "../../../../lib/prisma";

// DO NOT DO THIS (This was the bug causing the "connection closed" error):
// import { PrismaClient } from "@prisma/client";
// const prisma = new PrismaClient();

import {
  hasOAuthCredentials,
  pickAccountColumns,
  pickVerifiedGitHubEmail,
  type GitHubEmail,
} from "../../../../lib/auth/oauth";

const prismaAdapter = PrismaAdapter(prisma) as Adapter;

// Drop token fields the Account table has no column for, so account
// creation doesn't fail when a provider adds one.
const adapter: Adapter = {
  ...prismaAdapter,
  linkAccount: (account: AdapterAccount) => prismaAdapter.linkAccount!(pickAccountColumns(account)),
};

const providers: NextAuthOptions["providers"] = [];

// Only offer providers that are configured, so a missing key can't show a
// button that always fails. The login page lists what's offered here.
if (hasOAuthCredentials(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET)) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      // Google and GitHub sign-ins with the same verified email address
      // share one AutoForge account (see the signIn callback).
      allowDangerousEmailAccountLinking: true,
    })
  );
}

if (hasOAuthCredentials(process.env.GITHUB_CLIENT_ID, process.env.GITHUB_CLIENT_SECRET)) {
  const github = GithubProvider({
    clientId: process.env.GITHUB_CLIENT_ID!,
    clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    allowDangerousEmailAccountLinking: true,
  });
  providers.push({
    ...github,
    // The stock provider can use an unverified primary address. Accounts are
    // linked by email, so only a verified address is accepted.
    userinfo: {
      url: "https://api.github.com/user",
      async request({ client, tokens }) {
        const profile = await client.userinfo(tokens.access_token!);
        const res = await fetch("https://api.github.com/user/emails", {
          headers: {
            Authorization: `token ${tokens.access_token}`,
            Accept: "application/vnd.github+json",
          },
        });
        profile.email =
          (res.ok ? pickVerifiedGitHubEmail((await res.json()) as GitHubEmail[]) : null) ??
          undefined;
        return profile;
      },
    },
  });
}

export const authOptions: NextAuthOptions = {
  adapter,
  providers,
  session: {
    strategy: "jwt",
  },
  useSecureCookies: process.env.NODE_ENV === "production",
  pages: {
    signIn: '/login',
    error: '/login', // Error code passed in query string as ?error=
    // No newUser page: new users go to the page they were heading to, like
    // returning users.
  },
  callbacks: {
    // Require a verified email address. Sign-ins are linked by email, so an
    // unverified address could take over someone else's account.
    // Returning false shows the login page with ?error=AccessDenied.
    async signIn({ user, account, profile }) {
      if (account?.provider === "google") {
        return (profile as { email_verified?: boolean } | undefined)?.email_verified === true;
      }
      if (account?.provider === "github") {
        return Boolean(user.email); // set only from a verified address above
      }
      return true;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.sub as string;
      }
      return session;
    },
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
      }
      return token;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };

