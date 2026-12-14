import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingRoleSelector } from "@/components/auth/onboarding-role-selector";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Choose Your Role",
};

export default async function OnboardingPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  if (session.user.role === "TEACHER") {
    redirect("/teacher/dashboard");
  }

  if (session.user.role === "STUDENT") {
    redirect("/student/dashboard");
  }

  return <OnboardingRoleSelector userName={session.user.name} />;
}
