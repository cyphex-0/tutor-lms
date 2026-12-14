"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  AlertCircle,
  BookOpen,
  Check,
  GraduationCap,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { completeOnboarding } from "@/server/actions/onboarding";

type OnboardingRole = "TEACHER" | "STUDENT";

interface RoleOption {
  role: OnboardingRole;
  title: string;
  description: string;
  highlights: readonly string[];
  icon: typeof GraduationCap;
}

const ROLE_OPTIONS: readonly RoleOption[] = [
  {
    role: "TEACHER",
    title: "I am a Teacher",
    description:
      "Manage your student roster, assign subjects, and run timed exams.",
    highlights: [
      "Get a unique TCH-XXXX invite code",
      "Create 8-digit codes for email-less students",
    ],
    icon: GraduationCap,
  },
  {
    role: "STUDENT",
    title: "I am a Student",
    description:
      "Follow daily study checklists and take timed exams from your teacher.",
    highlights: [
      "Join a teacher using their invite code",
      "Track daily tasks and review exam scores",
    ],
    icon: BookOpen,
  },
] as const;

interface OnboardingRoleSelectorProps {
  userName?: string | null;
}

export function OnboardingRoleSelector({
  userName,
}: OnboardingRoleSelectorProps) {
  const router = useRouter();
  const { update } = useSession();
  const [selectedRole, setSelectedRole] = useState<OnboardingRole | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    if (!selectedRole) {
      setError("Select whether you are a teacher or a student to continue.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const result = await completeOnboarding(selectedRole);

      if (!result.ok) {
        setError(result.message);
        setIsSubmitting(false);
        return;
      }

      // Refresh JWT session so middleware recognizes the newly persisted role
      await update();

      const destination =
        result.data.role === "TEACHER"
          ? "/teacher/dashboard"
          : "/student/dashboard";
      router.push(destination);
      router.refresh();
    } catch {
      setError("Could not save your role. Please try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="border border-border bg-card shadow-xs ring-0">
      <CardHeader className="space-y-1.5 pb-4">
        <CardTitle className="text-xl font-semibold tracking-tight text-balance text-foreground sm:text-2xl">
          {userName ? `Welcome, ${userName}` : "Choose your role"}
        </CardTitle>
        <CardDescription className="text-sm leading-relaxed text-muted-foreground">
          Select how you will use TuitionLMS. This sets up your workspace and
          cannot be changed later.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {error && (
          <div
            role="alert"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
          >
            <AlertCircle
              className="mt-0.5 size-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
        )}

        <div
          role="radiogroup"
          aria-label="Account role"
          className="grid gap-3"
        >
          {ROLE_OPTIONS.map((option) => {
            const Icon = option.icon;
            const isSelected = selectedRole === option.role;

            return (
              <button
                key={option.role}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isSubmitting}
                onClick={() => {
                  setError(null);
                  setSelectedRole(option.role);
                }}
                className={cn(
                  "flex min-h-11 w-full touch-manipulation items-start gap-3.5 rounded-lg border p-4 text-left transition-colors outline-none",
                  "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                  "disabled:cursor-not-allowed disabled:opacity-60",
                  isSelected
                    ? "border-primary bg-accent/40"
                    : "border-border bg-card hover:bg-muted/60",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-md border",
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-muted text-foreground",
                  )}
                >
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading text-base font-semibold text-foreground">
                      {option.title}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full border",
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input bg-card",
                      )}
                    >
                      {isSelected && <Check className="size-3" strokeWidth={2.5} />}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {option.description}
                  </p>

                  <ul className="space-y-1 pt-1 text-xs text-muted-foreground">
                    {option.highlights.map((item) => (
                      <li key={item} className="flex items-center gap-1.5">
                        <span
                          className="size-1 shrink-0 rounded-full bg-accent-brand"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </button>
            );
          })}
        </div>

        <Button
          type="button"
          onClick={handleConfirm}
          disabled={!selectedRole || isSubmitting}
          className="min-h-11 w-full touch-manipulation gap-2 rounded-md bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          {isSubmitting && (
            <Loader2
              className="size-4 animate-spin"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          )}
          <span>
            {isSubmitting
              ? "Setting up your workspace…"
              : selectedRole === "TEACHER"
                ? "Continue as Teacher"
                : selectedRole === "STUDENT"
                  ? "Continue as Student"
                  : "Select a role to continue"}
          </span>
        </Button>
      </CardContent>
    </Card>
  );
}
