import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";

/**
 * Edge-compatible Auth.js configuration.
 * Must NOT import Prisma, node:crypto, or any Node-only modules.
 */
export const authConfig = {
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
    Credentials({
      id: "student-code",
      name: "Student Access Code",
      credentials: {
        name: { label: "Full Name", type: "text" },
        accessCode: { label: "8-Digit Access Code", type: "text" },
      },
      // Actual verification runs in Node runtime inside src/lib/auth.ts
      authorize: async () => null,
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role ?? null;
        token.teacherCode = user.teacherCode ?? null;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        if (typeof token.id === "string") {
          session.user.id = token.id;
        }
        session.user.role = token.role ?? null;
        session.user.teacherCode = token.teacherCode ?? null;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
