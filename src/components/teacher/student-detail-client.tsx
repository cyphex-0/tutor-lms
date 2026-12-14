"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowLeft,
  BookOpen,
  CheckSquare,
  FileText,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { SubjectPill, SubjectTogglePill } from "@/components/shared/subject-pill";
import { CredentialsHandoverCard } from "@/components/teacher/credentials-handover-card";
import { TeacherChecklistsClient } from "@/components/teacher/teacher-checklists-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  archiveStudentLink,
  regenerateStudentAccessCode,
  type RegenerateAccessCodeResult,
} from "@/server/actions/roster";
import { syncStudentSubjects } from "@/server/actions/subjects";
import type { DailyChecklistRecord } from "@/server/dal/checklists";
import type { TeacherStudentExamHistoryItem } from "@/server/dal/exams";
import type { TeacherStudentDetailData } from "@/server/dal/roster";

interface StudentDetailClientProps {
  detail: TeacherStudentDetailData;
  initialChecklistDate: string;
  hasExplicitChecklistDateParam: boolean;
  initialChecklists: DailyChecklistRecord[];
  examHistory: TeacherStudentExamHistoryItem[];
}

export function StudentDetailClient({
  detail,
  initialChecklistDate,
  hasExplicitChecklistDateParam,
  initialChecklists,
  examHistory,
}: StudentDetailClientProps) {
  const router = useRouter();

  // Subject assignment state
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(
    detail.assignedSubjectIds,
  );
  const [savingSubjects, setSavingSubjects] = useState(false);

  // Regenerate access code state
  const [regenOpen, setRegenOpen] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [newCredentials, setNewCredentials] =
    useState<RegenerateAccessCodeResult | null>(null);

  // Archive state
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const hasSubjectChanges = useMemo(() => {
    const initial = new Set(detail.assignedSubjectIds);
    if (initial.size !== selectedSubjectIds.length) return true;
    return selectedSubjectIds.some((id) => !initial.has(id));
  }, [detail.assignedSubjectIds, selectedSubjectIds]);

  function toggleSubject(subjectId: string) {
    setSelectedSubjectIds((prev) =>
      prev.includes(subjectId)
        ? prev.filter((id) => id !== subjectId)
        : [...prev, subjectId],
    );
  }

  async function handleSaveSubjects() {
    setSavingSubjects(true);
    try {
      const result = await syncStudentSubjects({
        studentId: detail.student.id,
        subjectIds: selectedSubjectIds,
      });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      setSelectedSubjectIds(result.data.assignedSubjectIds);
      toast.success("Assigned subjects updated");
      router.refresh();
    } catch {
      toast.error("Failed to save subjects. Please try again.");
    } finally {
      setSavingSubjects(false);
    }
  }

  async function handleRegenerateCode() {
    setRegenerating(true);
    try {
      const result = await regenerateStudentAccessCode(detail.student.id);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      setNewCredentials(result.data);
      toast.success("New 8-digit access code generated");
      router.refresh();
    } catch {
      toast.error("Unable to regenerate code. Please try again.");
    } finally {
      setRegenerating(false);
    }
  }

  function handleRegenOpenChange(nextOpen: boolean) {
    setRegenOpen(nextOpen);
    if (!nextOpen) {
      setNewCredentials(null);
    }
  }

  async function handleArchiveStudent() {
    setArchiving(true);
    try {
      const result = await archiveStudentLink(detail.student.id);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success(`${detail.student.name} archived`);
      setArchiveOpen(false);
      router.push("/teacher/students");
      router.refresh();
    } catch {
      toast.error("Unable to archive student. Please try again.");
    } finally {
      setArchiving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Back navigation */}
      <div>
        <Link
          href="/teacher/students"
          className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to Student Roster</span>
        </Link>
      </div>

      {/* Student Header Card */}
      <Card className="border border-border bg-card shadow-xs ring-0">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
                {detail.student.name}
              </h1>
              <Badge
                variant="outline"
                className="rounded-sm border-success/30 bg-success/10 text-success"
              >
                Approved
              </Badge>
              <Badge
                variant="outline"
                className="inline-flex items-center gap-1 rounded-sm border-border bg-muted/60 text-muted-foreground"
              >
                {detail.student.isManagedCodeAccount ? (
                  <>
                    <KeyRound
                      className="size-3"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>Access Code Account</span>
                  </>
                ) : (
                  <>
                    <Mail
                      className="size-3"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>Google Account</span>
                  </>
                )}
              </Badge>
            </div>

            {detail.student.email && (
              <p className="truncate text-sm text-muted-foreground">
                {detail.student.email}
              </p>
            )}
          </div>

          {/* Account Actions */}
          <div className="flex flex-col gap-2 sm:shrink-0 sm:flex-row">
            {detail.student.isManagedCodeAccount && (
              <Dialog open={regenOpen} onOpenChange={handleRegenOpenChange}>
                <DialogTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 touch-manipulation gap-2 border-border bg-card text-foreground hover:bg-muted"
                    >
                      <RefreshCw
                        className="size-4 shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Regenerate Code</span>
                    </Button>
                  }
                />

                <DialogContent className="max-h-[90vh] overflow-y-auto border border-border bg-card p-5 sm:max-w-lg sm:p-6">
                  {newCredentials ? (
                    <CredentialsHandoverCard
                      studentName={newCredentials.name}
                      accessCode={newCredentials.accessCode}
                      title="New Access Code Generated"
                      description="The previous access code is now invalid. Share this new code with your student."
                      onDone={() => handleRegenOpenChange(false)}
                      doneLabel="Close"
                      className="border-0 p-0"
                    />
                  ) : (
                    <>
                      <DialogHeader>
                        <DialogTitle className="font-heading text-lg font-semibold text-foreground">
                          Regenerate Access Code?
                        </DialogTitle>
                        <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                          This will immediately invalidate{" "}
                          <span className="font-medium text-foreground">
                            {detail.student.name}
                          </span>
                          &apos;s previous 8-digit access code and generate a
                          new one.
                        </DialogDescription>
                      </DialogHeader>

                      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={regenerating}
                          onClick={() => handleRegenOpenChange(false)}
                          className="min-h-11 touch-manipulation border-border bg-card text-foreground hover:bg-muted"
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          disabled={regenerating}
                          onClick={handleRegenerateCode}
                          className="min-h-11 touch-manipulation gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
                        >
                          {regenerating && (
                            <Loader2
                              className="size-4 animate-spin"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            {regenerating
                              ? "Generating…"
                              : "Confirm & Generate"}
                          </span>
                        </Button>
                      </div>
                    </>
                  )}
                </DialogContent>
              </Dialog>
            )}

            <Dialog open={archiveOpen} onOpenChange={setArchiveOpen}>
              <DialogTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 touch-manipulation gap-2 border-border bg-card text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Archive
                      className="size-4 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>Archive</span>
                  </Button>
                }
              />

              <DialogContent className="border border-border bg-card p-5 sm:max-w-md sm:p-6">
                <DialogHeader>
                  <DialogTitle className="font-heading text-lg font-semibold text-foreground">
                    Archive {detail.student.name}?
                  </DialogTitle>
                  <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                    Archiving removes this student from your active roster and
                    revokes access to your subjects, while preserving all
                    historical checklists and exam records.
                  </DialogDescription>
                </DialogHeader>

                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={archiving}
                    onClick={() => setArchiveOpen(false)}
                    className="min-h-11 touch-manipulation border-border bg-card text-foreground hover:bg-muted"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={archiving}
                    onClick={handleArchiveStudent}
                    className="min-h-11 touch-manipulation gap-2"
                  >
                    {archiving && (
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    <span>{archiving ? "Archiving…" : "Archive Student"}</span>
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardContent>
      </Card>

      {/* Hub Tabs */}
      <Tabs defaultValue="subjects" className="space-y-4">
        <TabsList className="grid h-auto w-full grid-cols-3 rounded-lg border border-border bg-muted p-1 sm:inline-grid sm:w-auto">
          <TabsTrigger
            value="subjects"
            className="min-h-11 gap-1 rounded-md px-2 text-xs font-medium sm:gap-1.5 sm:px-4 sm:text-sm"
          >
            <BookOpen className="size-3.5 shrink-0 sm:size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Subjects</span>
          </TabsTrigger>
          <TabsTrigger
            value="checklists"
            className="min-h-11 gap-1 rounded-md px-2 text-xs font-medium sm:gap-1.5 sm:px-4 sm:text-sm"
          >
            <CheckSquare className="size-3.5 shrink-0 sm:size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Checklists</span>
          </TabsTrigger>
          <TabsTrigger
            value="exams"
            className="min-h-11 gap-1 rounded-md px-2 text-xs font-medium sm:gap-1.5 sm:px-4 sm:text-sm"
          >
            <FileText className="size-3.5 shrink-0 sm:size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Exams</span>
          </TabsTrigger>
        </TabsList>

        {/* Subjects Assignment Tab */}
        <TabsContent value="subjects">
          <Card className="border border-border bg-card shadow-xs ring-0">
            <CardHeader>
              <CardTitle className="font-heading text-lg font-semibold text-foreground">
                Assigned Subjects
              </CardTitle>
              <CardDescription className="text-sm text-muted-foreground">
                Toggle which of your subjects {detail.student.name} can study
                and take exams in.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              {detail.availableSubjects.length === 0 ? (
                <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-border bg-muted/40 p-5">
                  <p className="text-sm font-medium text-foreground">
                    You haven&apos;t created any subjects yet
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Create subjects in your catalog first, then return here to
                    assign them to {detail.student.name}.
                  </p>
                  <Link
                    href="/teacher/subjects"
                    className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    Go to Subjects
                  </Link>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {detail.availableSubjects.map((subject) => (
                      <SubjectTogglePill
                        key={subject.id}
                        name={subject.name}
                        colorHex={subject.colorHex}
                        selected={selectedSubjectIds.includes(subject.id)}
                        disabled={savingSubjects}
                        onToggle={() => toggleSubject(subject.id)}
                      />
                    ))}
                  </div>

                  <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {selectedSubjectIds.length} of{" "}
                      {detail.availableSubjects.length} subjects assigned
                    </p>
                    <Button
                      type="button"
                      disabled={!hasSubjectChanges || savingSubjects}
                      onClick={handleSaveSubjects}
                      className="min-h-11 touch-manipulation gap-2 bg-primary px-5 text-primary-foreground hover:bg-primary/90"
                    >
                      {savingSubjects && (
                        <Loader2
                          className="size-4 animate-spin"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {savingSubjects ? "Saving…" : "Save Subjects"}
                      </span>
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Checklists Tab (Phase 3) */}
        <TabsContent value="checklists">
          <TeacherChecklistsClient
            initialDate={initialChecklistDate}
            hasExplicitDateParam={hasExplicitChecklistDateParam}
            initialChecklists={initialChecklists}
            lockedStudentId={detail.student.id}
            students={[
              {
                id: detail.student.id,
                name: detail.student.name,
                assignedSubjects: detail.availableSubjects.filter((s) =>
                  detail.assignedSubjectIds.includes(s.id),
                ),
              },
            ]}
            subjects={detail.availableSubjects}
          />
        </TabsContent>

        {/* Exams History Tab */}
        <TabsContent value="exams">
          <Card className="border border-border bg-card shadow-xs ring-0">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="font-heading text-lg font-semibold text-foreground">
                  Exams &amp; Grading History
                </CardTitle>
                <CardDescription className="text-sm text-muted-foreground">
                  Timed MCQ and written CQ exam attempts for{" "}
                  {detail.student.name}.
                </CardDescription>
              </div>
              <Link
                href="/teacher/exams/new"
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Assign New Exam
              </Link>
            </CardHeader>
            <CardContent>
              {examHistory.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-muted/40 p-5">
                  <p className="text-sm font-medium text-foreground">
                    No exams assigned yet
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Assigned exams, auto-graded MCQ scores, and written answer
                    reviews for {detail.student.name} will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {examHistory.map((item) => {
                    const statusLabel = !item.attempt
                      ? "Not Started"
                      : item.attempt.status === "IN_PROGRESS"
                        ? "In Progress"
                        : item.attempt.status === "SUBMITTED"
                          ? "Submitted"
                          : item.attempt.status === "AUTO_SUBMITTED"
                            ? "Auto-Submitted"
                            : "Missed";

                    const statusClass = !item.attempt
                      ? "border-border bg-muted text-muted-foreground"
                      : item.attempt.status === "SUBMITTED"
                        ? "border-success/40 bg-success/10 text-success"
                        : item.attempt.status === "AUTO_SUBMITTED"
                          ? "border-warning/40 bg-warning/10 text-warning"
                          : item.attempt.status === "MISSED"
                            ? "border-destructive/40 bg-destructive/10 text-destructive"
                            : "border-accent-brand/40 bg-accent text-accent-brand";

                    return (
                      <Link
                        key={item.assignmentId}
                        href={`/teacher/exams/${item.exam.id}`}
                        className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3.5 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <SubjectPill
                              name={item.exam.subject.name}
                              colorHex={item.exam.subject.colorHex}
                            />
                            <Badge
                              variant="outline"
                              className="border-border bg-muted/60 text-foreground"
                            >
                              {item.exam.type === "WRITTEN_CQ" ? "Written CQ" : "MCQ"}
                            </Badge>
                            <Badge variant="outline" className={statusClass}>
                              {statusLabel}
                            </Badge>
                          </div>
                          <p className="truncate font-medium text-foreground">
                            {item.exam.title}
                          </p>
                          {item.attempt?.teacherFeedback && (
                            <p className="line-clamp-1 text-xs text-muted-foreground">
                              Feedback: {item.attempt.teacherFeedback}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-4 text-xs sm:text-sm">
                          {item.exam.type === "WRITTEN_CQ" && item.attempt && (
                            <span className="font-mono text-muted-foreground tabular-nums">
                              {item.attempt.pageCount} page
                              {item.attempt.pageCount === 1 ? "" : "s"}
                            </span>
                          )}
                          <span className="font-mono font-semibold text-foreground tabular-nums">
                            {item.attempt?.score !== null &&
                            item.attempt?.score !== undefined
                              ? `${item.attempt.score} / ${item.exam.totalMarks}`
                              : `— / ${item.exam.totalMarks}`}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
