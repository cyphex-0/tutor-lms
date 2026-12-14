"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  FileText,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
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
import { cn } from "@/lib/utils";
import {
  createQuestionPaperUploadUrl,
  createWrittenExam,
} from "@/server/actions/exams";
import {
  ALLOWED_QUESTION_PAPER_MIME_TYPES,
  type AllowedQuestionPaperMimeType,
  MAX_QUESTION_PAPER_SIZE_BYTES,
} from "@/server/validators/exams";

interface SubjectOption {
  id: string;
  name: string;
  colorHex: string;
}

interface StudentOption {
  id: string;
  name: string;
  assignedSubjectIds: string[];
}

interface TeacherExamNewClientProps {
  subjects: SubjectOption[];
  students: StudentOption[];
}

interface UploadedPaperState {
  objectKey: string;
  publicUrl: string;
  fileName: string;
  mimeType: AllowedQuestionPaperMimeType;
  sizeBytes: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function TeacherExamNewClient({
  subjects,
  students,
}: TeacherExamNewClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [subjectId, setSubjectId] = useState<string>(subjects[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("45");
  const [totalMarks, setTotalMarks] = useState("20");
  const [instructions, setInstructions] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  const [paper, setPaper] = useState<UploadedPaperState | null>(null);
  const [uploadingPaper, setUploadingPaper] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [paperError, setPaperError] = useState<string | null>(null);

  const [submittingAs, setSubmittingAs] = useState<"DRAFT" | "PUBLISHED" | null>(
    null,
  );
  const [formError, setFormError] = useState<string | null>(null);

  const isBusy = submittingAs !== null || uploadingPaper;

  function toggleStudent(studentId: string) {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId],
    );
  }

  function selectSubjectStudents() {
    const matching = students
      .filter((s) => s.assignedSubjectIds.includes(subjectId))
      .map((s) => s.id);
    if (matching.length > 0) {
      setSelectedStudentIds(matching);
    } else {
      setSelectedStudentIds(students.map((s) => s.id));
    }
  }

  async function handlePaperChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setPaperError(null);

    if (
      !ALLOWED_QUESTION_PAPER_MIME_TYPES.includes(
        file.type as AllowedQuestionPaperMimeType,
      )
    ) {
      setPaperError("Please upload a JPEG, PNG, WebP image, or PDF file.");
      return;
    }

    if (file.size <= 0 || file.size > MAX_QUESTION_PAPER_SIZE_BYTES) {
      setPaperError("Question paper must be 10 MB or smaller.");
      return;
    }

    const mimeType = file.type as AllowedQuestionPaperMimeType;
    setUploadingPaper(true);
    setUploadProgress(0);

    try {
      const urlRes = await createQuestionPaperUploadUrl({
        mimeType,
        sizeBytes: file.size,
      });

      if (!urlRes.ok) {
        setPaperError(urlRes.message);
        return;
      }

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", urlRes.data.uploadUrl, true);
        xhr.timeout = 60_000;
        xhr.setRequestHeader("Content-Type", mimeType);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            setUploadProgress(100);
            resolve();
          } else {
            reject(new Error(`Upload failed (HTTP ${xhr.status}).`));
          }
        };
        xhr.onerror = () => reject(new Error("Network error during upload."));
        xhr.ontimeout = () => reject(new Error("Upload timed out."));
        xhr.send(file);
      });

      setPaper({
        objectKey: urlRes.data.objectKey,
        publicUrl: urlRes.data.publicUrl,
        fileName: file.name,
        mimeType,
        sizeBytes: file.size,
      });
      toast.success("Question paper uploaded");
    } catch (err) {
      setPaperError(
        err instanceof Error ? err.message : "Failed to upload question paper.",
      );
    } finally {
      setUploadingPaper(false);
    }
  }

  async function submitExam(status: "DRAFT" | "PUBLISHED") {
    setFormError(null);

    if (!subjectId) {
      setFormError("Please select a subject first.");
      return;
    }

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2) {
      setFormError("Exam title must be at least 2 characters.");
      return;
    }

    const duration = Number.parseInt(durationMinutes, 10);
    if (!Number.isFinite(duration) || duration < 1 || duration > 480) {
      setFormError("Duration must be between 1 and 480 minutes.");
      return;
    }

    const marks = Number.parseFloat(totalMarks);
    if (!Number.isFinite(marks) || marks <= 0 || marks > 10000) {
      setFormError("Total marks must be greater than 0.");
      return;
    }

    if (!instructions.trim() && !paper) {
      setFormError(
        "Provide either written prompt instructions or upload a question paper.",
      );
      return;
    }

    setSubmittingAs(status);
    try {
      const res = await createWrittenExam({
        subjectId,
        title: trimmedTitle,
        topic: topic.trim() || null,
        instructions: instructions.trim() || null,
        durationMinutes: duration,
        totalMarks: marks,
        questionPaperKey: paper?.objectKey ?? null,
        status,
        studentIds: selectedStudentIds,
      });

      if (!res.ok) {
        setFormError(res.message);
        return;
      }

      toast.success(
        status === "PUBLISHED" ? "Exam published" : "Exam saved as draft",
      );
      router.push(`/teacher/exams/${res.data.id}`);
      router.refresh();
    } finally {
      setSubmittingAs(null);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitExam("PUBLISHED");
  }

  if (subjects.length === 0) {
    return (
      <div className="space-y-6">
        <Link
          href="/teacher/exams"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to Exams</span>
        </Link>
        <Card className="border border-border bg-card shadow-xs ring-0">
          <CardHeader>
            <CardTitle className="font-heading text-lg font-semibold">
              Create a subject first
            </CardTitle>
            <CardDescription>
              Every exam belongs to a subject. Add at least one subject before creating an exam.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/teacher/subjects"
              className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Go to Subjects
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/teacher/exams"
          className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Exams</span>
        </Link>
      </div>

      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground text-balance sm:text-3xl">
          Create Written (CQ) Exam
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure timing, question prompt or paper, and assign approved students.
        </p>
      </div>

      <form onSubmit={handleFormSubmit} className="space-y-6">
        {formError && (
          <div
            role="alert"
            aria-live="polite"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive"
          >
            <AlertCircle
              className="mt-0.5 size-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{formError}</span>
          </div>
        )}

        {/* Exam Details */}
        <Card className="border border-border bg-card shadow-xs ring-0">
          <CardHeader>
            <CardTitle className="font-heading text-lg font-semibold">
              Exam Details
            </CardTitle>
            <CardDescription>
              The timer starts for each student when they confirm &ldquo;Start Exam&rdquo;.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="exam-subject">Subject</Label>
                <select
                  id="exam-subject"
                  name="subjectId"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  disabled={isBusy}
                  className="min-h-11 w-full rounded-md border border-border bg-card px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
                >
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exam-topic">Topic (optional)</Label>
                <Input
                  id="exam-topic"
                  name="topic"
                  type="text"
                  autoComplete="off"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Thermodynamics Ch. 3…"
                  maxLength={200}
                  disabled={isBusy}
                  className="min-h-11 text-base sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exam-title">Exam Title</Label>
              <Input
                id="exam-title"
                name="title"
                type="text"
                autoComplete="off"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Physics Weekly CQ Test 4…"
                maxLength={200}
                disabled={isBusy}
                className="min-h-11 text-base sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="exam-duration">Duration (minutes)</Label>
                <Input
                  id="exam-duration"
                  name="durationMinutes"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={480}
                  required
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  disabled={isBusy}
                  className="min-h-11 font-mono text-base tabular-nums sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exam-marks">Total Marks</Label>
                <Input
                  id="exam-marks"
                  name="totalMarks"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={10000}
                  step="any"
                  required
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(e.target.value)}
                  disabled={isBusy}
                  className="min-h-11 font-mono text-base tabular-nums sm:text-sm"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Prompt & Question Paper */}
        <Card className="border border-border bg-card shadow-xs ring-0">
          <CardHeader>
            <CardTitle className="font-heading text-lg font-semibold">
              Questions &amp; Instructions
            </CardTitle>
            <CardDescription>
              Write the CQ prompt below, attach a question paper image or PDF, or both.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="exam-instructions">Prompt / Instructions</Label>
              <textarea
                id="exam-instructions"
                name="instructions"
                rows={5}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Write question prompts, mark distribution, or exam rules…"
                maxLength={4000}
                disabled={isBusy}
                className="w-full rounded-md border border-border bg-card px-3 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label>Question Paper (Image or PDF, max 10&nbsp;MB)</Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handlePaperChange}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
              />

              {paper ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-border bg-card text-primary">
                      <FileText className="size-5" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {paper.fileName}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground tabular-nums">
                        {formatBytes(paper.sizeBytes)}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={isBusy}
                    onClick={() => setPaper(null)}
                    aria-label="Remove question paper"
                    className="min-h-11 min-w-11 shrink-0 touch-manipulation text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-11 w-full touch-manipulation gap-2 border-dashed border-border bg-card text-foreground hover:bg-muted"
                >
                  {uploadingPaper ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      <span className="font-mono tabular-nums">
                        Uploading… {uploadProgress}%
                      </span>
                    </>
                  ) : (
                    <>
                      <Upload className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>Upload Question Paper (Optional)</span>
                    </>
                  )}
                </Button>
              )}

              {paperError && (
                <p role="alert" className="text-xs text-destructive">
                  {paperError}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Student Multi-Select */}
        <Card className="border border-border bg-card shadow-xs ring-0">
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="font-heading text-lg font-semibold">
                Assign Students
              </CardTitle>
              <CardDescription>
                <span className="font-mono tabular-nums">
                  {selectedStudentIds.length}
                </span>{" "}
                of{" "}
                <span className="font-mono tabular-nums">{students.length}</span>{" "}
                approved students selected
              </CardDescription>
            </div>
            {students.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={selectSubjectStudents}
                  className="min-h-11 touch-manipulation sm:min-h-9"
                >
                  Select Subject Students
                </Button>
                {selectedStudentIds.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => setSelectedStudentIds([])}
                    className="min-h-11 touch-manipulation sm:min-h-9"
                  >
                    Clear
                  </Button>
                )}
              </div>
            )}
          </CardHeader>
          <CardContent>
            {students.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No approved students yet. You can save as Draft and assign students later.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {students.map((student) => {
                  const selected = selectedStudentIds.includes(student.id);
                  const inSubject = student.assignedSubjectIds.includes(subjectId);
                  return (
                    <button
                      key={student.id}
                      type="button"
                      aria-pressed={selected}
                      disabled={isBusy}
                      onClick={() => toggleStudent(student.id)}
                      className={cn(
                        "flex min-h-11 touch-manipulation items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        selected
                          ? "border-primary bg-primary/5 font-medium text-foreground"
                          : "border-border bg-card text-foreground hover:bg-muted/60",
                      )}
                    >
                      <span className="min-w-0 truncate">{student.name}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        {inSubject && (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                            Enrolled
                          </span>
                        )}
                        <span
                          className={cn(
                            "flex size-5 items-center justify-center rounded border",
                            selected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card",
                          )}
                        >
                          {selected && (
                            <Check className="size-3.5" strokeWidth={2.25} aria-hidden="true" />
                          )}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={isBusy}
            onClick={() => void submitExam("DRAFT")}
            className="min-h-11 touch-manipulation gap-2 border-border bg-card px-5 text-foreground hover:bg-muted"
          >
            {submittingAs === "DRAFT" && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            <span>{submittingAs === "DRAFT" ? "Saving…" : "Save as Draft"}</span>
          </Button>

          <Button
            type="submit"
            disabled={isBusy}
            className="min-h-11 touch-manipulation gap-2 bg-primary px-6 text-primary-foreground hover:bg-primary/90"
          >
            {submittingAs === "PUBLISHED" && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            <span>
              {submittingAs === "PUBLISHED" ? "Publishing…" : "Publish Exam"}
            </span>
          </Button>
        </div>
      </form>
    </div>
  );
}
