import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { AuthSessionProvider } from "@/components/shared/auth-session-provider";
import { Skeleton } from "@/components/ui/skeleton";

function AuthCardSkeleton() {
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-6">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  );
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <AuthSessionProvider>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <header className="border-b border-border bg-background">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2.5 rounded-md px-1 font-heading text-base font-semibold tracking-tight text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-lg"
            >
              <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <GraduationCap
                  className="size-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
              <span>TuitionLMS</span>
            </Link>

            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Back to home
            </Link>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
          <div className="w-full max-w-md">
            <Suspense fallback={<AuthCardSkeleton />}>{children}</Suspense>
          </div>
        </main>
      </div>
    </AuthSessionProvider>
  );
}
