import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import type { Adapter } from "next-auth/adapters";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import {
  computeAccessCodeDigest,
  timingSafeStringEqual,
} from "@/lib/access-code";
import { authConfig } from "@/lib/auth.config";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  clearRateLimit,
  consumeRateLimit,
} from "@/lib/rate-limit";
import {
  normalizeName,
  studentCodeLoginSchema,
} from "@/server/validators/auth";

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  secret: env.AUTH_SECRET,
  adapter: PrismaAdapter(prisma) as Adapter,
  providers: [
    Google({
      clientId: env.AUTH_GOOGLE_ID,
      clientSecret: env.AUTH_GOOGLE_SECRET,
    }),
    Credentials({
      id: "student-code",
      name: "Student Access Code",
      credentials: {
        name: { label: "Full Name", type: "text" },
        accessCode: { label: "8-Digit Access Code", type: "text" },
      },
      async authorize(credentials, request) {
        const ip = getClientIp(request);
        const rateLimitKey = `student-login:${ip}`;
        const LOGIN_LIMIT = 5;
        const LOGIN_WINDOW_MS = 15 * 60 * 1000;

        const limitCheck = await checkRateLimit({
          key: rateLimitKey,
          limit: LOGIN_LIMIT,
          windowMs: LOGIN_WINDOW_MS,
          consume: false,
        });
        if (!limitCheck.allowed) {
          return null;
        }

        const parsed = studentCodeLoginSchema.safeParse(credentials);
        if (!parsed.success) {
          await consumeRateLimit(rateLimitKey, LOGIN_LIMIT, LOGIN_WINDOW_MS);
          return null;
        }

        const normalizedInputName = normalizeName(parsed.data.name);
        const digest = computeAccessCodeDigest(parsed.data.accessCode);

        const user = await prisma.user.findUnique({
          where: { accessCodeDigest: digest },
          select: {
            id: true,
            name: true,
            normalizedName: true,
            email: true,
            image: true,
            role: true,
            teacherCode: true,
            studentLinks: {
              where: { status: "APPROVED" },
              select: { id: true },
              take: 1,
            },
          },
        });

        const isValidStudent =
          user !== null &&
          user.role === "STUDENT" &&
          user.normalizedName !== null &&
          timingSafeStringEqual(user.normalizedName, normalizedInputName) &&
          user.studentLinks.length > 0;

        if (!isValidStudent) {
          await consumeRateLimit(rateLimitKey, LOGIN_LIMIT, LOGIN_WINDOW_MS);
          return null;
        }

        await clearRateLimit(rateLimitKey);

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          teacherCode: user.teacherCode,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.role = user.role ?? null;
        token.teacherCode = user.teacherCode ?? null;
      }

      if (trigger === "update" && typeof token.id === "string") {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id },
          select: { role: true, teacherCode: true },
        });
        if (dbUser) {
          token.role = dbUser.role;
          token.teacherCode = dbUser.teacherCode;
        }
      }

      return token;
    },
  },
});
