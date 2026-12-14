"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { AlertCircle, KeyRound, Loader2 } from "lucide-react";
import { AccessCodeInput } from "@/components/auth/access-code-input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type LoginTabValue = "google" | "student-code";

interface LoginTabsProps {
  defaultTab?: LoginTabValue;
  oauthError?: string | null;
}

function GoogleMark() {
  return (
    <svg
      className="size-4 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function LoginTabs({
  defaultTab = "google",
  oauthError = null,
}: LoginTabsProps) {
  const router = useRouter();
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<LoginTabValue>(defaultTab);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const [studentName, setStudentName] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isCodeLoading, setIsCodeLoading] = useState(false);

  async function handleGoogleSignIn() {
    setFormError(null);
    setIsGoogleLoading(true);
    try {
      await signIn("google", { redirectTo: "/onboarding" });
    } catch {
      setIsGoogleLoading(false);
      setFormError("Unable to start Google sign-in. Please try again.");
    }
  }

  async function handleStudentCodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const trimmedName = studentName.trim();
    if (trimmedName.length < 2) {
      setFormError("Enter your full name as registered by your teacher.");
      nameInputRef.current?.focus();
      return;
    }

    if (!/^\d{8}$/.test(accessCode)) {
      setFormError("Enter all 8 digits of your student access code.");
      return;
    }

    setIsCodeLoading(true);
    try {
      const result = await signIn("student-code", {
        name: trimmedName,
        accessCode,
        redirect: false,
      });

      if (!result || result.error || !result.ok) {
        setFormError(
          "Invalid name or access code. Check your spelling and 8-digit code, then try again.",
        );
        setIsCodeLoading(false);
        return;
      }

      router.push("/student/dashboard");
      router.refresh();
    } catch {
      setFormError("Unable to sign in right now. Please try again.");
      setIsCodeLoading(false);
    }
  }

  const displayError =
    formError ??
    (oauthError
      ? "Sign-in could not be completed. Please try again."
      : null);

  return (
    <Card className="border border-border bg-card shadow-xs ring-0">
      <CardHeader className="space-y-1.5 pb-4">
        <CardTitle className="text-xl font-semibold tracking-tight text-balance text-foreground sm:text-2xl">
          Sign in to TuitionLMS
        </CardTitle>
        <CardDescription className="text-sm leading-relaxed text-muted-foreground">
          Choose Google sign-in or enter a teacher-issued 8-digit student code.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {displayError && (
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
            <span>{displayError}</span>
          </div>
        )}

        <Tabs
          value={activeTab}
          onValueChange={(value) => {
            setFormError(null);
            setActiveTab(value as LoginTabValue);
          }}
        >
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            <TabsTrigger
              value="google"
              className="min-h-11 rounded-md px-3 text-sm font-medium data-active:bg-card data-active:text-foreground data-active:shadow-xs"
            >
              Google Sign-In
            </TabsTrigger>
            <TabsTrigger
              value="student-code"
              className="min-h-11 rounded-md px-3 text-sm font-medium data-active:bg-card data-active:text-foreground data-active:shadow-xs"
            >
              Student Code
            </TabsTrigger>
          </TabsList>

          <TabsContent value="google" className="pt-5">
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-muted-foreground">
                For teachers and students with a Google account. New users will
                choose their role on the next step.
              </p>

              <Button
                type="button"
                variant="outline"
                onClick={handleGoogleSignIn}
                disabled={isGoogleLoading}
                className="min-h-11 w-full touch-manipulation gap-2.5 border-border bg-card text-sm font-medium text-foreground hover:bg-muted"
              >
                {isGoogleLoading ? (
                  <Loader2
                    className="size-4 animate-spin"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                ) : (
                  <GoogleMark />
                )}
                <span>
                  {isGoogleLoading
                    ? "Redirecting to Google…"
                    : "Continue with Google"}
                </span>
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="student-code" className="pt-5">
            <form onSubmit={handleStudentCodeSubmit} className="space-y-5">
              <p className="text-sm leading-relaxed text-muted-foreground">
                No email needed. Enter your full name and the 8-digit access
                code provided by your teacher.
              </p>

              <div className="space-y-2">
                <Label htmlFor="student-full-name" className="text-sm font-medium">
                  Full Name
                </Label>
                <Input
                  ref={nameInputRef}
                  id="student-full-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  spellCheck={false}
                  placeholder="Arafat Hossain"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  disabled={isCodeLoading}
                  aria-invalid={Boolean(formError && studentName.trim().length < 2)}
                  className="h-11 min-h-11 rounded-md border-input bg-card px-3 text-base sm:text-sm"
                />
              </div>

              <div className="space-y-2">
                <Label
                  id="student-access-code-label"
                  className="text-sm font-medium"
                >
                  8-Digit Access Code
                </Label>
                <AccessCodeInput
                  value={accessCode}
                  onChange={setAccessCode}
                  disabled={isCodeLoading}
                  hasError={Boolean(formError)}
                  labelledBy="student-access-code-label"
                />
                <p className="text-xs text-muted-foreground">
                  You can type or paste all 8 digits at once.
                </p>
              </div>

              <Button
                type="submit"
                disabled={isCodeLoading}
                className="min-h-11 w-full touch-manipulation gap-2 rounded-md bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                {isCodeLoading ? (
                  <Loader2
                    className="size-4 animate-spin"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                ) : (
                  <KeyRound
                    className="size-4"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
                <span>
                  {isCodeLoading ? "Signing in…" : "Sign in to Student Portal"}
                </span>
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
