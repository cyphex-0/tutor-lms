import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { AuthSessionProvider } from "@/components/shared/auth-session-provider";
import { TeacherShell } from "@/components/teacher/teacher-shell";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ForbiddenError,
  requireTeacher,
  UnauthorizedError,
} from "@/server/dal/auth-guards";
import { getUserNotificationsSummary } from "@/server/dal/dashboards";

function TeacherLayoutSkeleton() {
  return (
    <div className="flex min-h-screen flex-col bg-background p-6">
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

async function TeacherGate({ children }: { children: ReactNode }) {
  let teacherUser;
  let notifications = { unreadCount: 0, items: [] as Awaited<ReturnType<typeof getUserNotificationsSummary>>["items"] };
  try {
    const result = await requireTeacher();
    teacherUser = result.user;
    notifications = await getUserNotificationsSummary(result.teacherId);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      redirect("/login");
    }
    if (error instanceof ForbiddenError) {
      redirect("/student/dashboard");
    }
    throw error;
  }

  return (
    <AuthSessionProvider>
      <TeacherShell
        user={{
          name: teacherUser.name,
          email: teacherUser.email,
          teacherCode: teacherUser.teacherCode,
        }}
        notifications={notifications}
      >
        {children}
      </TeacherShell>
    </AuthSessionProvider>
  );
}

export default function TeacherLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<TeacherLayoutSkeleton />}>
      <TeacherGate>{children}</TeacherGate>
    </Suspense>
  );
}
