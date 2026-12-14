import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginTabs } from "@/components/auth/login-tabs";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Student Code Sign In",
};

export default async function StudentCodeLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (session?.user?.id) {
    if (session.user.role === "TEACHER") {
      redirect("/teacher/dashboard");
    }
    if (session.user.role === "STUDENT") {
      redirect("/student/dashboard");
    }
    redirect("/onboarding");
  }

  const params = await searchParams;

  return (
    <LoginTabs defaultTab="student-code" oauthError={params.error ?? null} />
  );
}
