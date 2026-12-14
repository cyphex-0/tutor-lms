import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { AuthSessionProvider } from "@/components/shared/auth-session-provider";
import { StudentShell } from "@/components/student/student-shell";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ForbiddenError,
  requireStudent,
  UnauthorizedError,
} from "@/server/dal/auth-guards";
import { getUserNotificationsSummary } from "@/server/dal/dashboards";

function StudentLayoutSkeleton() {
  return (
    <div className="flex min-h-screen flex-col bg-background p-6">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    </div>
  );
}

async function StudentGate({ children }: { children: ReactNode }) {
  let studentUser;
  let notifications = { unreadCount: 0, items: [] as Awaited<ReturnType<typeof getUserNotificationsSummary>>["items"] };
  try {
    const result = await requireStudent();
    studentUser = result.user;
    notifications = await getUserNotificationsSummary(result.studentId);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      redirect("/login");
    }
    if (error instanceof ForbiddenError) {
      redirect("/teacher/dashboard");
    }
    throw error;
  }

  return (
    <AuthSessionProvider>
      <StudentShell
        user={{ name: studentUser.name }}
        notifications={notifications}
      >
        {children}
      </StudentShell>
    </AuthSessionProvider>
  );
}

export default function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<StudentLayoutSkeleton />}>
      <StudentGate>{children}</StudentGate>
    </Suspense>
  );
}
