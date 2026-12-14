"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AttemptStatus, ExamStatus, ExamType } from "@prisma/client";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Send,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { ProofLightbox, type ProofLightboxImage } from "@/components/shared/ProofLightbox";
import { SubjectPill } from "@/components/shared/subject-pill";
import { TeacherMcqAnalytics } from "@/components/teacher/teacher-mcq-analytics";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  assignExamStudents,
  deleteWrittenExam,
  updateWrittenExam,
} from "@/server/actions/exams";
import { gradeWrittenAttempt } from "@/server/actions/written-exams";
import type { TeacherMcqAnalyticsData } from "@/server/dal/mcq-exams";

interface ExamAttemptRow {
  id: string;
  studentId: string;
  startedAt: Date;
  endsAt: Date;
  submittedAt: Date | null;
  status: AttemptStatus;
  score: number | null;
  gradedAt: Date | null;
  teacherFeedback: string | null;
  student: {
    id: string;
    name: string;
    email: string | null;
  };
  writtenImages: Array<{
    id: string;
    objectKey: string;
    url: string;
    pageNumber: number;
    uploadedAt: Date;
  }>;
}

interface TeacherExamDetailData {
  id: string;
  title: string;
  topic: string | null;
  instructions: string | null;
  type: ExamType;
  status: ExamStatus;
  durationMinutes: number;
  totalMarks: number;
  questionPaperUrl: string | null;
  questionPaperKey: string | null;
  availableFrom: Date | null;
  availableUntil: Date | null;
  createdAt: Date;
  updatedAt: Date;
  subject: {
    id: string;
    name: string;
    colorHex: string;
  };
  assignments: Array<{
    id: string;
    assignedAt: Date;
    dueAt: Date | null;
    student: {
      id: string;
      name: string;
      email: string | null;
    };
  }>;
  attempts: ExamAttemptRow[];
}

interface TeacherExamDetailClientProps {
  exam: TeacherExamDetailData;
  mcqAnalytics: TeacherMcqAnalyticsData | null;
  approvedStudents: Array<{ id: string; name: string }>;
}

const ATTEMPT_STATUS_META: Record<
  AttemptStatus | "NOT_STARTED",
  { label: string; className: string }
> = {
  NOT_STARTED: {
    label: "Not Started",
    className: "border-border bg-muted text-muted-foreground",
  },
  IN_PROGRESS: {
    label: "In Progress",
    className: "border-accent-brand/40 bg-accent text-accent-brand",
  },
  SUBMITTED: {
    label: "Submitted",
    className: "border-success/40 bg-success/10 text-success",
  },
  AUTO_SUBMITTED: {
    label: "Auto-Submitted",
    className: "border-warning/40 bg-warning/10 text-warning",
  },
  MISSED: {
    label: "Missed",
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
};

function formatDateTime(date: Date | string | null): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(typeof date === "string" ? new Date(date) : date);
}

export function TeacherExamDetailClient({
  exam,
  mcqAnalytics,
  approvedStudents,
}: TeacherExamDetailClientProps) {
  const router = useRouter();

  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingExam, setDeletingExam] = useState(false);

  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [assigningIds, setAssigningIds] = useState<string[]>([]);
  const [savingAssignments, setSavingAssignments] = useState(false);

  const [paperLightboxOpen, setPaperLightboxOpen] = useState(false);

  // Grading Drawer / Modal state
  const [gradingAttemptId, setGradingAttemptId] = useState<string | null>(null);
  const [gradeScore, setGradeScore] = useState("");
  const [gradeFeedback, setGradeFeedback] = useState("");
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [savingGrade, setSavingGrade] = useState(false);

  const attemptsByStudentId = useMemo(() => {
    const map = new Map<string, ExamAttemptRow>();
    for (const attempt of exam.attempts) {
      map.set(attempt.studentId, attempt);
    }
    return map;
  }, [exam.attempts]);

  const assignedStudentIds = useMemo(
    () => new Set(exam.assignments.map((a) => a.student.id)),
    [exam.assignments],
  );

  const unassignedStudents = useMemo(
    () => approvedStudents.filter((s) => !assignedStudentIds.has(s.id)),
    [approvedStudents, assignedStudentIds],
  );

  const gradingAttempt = useMemo(
    () => exam.attempts.find((a) => a.id === gradingAttemptId) ?? null,
    [exam.attempts, gradingAttemptId],
  );

  const gradingImages: ProofLightboxImage[] = useMemo(() => {
    if (!gradingAttempt) return [];
    return gradingAttempt.writtenImages.map((img) => ({
      id: img.id,
      url: img.url,
      uploadedAt: img.uploadedAt,
      caption: `Page ${img.pageNumber}`,
    }));
  }, [gradingAttempt]);

  const isPdfPaper =
    Boolean(exam.questionPaperUrl) &&
    exam.questionPaperUrl!.toLowerCase().endsWith(".pdf");

  function openGradingDrawer(attempt: ExamAttemptRow) {
    setGradingAttemptId(attempt.id);
    setGradeScore(attempt.score !== null ? String(attempt.score) : "");
    setGradeFeedback(attempt.teacherFeedback ?? "");
    setGradeError(null);
  }

  async function handleTogglePublish() {
    if (exam.type !== "WRITTEN_CQ") return;
    const nextStatus = exam.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    setUpdatingStatus(true);
    try {
      const res = await updateWrittenExam({
        examId: exam.id,
        status: nextStatus,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(
        nextStatus === "PUBLISHED" ? "Exam published to students" : "Exam moved to Draft",
      );
      router.refresh();
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleDeleteExam() {
    setDeletingExam(true);
    try {
      const res = await deleteWrittenExam(exam.id);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success("Exam deleted");
      router.push("/teacher/exams");
      router.refresh();
    } finally {
      setDeletingExam(false);
    }
  }

  async function handleAssignStudents() {
    if (assigningIds.length === 0) return;
    setSavingAssignments(true);
    try {
      const res = await assignExamStudents({
        examId: exam.id,
        studentIds: assigningIds,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(
        `Assigned ${res.data.assignedCount} student${res.data.assignedCount === 1 ? "" : "s"}`,
      );
      setAssignDialogOpen(false);
      setAssigningIds([]);
      router.refresh();
    } finally {
      setSavingAssignments(false);
    }
  }

  async function handleSaveGrade() {
    if (!gradingAttempt) return;
    setGradeError(null);

    const parsedScore = Number.parseFloat(gradeScore);
    if (!Number.isFinite(parsedScore) || parsedScore < 0) {
      setGradeError("Enter a valid score (0 or higher).");
      return;
    }
    if (parsedScore > exam.totalMarks) {
      setGradeError(`Score cannot exceed ${exam.totalMarks} marks.`);
      return;
    }

    setSavingGrade(true);
    try {
      const res = await gradeWrittenAttempt({
        attemptId: gradingAttempt.id,
        score: parsedScore,
        teacherFeedback: gradeFeedback.trim() || null,
      });
      if (!res.ok) {
        setGradeError(res.message);
        return;
      }
      toast.success(`Saved grade for ${gradingAttempt.student.name}`);
      setGradingAttemptId(null);
      router.refresh();
    } finally {
      setSavingGrade(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/teacher/exams"
          className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Exams</span>
        </Link>

        <div className="flex items-center gap-2">
          {exam.type === "WRITTEN_CQ" && exam.status !== "ARCHIVED" && (
            <Button
              type="button"
              variant={exam.status === "PUBLISHED" ? "outline" : "default"}
              disabled={updatingStatus}
              onClick={() => void handleTogglePublish()}
              className="min-h-11 touch-manipulation gap-2"
            >
              {updatingStatus ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-4" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>
                {exam.status === "PUBLISHED" ? "Unpublish" : "Publish"}
              </span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            onClick={() => setDeleteDialogOpen(true)}
            aria-label="Delete exam"
            className="min-h-11 min-w-11 touch-manipulation border-destructive/30 text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Header Summary */}
      <Card className="border border-border bg-card shadow-xs ring-0">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <SubjectPill
              name={exam.subject.name}
              colorHex={exam.subject.colorHex}
            />
            <Badge variant="outline" className="border-border bg-muted/60">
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
            <CardTitle className="font-heading text-xl font-semibold text-foreground text-balance sm:text-2xl">
              {exam.title}
            </CardTitle>
            {exam.topic && (
              <CardDescription className="mt-1 text-sm text-muted-foreground">
                Topic: {exam.topic}
              </CardDescription>
            )}
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <Clock className="size-4" strokeWidth={1.75} aria-hidden="true" />
              {exam.durationMinutes}&nbsp;min
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <FileText className="size-4" strokeWidth={1.75} aria-hidden="true" />
              {exam.totalMarks}&nbsp;marks
            </span>
          </div>
        </CardHeader>

        {(exam.instructions || exam.questionPaperUrl) && (
          <CardContent className="space-y-4 border-t border-border pt-4">
            {exam.instructions && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  Prompt / Instructions
                </p>
                <p className="max-w-prose whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {exam.instructions}
                </p>
              </div>
            )}

            {exam.questionPaperUrl && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Question Paper
                </p>
                {isPdfPaper ? (
                  <a
                    href={exam.questionPaperUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-muted/40 px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <FileText className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Open Question Paper PDF</span>
                    <ExternalLink className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  </a>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPaperLightboxOpen(true)}
                    className="min-h-11 touch-manipulation gap-2"
                  >
                    <ImageIcon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>View Question Paper Image</span>
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        )}
      </Card>

      {/* MCQ Analytics OR Written CQ Attempt Status Table */}
      {exam.type === "MCQ" && mcqAnalytics ? (
        <TeacherMcqAnalytics
          analytics={mcqAnalytics}
          unassignedStudentsCount={unassignedStudents.length}
          onOpenAssignDialog={() => {
            setAssigningIds([]);
            setAssignDialogOpen(true);
          }}
        />
      ) : (
        <Card className="border border-border bg-card shadow-xs ring-0">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-heading text-lg font-semibold">
              Assigned Students &amp; Attempts
            </CardTitle>
            <CardDescription>
              <span className="font-mono tabular-nums">
                {exam.assignments.length}
              </span>{" "}
              assigned &middot;{" "}
              <span className="font-mono tabular-nums">
                {exam.attempts.length}
              </span>{" "}
              started
            </CardDescription>
          </div>

          {unassignedStudents.length > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAssigningIds([]);
                setAssignDialogOpen(true);
              }}
              className="min-h-11 touch-manipulation gap-2"
            >
              <UserPlus className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Assign Students</span>
            </Button>
          )}
        </CardHeader>

        <CardContent>
          {exam.assignments.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border bg-muted/40 p-5 text-sm text-muted-foreground">
              No students assigned yet. Assign approved students so they can see this exam.
            </p>
          ) : (
            <>
              {/* Mobile Card List (375px+) */}
              <div className="space-y-3 md:hidden">
                {exam.assignments.map((assignment) => {
                  const attempt = attemptsByStudentId.get(assignment.student.id) ?? null;
                  const statusKey = attempt ? attempt.status : "NOT_STARTED";
                  const statusMeta = ATTEMPT_STATUS_META[statusKey];
                  const canGrade =
                    exam.type === "WRITTEN_CQ" &&
                    attempt !== null &&
                    attempt.status !== "IN_PROGRESS";

                  return (
                    <div
                      key={assignment.id}
                      className="space-y-3 rounded-lg border border-border bg-card p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/teacher/students/${assignment.student.id}`}
                            className="block truncate font-medium text-foreground hover:text-primary"
                          >
                            {assignment.student.name}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {attempt
                              ? `Submitted: ${formatDateTime(attempt.submittedAt ?? attempt.endsAt)}`
                              : "Not started yet"}
                          </p>
                        </div>
                        <Badge variant="outline" className={statusMeta.className}>
                          {statusMeta.label}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
                        <div className="flex items-center gap-3 font-mono tabular-nums text-muted-foreground">
                          {exam.type === "WRITTEN_CQ" && (
                            <span>
                              {attempt ? attempt.writtenImages.length : 0} pages
                            </span>
                          )}
                          <span className="font-medium text-foreground">
                            {attempt?.score !== null && attempt?.score !== undefined
                              ? `${attempt.score} / ${exam.totalMarks}`
                              : "Ungraded"}
                          </span>
                        </div>

                        {canGrade && (
                          <Button
                            type="button"
                            size="sm"
                            variant={attempt.gradedAt ? "outline" : "default"}
                            onClick={() => openGradingDrawer(attempt)}
                            className="min-h-11 touch-manipulation px-4"
                          >
                            {attempt.gradedAt ? "Edit Grade" : "Grade"}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                      <th className="py-2.5 pr-4">Student</th>
                      <th className="px-3 py-2.5">Status</th>
                      {exam.type === "WRITTEN_CQ" && (
                        <th className="px-3 py-2.5">Pages</th>
                      )}
                      <th className="px-3 py-2.5">Time</th>
                      <th className="px-3 py-2.5">Score</th>
                      <th className="py-2.5 pl-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {exam.assignments.map((assignment) => {
                      const attempt =
                        attemptsByStudentId.get(assignment.student.id) ?? null;
                      const statusKey = attempt ? attempt.status : "NOT_STARTED";
                      const statusMeta = ATTEMPT_STATUS_META[statusKey];
                      const canGrade =
                        exam.type === "WRITTEN_CQ" &&
                        attempt !== null &&
                        attempt.status !== "IN_PROGRESS";

                      return (
                        <tr key={assignment.id} className="hover:bg-muted/30">
                          <td className="py-3 pr-4 font-medium text-foreground">
                            <Link
                              href={`/teacher/students/${assignment.student.id}`}
                              className="hover:text-primary hover:underline"
                            >
                              {assignment.student.name}
                            </Link>
                          </td>
                          <td className="px-3 py-3">
                            <Badge variant="outline" className={statusMeta.className}>
                              {statusMeta.label}
                            </Badge>
                          </td>
                          {exam.type === "WRITTEN_CQ" && (
                            <td className="px-3 py-3 font-mono tabular-nums text-muted-foreground">
                              {attempt ? attempt.writtenImages.length : 0}
                            </td>
                          )}
                          <td className="px-3 py-3 text-xs text-muted-foreground">
                            {attempt
                              ? formatDateTime(attempt.submittedAt ?? attempt.endsAt)
                              : "—"}
                          </td>
                          <td className="px-3 py-3 font-mono tabular-nums">
                            {attempt?.score !== null && attempt?.score !== undefined ? (
                              <span className="font-medium text-foreground">
                                {attempt.score} / {exam.totalMarks}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">Ungraded</span>
                            )}
                          </td>
                          <td className="py-3 pl-3 text-right">
                            {canGrade ? (
                              <Button
                                type="button"
                                size="sm"
                                variant={attempt.gradedAt ? "outline" : "default"}
                                onClick={() => openGradingDrawer(attempt)}
                                className="min-h-9 touch-manipulation"
                              >
                                {attempt.gradedAt ? "Edit Grade" : "Grade"}
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
      )}

      {/* Side-by-Side Grading Drawer/Modal reusing ProofLightbox */}
      <ProofLightbox.Root
        open={gradingAttempt !== null}
        onOpenChange={(open) => {
          if (!open) setGradingAttemptId(null);
        }}
        images={gradingImages}
        title={gradingAttempt ? `Grade: ${gradingAttempt.student.name}` : "Grade"}
        subtitle={
          gradingAttempt
            ? `${ATTEMPT_STATUS_META[gradingAttempt.status].label} · ${gradingImages.length} page${gradingImages.length === 1 ? "" : "s"}`
            : undefined
        }
      >
        <ProofLightbox.Header />
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:grid lg:grid-cols-[1fr_340px]">
          <ProofLightbox.Viewer className="min-h-[260px] flex-1" />

          <div className="flex flex-col justify-between gap-4 overflow-y-auto overscroll-contain border-t border-border bg-card p-4 lg:border-t-0 lg:border-l">
            <div className="space-y-4">
              <div>
                <h3 className="font-heading text-base font-semibold text-foreground">
                  Score &amp; Feedback
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Max score:{" "}
                  <span className="font-mono tabular-nums">{exam.totalMarks}</span>
                </p>
              </div>

              {gradeError && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive"
                >
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <span>{gradeError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="grade-score">
                  Marks Awarded (out of {exam.totalMarks})
                </Label>
                <Input
                  id="grade-score"
                  name="score"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={exam.totalMarks}
                  step="any"
                  value={gradeScore}
                  onChange={(e) => setGradeScore(e.target.value)}
                  disabled={savingGrade}
                  placeholder={`0 – ${exam.totalMarks}`}
                  className="min-h-11 font-mono text-base tabular-nums sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="grade-feedback">Teacher Feedback (optional)</Label>
                <textarea
                  id="grade-feedback"
                  name="teacherFeedback"
                  rows={4}
                  value={gradeFeedback}
                  onChange={(e) => setGradeFeedback(e.target.value)}
                  disabled={savingGrade}
                  maxLength={2000}
                  placeholder="Write constructive feedback on steps, diagrams, or accuracy…"
                  className="w-full rounded-md border border-border bg-card px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-border pt-3">
              <Button
                type="button"
                disabled={savingGrade}
                onClick={() => void handleSaveGrade()}
                className="min-h-11 w-full touch-manipulation gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {savingGrade ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{savingGrade ? "Saving…" : "Save Grade"}</span>
              </Button>
            </div>
          </div>
        </div>
      </ProofLightbox.Root>

      {/* Question Paper Image Lightbox */}
      {exam.questionPaperUrl && !isPdfPaper && (
        <ProofLightbox.Root
          open={paperLightboxOpen}
          onOpenChange={setPaperLightboxOpen}
          images={[
            {
              id: "question-paper",
              url: exam.questionPaperUrl,
              caption: `${exam.title} — Question Paper`,
            },
          ]}
          title="Question Paper"
          subtitle={exam.title}
        />
      )}

      {/* Assign Additional Students Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="max-w-md overscroll-contain">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-semibold">
              Assign Students
            </DialogTitle>
            <DialogDescription>
              Select approved students to add to this exam.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-64 space-y-2 overflow-y-auto py-2">
            {unassignedStudents.map((student) => {
              const selected = assigningIds.includes(student.id);
              return (
                <button
                  key={student.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    setAssigningIds((prev) =>
                      prev.includes(student.id)
                        ? prev.filter((id) => id !== student.id)
                        : [...prev, student.id],
                    )
                  }
                  className={cn(
                    "flex min-h-11 w-full touch-manipulation items-center justify-between rounded-lg border px-3 text-sm transition-colors",
                    selected
                      ? "border-primary bg-primary/5 font-medium"
                      : "border-border bg-card hover:bg-muted/60",
                  )}
                >
                  <span className="truncate">{student.name}</span>
                  {selected && (
                    <Check className="size-4 text-primary" strokeWidth={2} aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAssignDialogOpen(false)}
              className="min-h-11 touch-manipulation"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={assigningIds.length === 0 || savingAssignments}
              onClick={() => void handleAssignStudents()}
              className="min-h-11 touch-manipulation gap-2"
            >
              {savingAssignments && (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {savingAssignments ? "Assigning…" : `Assign (${assigningIds.length})`}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Exam Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-md overscroll-contain">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-semibold">
              Delete Exam?
            </DialogTitle>
            <DialogDescription>
              This permanently removes &ldquo;{exam.title}&rdquo;, its student
              assignments, and all submitted answer sheets. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={deletingExam}
              onClick={() => setDeleteDialogOpen(false)}
              className="min-h-11 touch-manipulation"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingExam}
              onClick={() => void handleDeleteExam()}
              className="min-h-11 touch-manipulation gap-2"
            >
              {deletingExam && (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              )}
              <span>{deletingExam ? "Deleting…" : "Delete Exam"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
