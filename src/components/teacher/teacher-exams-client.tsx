"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Clock,
  FileJson,
  FileText,
  Plus,
  Users,
} from "lucide-react";
import { SubjectPill } from "@/components/shared/subject-pill";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { TeacherExamListItem } from "@/server/dal/exams";

interface SubjectOption {
  id: string;
  name: string;
  colorHex: string;
}

interface TeacherExamsClientProps {
  exams: TeacherExamListItem[];
  subjects: SubjectOption[];
  initialType: "ALL" | "WRITTEN_CQ" | "MCQ";
  initialStatus: "ALL" | "DRAFT" | "PUBLISHED" | "ARCHIVED";
  initialSubjectId: string;
}

const TYPE_FILTERS = [
  { value: "ALL", label: "All Types" },
  { value: "WRITTEN_CQ", label: "Written CQ" },
  { value: "MCQ", label: "MCQ" },
] as const;

const STATUS_FILTERS = [
  { value: "ALL", label: "All Status" },
  { value: "PUBLISHED", label: "Published" },
  { value: "DRAFT", label: "Draft" },
  { value: "ARCHIVED", label: "Archived" },
] as const;

export function TeacherExamsClient({
  exams,
  subjects,
  initialType,
  initialStatus,
  initialSubjectId,
}: TeacherExamsClientProps) {
  const router = useRouter();

  function buildFilterUrl(next: {
    type?: string;
    status?: string;
    subject?: string;
  }) {
    const params = new URLSearchParams();
    const typeVal = next.type ?? initialType;
    const statusVal = next.status ?? initialStatus;
    const subjectVal = next.subject ?? initialSubjectId;

    if (typeVal !== "ALL") params.set("type", typeVal);
    if (statusVal !== "ALL") params.set("status", statusVal);
    if (subjectVal !== "ALL") params.set("subject", subjectVal);

    const qs = params.toString();
    return qs ? `/teacher/exams?${qs}` : "/teacher/exams";
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground text-balance sm:text-3xl">
            Exams
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create timed Written CQ and auto-graded MCQ exams, assign students,
            and track scores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/teacher/exams/new-mcq"
            className="inline-flex min-h-11 shrink-0 touch-manipulation items-center justify-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <FileJson className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>New MCQ (JSON)</span>
          </Link>
          <Link
            href="/teacher/exams/new"
            className="inline-flex min-h-11 shrink-0 touch-manipulation items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Create Written Exam</span>
          </Link>
        </div>
      </div>

      {/* Filter Bar */}
      <Card className="border border-border bg-card shadow-xs ring-0">
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by exam type">
            {TYPE_FILTERS.map((opt) => {
              const active = initialType === opt.value;
              return (
                <Link
                  key={opt.value}
                  href={buildFilterUrl({ type: opt.value })}
                  scroll={false}
                  className={cn(
                    "inline-flex min-h-11 touch-manipulation items-center rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:bg-muted",
                  )}
                >
                  {opt.label}
                </Link>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by exam status">
              {STATUS_FILTERS.map((opt) => {
                const active = initialStatus === opt.value;
                return (
                  <Link
                    key={opt.value}
                    href={buildFilterUrl({ status: opt.value })}
                    scroll={false}
                    className={cn(
                      "inline-flex min-h-11 touch-manipulation items-center rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      active
                        ? "border-accent-brand bg-accent text-accent-brand"
                        : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {opt.label}
                  </Link>
                );
              })}
            </div>

            {subjects.length > 0 && (
              <div className="w-full sm:w-auto">
                <label htmlFor="exam-subject-filter" className="sr-only">
                  Filter by subject
                </label>
                <select
                  id="exam-subject-filter"
                  value={initialSubjectId}
                  onChange={(e) => {
                    router.push(buildFilterUrl({ subject: e.target.value }));
                  }}
                  className="min-h-11 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-44"
                >
                  <option value="ALL">All Subjects</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Exam List */}
      {exams.length === 0 ? (
        <Card className="border border-dashed border-border bg-card shadow-xs ring-0">
          <CardHeader>
            <CardTitle className="font-heading text-lg font-semibold text-foreground">
              No exams match your filters
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              {initialType !== "ALL" || initialStatus !== "ALL" || initialSubjectId !== "ALL"
                ? "Try clearing your active filters or create a new Written CQ exam."
                : "Create your first timed Written CQ exam and assign it to approved students."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Link
              href="/teacher/exams/new-mcq"
              className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <FileJson className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>New MCQ (JSON)</span>
            </Link>
            <Link
              href="/teacher/exams/new"
              className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Create Written Exam</span>
            </Link>
            {(initialType !== "ALL" || initialStatus !== "ALL" || initialSubjectId !== "ALL") && (
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/teacher/exams")}
                className="min-h-11 touch-manipulation"
              >
                Clear Filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {exams.map((exam) => (
            <Link
              key={exam.id}
              href={`/teacher/exams/${exam.id}`}
              className="group block rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <SubjectPill
                      name={exam.subject.name}
                      colorHex={exam.subject.colorHex}
                    />
                    <Badge
                      variant="outline"
                      className="border-border bg-muted/60 text-foreground"
                    >
                      {exam.type === "WRITTEN_CQ" ? "Written CQ" : "MCQ"}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={cn(
                        exam.status === "PUBLISHED" &&
                          "border-success/40 bg-success/10 text-success",
                        exam.status === "DRAFT" &&
                          "border-warning/40 bg-warning/10 text-warning",
                        exam.status === "ARCHIVED" &&
                          "border-border bg-muted text-muted-foreground",
                      )}
                    >
                      {exam.status === "PUBLISHED"
                        ? "Published"
                        : exam.status === "DRAFT"
                          ? "Draft"
                          : "Archived"}
                    </Badge>
                  </div>

                  <div>
                    <h2 className="font-heading text-base font-semibold text-foreground group-hover:text-primary sm:text-lg">
                      {exam.title}
                    </h2>
                    {exam.topic && (
                      <p className="mt-0.5 truncate text-sm text-muted-foreground">
                        Topic: {exam.topic}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground sm:shrink-0 sm:justify-end sm:text-sm">
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Clock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    {exam.durationMinutes}&nbsp;min
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <FileText className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    {exam.totalMarks}&nbsp;marks
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Users className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    {exam.submittedCount}/{exam.assignmentCount} submitted
                  </span>
                  {exam.missedCount > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono font-medium text-destructive tabular-nums">
                      <AlertTriangle className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      {exam.missedCount} missed
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
