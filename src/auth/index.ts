import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";

/**
 * Auth.js with GitHub provider.
 * Env: AUTH_SECRET, AUTH_GITHUB_ID, AUTH_GITHUB_SECRET, DATABASE_URL.
 * Persists githubId on User from the GitHub account id.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  trustHost: true,
  providers: [
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
      profile(profile) {
        return {
          id: String(profile.id),
          name: profile.name ?? profile.login,
          email: profile.email,
          image: profile.avatar_url,
          githubId: String(profile.id),
        };
      },
    }),
  ],
  pages: {
    signIn: "/signin",
  },
  events: {
    async createUser({ user }) {
      // PrismaAdapter may not map custom profile fields; ensure githubId
      // is set from the linked GitHub account when available.
      if (user.id && !user.githubId) {
        const account = await prisma.account.findFirst({
          where: { userId: user.id, provider: "github" },
        });
        if (account) {
          await prisma.user.update({
            where: { id: user.id },
            data: { githubId: account.providerAccountId },
          });
        }
      }
    },
    async linkAccount({ user, account }) {
      if (account.provider === "github" && user.id) {
        await prisma.user.update({
          where: { id: user.id },
          data: { githubId: account.providerAccountId },
        });
      }
    },
  },
  callbacks: {
    session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
        session.user.githubId = user.githubId ?? null;
        session.user.githubInstallationId =
          (
            user as {
              githubInstallationId?: string | null;
            }
          ).githubInstallationId ?? null;
      }
      return session;
    },
  },
});
