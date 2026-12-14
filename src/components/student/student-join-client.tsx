"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestJoinTeacher } from "@/server/actions/roster";
import type { StudentTeachersData } from "@/server/dal/roster";

interface StudentJoinClientProps {
  initialCode: string;
  teachers: StudentTeachersData;
}

export function StudentJoinClient({
  initialCode,
  teachers,
}: StudentJoinClientProps) {
  const router = useRouter();
  const [teacherCode, setTeacherCode] = useState(
    initialCode.trim().toUpperCase(),
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const normalized = teacherCode.trim().toUpperCase();
    if (!normalized) {
      setErrorMessage("Please enter your teacher's invite code.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await requestJoinTeacher({ teacherCode: normalized });
      if (!result.ok) {
        const fieldErr = result.fieldErrors?.teacherCode?.[0];
        setErrorMessage(fieldErr ?? result.message);
        return;
      }

      setTeacherCode("");
      const msg = `Join request sent to ${result.data.teacherName} (${result.data.teacherCode}).`;
      setSuccessMessage(msg);
      toast.success(msg);
      router.refresh();
    } catch {
      setErrorMessage("Unable to send join request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Your Teachers
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter a teacher&apos;s invite code to join their class, or check your
          pending and approved teachers.
        </p>
      </div>

      {/* Join by Code Card */}
      <Card className="border border-border bg-card shadow-xs ring-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
            <UserPlus
              className="size-4 text-accent-brand"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Join a Teacher</span>
          </CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Ask your teacher for their{" "}
            <span
              translate="no"
              className="font-mono font-medium text-foreground tabular-nums"
            >
              TCH-XXXX
            </span>{" "}
            invite code or open the invite link they shared with you.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label
                htmlFor="teacher-invite-code"
                className="text-sm font-medium text-foreground"
              >
                Teacher Invite Code
              </Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="teacher-invite-code"
                  type="text"
                  value={teacherCode}
                  onChange={(e) => setTeacherCode(e.target.value.toUpperCase())}
                  placeholder="TCH-4829"
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={submitting}
                  className="min-h-11 border-input bg-card font-mono text-base tracking-wide uppercase tabular-nums sm:max-w-xs sm:text-sm"
                />
                <Button
                  type="submit"
                  disabled={submitting}
                  className="min-h-11 touch-manipulation gap-2 bg-primary px-5 text-primary-foreground hover:bg-primary/90"
                >
                  {submitting && (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>{submitting ? "Sending…" : "Request to Join"}</span>
                </Button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                aria-live="polite"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
              >
                {errorMessage}
              </div>
            )}

            {successMessage && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-lg border border-success/30 bg-success/10 px-3 py-2.5 text-sm text-success"
              >
                {successMessage}
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Pending Requests */}
      <section aria-labelledby="pending-teachers-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="pending-teachers-heading"
            className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground"
          >
            <Clock
              className="size-4 text-warning"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Pending Approval</span>
          </h2>
          <Badge
            variant="secondary"
            className="rounded-sm bg-muted px-2 py-0.5 font-mono text-xs text-foreground tabular-nums"
          >
            {teachers.pending.length}
          </Badge>
        </div>

        {teachers.pending.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">
            You have no pending join requests.
          </div>
        ) : (
          <ul className="space-y-3">
            {teachers.pending.map((item) => (
              <li
                key={item.linkId}
                className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="truncate font-heading text-base font-semibold text-foreground">
                    {item.teacher.name}
                  </p>
                  {item.teacher.teacherCode && (
                    <p
                      translate="no"
                      className="font-mono text-xs text-muted-foreground tabular-nums"
                    >
                      Code: {item.teacher.teacherCode}
                    </p>
                  )}
                </div>

                <Badge
                  variant="outline"
                  className="w-fit rounded-sm border-warning/30 bg-warning/10 text-warning"
                >
                  Pending Approval
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Approved Teachers */}
      <section aria-labelledby="approved-teachers-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="approved-teachers-heading"
            className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground"
          >
            <CheckCircle2
              className="size-4 text-success"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Approved Teachers</span>
          </h2>
          <Badge
            variant="secondary"
            className="rounded-sm bg-muted px-2 py-0.5 font-mono text-xs text-foreground tabular-nums"
          >
            {teachers.approved.length}
          </Badge>
        </div>

        {teachers.approved.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">
            Once a teacher approves your request, they will appear here along
            with your assigned subjects.
          </div>
        ) : (
          <ul className="space-y-3">
            {teachers.approved.map((item) => (
              <li
                key={item.linkId}
                className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-heading text-base font-semibold text-foreground">
                      {item.teacher.name}
                    </p>
                    <Badge
                      variant="outline"
                      className="rounded-sm border-success/30 bg-success/10 text-success"
                    >
                      Approved
                    </Badge>
                  </div>

                  {item.teacher.teacherCode && (
                    <p
                      translate="no"
                      className="font-mono text-xs text-muted-foreground tabular-nums"
                    >
                      Code: {item.teacher.teacherCode}
                    </p>
                  )}

                  {item.assignedSubjects.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {item.assignedSubjects.map((subject) => (
                        <SubjectPill
                          key={subject.id}
                          name={subject.name}
                          colorHex={subject.colorHex}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No subjects assigned yet
                    </p>
                  )}
                </div>

                <Link
                  href={`/student/dashboard?teacher=${encodeURIComponent(item.teacher.id)}`}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span>Open Workspace</span>
                  <ArrowRight
                    className="size-4"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
