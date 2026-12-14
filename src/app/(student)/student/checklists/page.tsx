import type { Metadata } from "next";
import Link from "next/link";
import { StudentChecklistsClient } from "@/components/student/student-checklists-client";
import { Card, CardContent } from "@/components/ui/card";
import { isValidDateString } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { getStudentChecklists } from "@/server/dal/checklists";
import { getStudentTeachers } from "@/server/dal/roster";
import { formatUtcDateString } from "@/server/validators/checklists";

export const metadata: Metadata = {
  title: "Daily Study Agenda",
};

export default async function StudentChecklistsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; teacher?: string }>;
}) {
  const params = await searchParams;
  const hasExplicitDateParam = isValidDateString(params.date);
  const activeDate = hasExplicitDateParam
    ? params.date!
    : formatUtcDateString(new Date());

  const { approved } = await getStudentTeachers();
  const activeTeacher =
    approved.find((entry) => entry.teacher.id === params.teacher) ??
    approved[0] ??
    null;

  const checklists = activeTeacher
    ? await getStudentChecklists({
        date: activeDate,
        teacherId: activeTeacher.teacher.id,
      })
    : [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Daily Study Agenda
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tap a checkbox to mark tasks done, or open any task to upload notebook
          proof photos.
        </p>
      </div>

      {approved.length === 0 ? (
        <Card className="border border-dashed border-border bg-card shadow-xs ring-0">
          <CardContent className="space-y-3 py-10 text-center">
            <p className="font-heading text-base font-semibold text-foreground">
              Not linked to any teacher yet
            </p>
            <p className="text-sm text-muted-foreground">
              Ask your teacher for their <span className="font-mono">TCH-XXXX</span>{" "}
              invite code to receive daily study checklists.
            </p>
            <Link
              href="/student/join"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Join a Teacher
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          {approved.length > 1 && activeTeacher && (
            <nav
              aria-label="Switch teacher"
              className="flex items-center gap-2 overflow-x-auto pb-1"
            >
              {approved.map((entry) => {
                const isSelected = entry.teacher.id === activeTeacher.teacher.id;
                const href = `/student/checklists?teacher=${encodeURIComponent(entry.teacher.id)}&date=${encodeURIComponent(activeDate)}`;
                return (
                  <Link
                    key={entry.linkId}
                    href={href}
                    scroll={false}
                    className={cn(
                      "inline-flex min-h-11 shrink-0 touch-manipulation items-center rounded-lg border px-3.5 text-sm font-medium transition-colors",
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-muted",
                    )}
                  >
                    {entry.teacher.name}
                  </Link>
                );
              })}
            </nav>
          )}

          <StudentChecklistsClient
            initialDate={activeDate}
            hasExplicitDateParam={hasExplicitDateParam}
            initialChecklists={checklists}
            activeTeacherId={activeTeacher?.teacher.id}
          />
        </>
      )}
    </div>
  );
}
