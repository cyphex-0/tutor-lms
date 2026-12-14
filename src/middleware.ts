import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const session = req.auth;
  const isAuthenticated = Boolean(session?.user?.id);
  const role = session?.user?.role ?? null;

  const isLoginRoute = pathname === "/login" || pathname.startsWith("/login/");
  const isOnboardingRoute = pathname === "/onboarding";
  const isTeacherRoute =
    pathname === "/teacher" || pathname.startsWith("/teacher/");
  const isStudentRoute =
    pathname === "/student" || pathname.startsWith("/student/");

  if (!isAuthenticated) {
    if (isTeacherRoute || isStudentRoute || isOnboardingRoute) {
      return NextResponse.redirect(new URL("/login", req.nextUrl.origin));
    }
    return NextResponse.next();
  }

  if (role === null) {
    if (!isOnboardingRoute) {
      return NextResponse.redirect(new URL("/onboarding", req.nextUrl.origin));
    }
    return NextResponse.next();
  }

  if (role === "TEACHER") {
    if (isStudentRoute || isOnboardingRoute || isLoginRoute) {
      return NextResponse.redirect(
        new URL("/teacher/dashboard", req.nextUrl.origin),
      );
    }
    return NextResponse.next();
  }

  if (role === "STUDENT") {
    if (isTeacherRoute || isOnboardingRoute || isLoginRoute) {
      return NextResponse.redirect(
        new URL("/student/dashboard", req.nextUrl.origin),
      );
    }
    return NextResponse.next();
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/teacher/:path*",
    "/student/:path*",
    "/onboarding",
    "/login/:path*",
  ],
};
