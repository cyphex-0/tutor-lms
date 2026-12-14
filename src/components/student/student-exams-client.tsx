"use client";

import Link from "next/link";
import { ArrowRight, Clock, FileText, User } from "lucide-react";
import { SubjectPill } from "@/components/shared/subject-pill";
import { AuthoritativeTimer } from "@/components/student/AuthoritativeTimer";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { StudentExamListItem } from "@/server/dal/exams";

interface StudentExamsClientProps {
  exams: StudentExamListItem[];
  approvedTeachers: Array<{ id: string; name: string }>;
  activeTeacherId: string | null;
}

export function StudentExamsClient({
  exams,
  approvedTeachers,
  activeTeacherId,
}: StudentExamsClientProps) {
  const activeExams = exams.filter(
    (item) => item.attempt?.status === "IN_PROGRESS",
  );
  const upcomingExams = exams.filter((item) => item.attempt === null);
  const completedExams = exams.filter(
    (item) =>
      item.attempt !== null && item.attempt.status !== "IN_PROGRESS",
  );

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground text-balance sm:text-3xl">
            Exams
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Timed assessments assigned by your teachers.
          </p>
        </div>

        {approvedTeachers.length > 1 && (
          <nav
            aria-label="Filter exams by teacher"
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              href="/student/exams"
              scroll={false}
              className={cn(
                "inline-flex min-h-11 touch-manipulation items-center rounded-md border px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                activeTeacherId === null
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-muted",
              )}
            >
              All Teachers
            </Link>
            {approvedTeachers.map((teacher) => {
              const active = activeTeacherId === teacher.id;
              return (
                <Link
                  key={teacher.id}
                  href={`/student/exams?teacher=${teacher.id}`}
                  scroll={false}
                  className={cn(
                    "inline-flex min-h-11 touch-manipulation items-center rounded-md border px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:bg-muted",
                  )}
                >
                  {teacher.name}
                </Link>
              );
            })}
          </nav>
        )}
      </div>

      {exams.length === 0 ? (
        <Card className="border border-dashed border-border bg-card shadow-xs ring-0">
          <CardHeader>
            <CardTitle className="font-heading text-lg font-semibold">
              No exams assigned yet
            </CardTitle>
            <CardDescription>
              Published exams assigned to you will appear here when ready.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Active / In Progress */}
          {activeExams.length > 0 && (
            <section aria-labelledby="active-exams-heading" className="space-y-3">
              <h2
                id="active-exams-heading"
                className="font-heading text-base font-semibold text-foreground sm:text-lg"
              >
                Active &amp; In Progress
              </h2>
              <div className="grid gap-3">
                {activeExams.map((item) => (
                  <Link
                    key={item.assignmentId}
                    href={`/student/exams/${item.exam.id}/room`}
                    className="group flex flex-col gap-3 rounded-xl border border-accent-brand/40 bg-card p-4 transition-colors hover:border-accent-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <SubjectPill
                          name={item.exam.subject.name}
                          colorHex={item.exam.subject.colorHex}
                        />
                        <Badge variant="outline" className="border-border bg-muted/60">
                          {item.exam.type === "WRITTEN_CQ" ? "Written CQ" : "MCQ"}
                        </Badge>
                      </div>
                      <h3 className="font-heading text-base font-semibold text-foreground group-hover:text-primary">
                        {item.exam.title}
                      </h3>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <User className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>{item.exam.teacher.name}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 sm:shrink-0 sm:justify-end">
                      {item.attempt && (
                        <AuthoritativeTimer
                          endsAt={item.attempt.endsAt}
                          size="compact"
                        />
                      )}
                      <span className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
                        <span>Resume</span>
                        <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Upcoming */}
          <section aria-labelledby="upcoming-exams-heading" className="space-y-3">
            <h2
              id="upcoming-exams-heading"
              className="font-heading text-base font-semibold text-foreground sm:text-lg"
            >
              Upcoming
            </h2>
            {upcomingExams.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border bg-card p-4 text-sm text-muted-foreground">
                No upcoming exams right now.
              </p>
            ) : (
              <div className="grid gap-3">
                {upcomingExams.map((item) => (
                  <Link
                    key={item.assignmentId}
                    href={`/student/exams/${item.exam.id}`}
                    className="group flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <SubjectPill
                          name={item.exam.subject.name}
                          colorHex={item.exam.subject.colorHex}
                        />
                        <Badge variant="outline" className="border-border bg-muted/60">
                          {item.exam.type === "WRITTEN_CQ" ? "Written CQ" : "MCQ"}
                        </Badge>
                      </div>
                      <h3 className="font-heading text-base font-semibold text-foreground group-hover:text-primary">
                        {item.exam.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>{item.exam.teacher.name}</span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          {item.exam.durationMinutes}&nbsp;min
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <FileText className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          {item.exam.totalMarks}&nbsp;marks
                        </span>
                      </div>
                    </div>

                    <span className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground group-hover:bg-muted">
                      <span>View Briefing</span>
                      <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Completed / Missed */}
          {completedExams.length > 0 && (
            <section aria-labelledby="completed-exams-heading" className="space-y-3">
              <h2
                id="completed-exams-heading"
                className="font-heading text-base font-semibold text-foreground sm:text-lg"
              >
                Completed &amp; Missed
              </h2>
              <div className="grid gap-3">
                {completedExams.map((item) => {
                  const status = item.attempt!.status;
                  const statusLabel =
                    status === "SUBMITTED"
                      ? "Submitted"
                      : status === "AUTO_SUBMITTED"
                        ? "Auto-Submitted"
                        : "Missed";
                  const statusClass =
                    status === "SUBMITTED"
                      ? "border-success/40 bg-success/10 text-success"
                      : status === "AUTO_SUBMITTED"
                        ? "border-warning/40 bg-warning/10 text-warning"
                        : "border-destructive/40 bg-destructive/10 text-destructive";

                  return (
                    <Link
                      key={item.assignmentId}
                      href={`/student/exams/${item.exam.id}`}
                      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <SubjectPill
                            name={item.exam.subject.name}
                            colorHex={item.exam.subject.colorHex}
                          />
                          <Badge variant="outline" className={statusClass}>
                            {statusLabel}
                          </Badge>
                        </div>
                        <h3 className="font-heading text-base font-semibold text-foreground">
                          {item.exam.title}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {item.exam.teacher.name}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-3 sm:justify-end">
                        <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                          {item.attempt?.score !== null &&
                          item.attempt?.score !== undefined
                            ? `${item.attempt.score} / ${item.exam.totalMarks}`
                            : status === "MISSED"
                              ? `0 / ${item.exam.totalMarks}`
                              : "Pending grade"}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
