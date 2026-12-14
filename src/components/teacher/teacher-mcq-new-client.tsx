"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Code2,
  FileJson,
  Loader2,
  Send,
  Sparkles,
  Upload,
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
import { cn } from "@/lib/utils";
import { ingestMcqExamFromJson } from "@/server/actions/mcq-exams";
import {
  formatZodPath,
  MAX_MCQ_JSON_BYTES,
  MAX_MCQ_QUESTIONS,
  mcqExamIngestionSchema,
  type McqQuestionInput,
  mcqQuestionInputSchema,
  parseMcqJsonString,
} from "@/server/validators/mcq-json";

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

interface TeacherMcqNewClientProps {
  subjects: SubjectOption[];
  students: StudentOption[];
}

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

const SAMPLE_MCQ_TEMPLATE = JSON.stringify(
  {
    questions: [
      {
        question:
          "A ray of light passes from air into glass (refractive index 1.5). What happens to its speed and frequency?",
        options: [
          "Speed decreases, frequency stays constant",
          "Speed increases, frequency stays constant",
          "Speed decreases, frequency decreases",
          "Both speed and frequency increase",
        ],
        correctAnswerIndex: 0,
        marks: 1,
        explanation:
          "Frequency is determined by the source and remains unchanged across media, while speed v = c / n decreases in glass.",
      },
      {
        question:
          "Which lens is used to correct myopia (nearsightedness)?",
        options: [
          "Convex (converging) lens",
          "Concave (diverging) lens",
          "Cylindrical lens",
          "Plane glass plate",
        ],
        correctAnswerIndex: 1,
        marks: 1,
        explanation:
          "Myopia focuses distant light in front of the retina; a diverging concave lens shifts the focal point back onto the retina.",
      },
      {
        question:
          "What is the focal length of a plane mirror?",
        options: ["Zero", "25 cm", "Infinity", "Equal to its thickness"],
        correctAnswerIndex: 2,
        marks: 2,
        explanation:
          "Parallel rays reflecting off a plane mirror remain parallel and never converge, corresponding to an infinite focal length.",
      },
    ],
  },
  null,
  2,
);

interface ValidationIssueItem {
  path: string;
  message: string;
  questionIndex: number | null;
}

interface PreviewQuestionItem {
  index: number;
  valid: boolean;
  data?: McqQuestionInput;
  errors: string[];
}

export function TeacherMcqNewClient({
  subjects,
  students,
}: TeacherMcqNewClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [subjectId, setSubjectId] = useState<string>(subjects[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("20");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>(() => {
    const defaultSubjectId = subjects[0]?.id;
    if (!defaultSubjectId) return [];
    return students
      .filter((s) => s.assignedSubjectIds.includes(defaultSubjectId))
      .map((s) => s.id);
  });

  const [rawJson, setRawJson] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  function toggleStudent(studentId: string) {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId],
    );
  }

  function handleSelectSubjectStudents() {
    if (!subjectId) return;
    const matching = students
      .filter((s) => s.assignedSubjectIds.includes(subjectId))
      .map((s) => s.id);
    setSelectedStudentIds(matching);
  }

  function handleSelectAllStudents() {
    setSelectedStudentIds(students.map((s) => s.id));
  }

  function handleLoadSample() {
    setRawJson(SAMPLE_MCQ_TEMPLATE);
    setUploadedFileName(null);
    setServerError(null);
    if (!title.trim()) setTitle("Optics & Mirrors Quick Check");
    if (!topic.trim()) setTopic("Ray Optics");
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > MAX_MCQ_JSON_BYTES) {
      toast.error(
        `File exceeds 512 KB limit (${Math.ceil(file.size / 1024)} KB).`,
      );
      return;
    }

    try {
      const text = await file.text();
      setRawJson(text);
      setUploadedFileName(file.name);
      setServerError(null);

      // Auto-populate metadata if present in uploaded JSON and fields are empty
      const parsed = parseMcqJsonString(text);
      if (parsed.ok && typeof parsed.data === "object" && parsed.data !== null && !Array.isArray(parsed.data)) {
        const record = parsed.data as Record<string, unknown>;
        if (!title.trim() && typeof record.title === "string") {
          setTitle(record.title);
        }
        if (!topic.trim() && typeof record.topic === "string") {
          setTopic(record.topic);
        }
        if (
          typeof record.durationMinutes === "number" &&
          Number.isFinite(record.durationMinutes)
        ) {
          setDurationMinutes(String(record.durationMinutes));
        }
      }
      toast.success(`Loaded ${file.name}`);
    } catch {
      toast.error("Could not read the selected JSON file.");
    }
  }

  const analysis = useMemo(() => {
    const trimmed = rawJson.trim();
    const parsedDuration = Number.parseInt(durationMinutes, 10);
    const byteLength = new TextEncoder().encode(rawJson).byteLength;

    if (trimmed.length === 0) {
      return {
        hasJson: false,
        syntaxError: null as string | null,
        issues: [] as ValidationIssueItem[],
        previewQuestions: [] as PreviewQuestionItem[],
        validQuestionCount: 0,
        totalMarks: 0,
        readyToPublish: false,
        byteLength,
      };
    }

    const parsedJson = parseMcqJsonString(rawJson);
    if (!parsedJson.ok) {
      return {
        hasJson: true,
        syntaxError: parsedJson.message,
        issues: [
          {
            path: "rawJson",
            message: parsedJson.message,
            questionIndex: null,
          },
        ],
        previewQuestions: [] as PreviewQuestionItem[],
        validQuestionCount: 0,
        totalMarks: 0,
        readyToPublish: false,
        byteLength,
      };
    }

    const rawQuestions: unknown[] | null = Array.isArray(parsedJson.data)
      ? parsedJson.data
      : typeof parsedJson.data === "object" &&
          parsedJson.data !== null &&
          Array.isArray((parsedJson.data as Record<string, unknown>).questions)
        ? ((parsedJson.data as Record<string, unknown>).questions as unknown[])
        : null;

    const previewQuestions: PreviewQuestionItem[] = [];
    if (rawQuestions) {
      for (let i = 0; i < Math.min(rawQuestions.length, MAX_MCQ_QUESTIONS); i++) {
        const qRes = mcqQuestionInputSchema.safeParse(rawQuestions[i]);
        if (qRes.success) {
          previewQuestions.push({
            index: i,
            valid: true,
            data: qRes.data,
            errors: [],
          });
        } else {
          previewQuestions.push({
            index: i,
            valid: false,
            errors: qRes.error.issues.map((issue) => {
              const subPath = formatZodPath(issue.path);
              return subPath === "root"
                ? issue.message
                : `${subPath}: ${issue.message}`;
            }),
          });
        }
      }
    }

    const candidatePayload = Array.isArray(parsedJson.data)
      ? {
          subjectId,
          title,
          topic,
          durationMinutes: Number.isFinite(parsedDuration) ? parsedDuration : 0,
          studentIds: selectedStudentIds,
          questions: parsedJson.data,
        }
      : typeof parsedJson.data === "object" && parsedJson.data !== null
        ? {
            ...(parsedJson.data as Record<string, unknown>),
            subjectId,
            title,
            topic,
            durationMinutes: Number.isFinite(parsedDuration)
              ? parsedDuration
              : 0,
            studentIds: selectedStudentIds,
          }
        : parsedJson.data;

    const fullResult = mcqExamIngestionSchema.safeParse(candidatePayload);
    const issues: ValidationIssueItem[] = [];

    if (!fullResult.success) {
      for (const issue of fullResult.error.issues) {
        const path = formatZodPath(issue.path);
        const qIndex =
          issue.path[0] === "questions" && typeof issue.path[1] === "number"
            ? issue.path[1]
            : null;
        issues.push({
          path,
          message: issue.message,
          questionIndex: qIndex,
        });
      }
    }

    const validQuestions = previewQuestions.filter((q) => q.valid && q.data);
    const totalMarks =
      Math.round(
        validQuestions.reduce((sum, q) => sum + (q.data?.marks ?? 0), 0) * 100,
      ) / 100;

    return {
      hasJson: true,
      syntaxError: null as string | null,
      issues,
      previewQuestions,
      validQuestionCount: validQuestions.length,
      totalMarks,
      readyToPublish: fullResult.success,
      byteLength,
    };
  }, [rawJson, subjectId, title, topic, durationMinutes, selectedStudentIds]);

  async function handlePublish() {
    if (!analysis.readyToPublish || submitting) return;
    setServerError(null);
    setSubmitting(true);

    try {
      const res = await ingestMcqExamFromJson({
        rawJson,
        subjectId,
        title: title.trim(),
        topic: topic.trim(),
        durationMinutes: Number.parseInt(durationMinutes, 10),
        studentIds: selectedStudentIds,
      });

      if (!res.ok) {
        setServerError(res.message);
        toast.error(res.message);
        return;
      }

      toast.success(
        `Published "${res.data.title}" (${res.data.questionCount} questions, ${res.data.totalMarks} marks)`,
      );
      router.push(`/teacher/exams/${res.data.examId}`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/teacher/exams"
            className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Back to Exams</span>
          </Link>
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground text-balance sm:text-3xl">
            MCQ JSON Ingestion Studio
          </h1>
          <p className="text-sm text-muted-foreground">
            Configure exam metadata, paste or upload a JSON question bank, and
            verify every answer key before publishing.
          </p>
        </div>

        <Button
          type="button"
          disabled={!analysis.readyToPublish || submitting || subjects.length === 0}
          onClick={() => void handlePublish()}
          className="min-h-11 shrink-0 touch-manipulation gap-2"
        >
          {submitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-4" strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{submitting ? "Publishing…" : "Publish MCQ Exam"}</span>
        </Button>
      </div>

      {serverError && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 p-3.5 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{serverError}</p>
        </div>
      )}

      {subjects.length === 0 ? (
        <Card className="border border-dashed border-border bg-card shadow-xs ring-0">
          <CardHeader>
            <CardTitle className="font-heading text-lg">
              Create a Subject First
            </CardTitle>
            <CardDescription>
              MCQ exams must belong to one of your subjects. Add a subject in
              your catalog before ingesting questions.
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
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
          {/* Left Column: Metadata + JSON Editor */}
          <div className="space-y-6">
            {/* Metadata Controls */}
            <Card className="border border-border bg-card shadow-xs ring-0">
              <CardHeader>
                <CardTitle className="font-heading text-lg font-semibold">
                  Exam Metadata &amp; Students
                </CardTitle>
                <CardDescription>
                  Applied to the published MCQ exam alongside your JSON
                  questions.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="mcq-subject">Subject</Label>
                    <select
                      id="mcq-subject"
                      value={subjectId}
                      onChange={(e) => setSubjectId(e.target.value)}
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
                    <Label htmlFor="mcq-duration">Duration (minutes)</Label>
                    <Input
                      id="mcq-duration"
                      type="number"
                      min={1}
                      max={180}
                      inputMode="numeric"
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(e.target.value)}
                      className="min-h-11 font-mono text-base tabular-nums sm:text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="mcq-title">Exam Title</Label>
                    <Input
                      id="mcq-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Physics Chapter 4 MCQ"
                      maxLength={150}
                      className="min-h-11 text-base sm:text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="mcq-topic">Topic</Label>
                    <Input
                      id="mcq-topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="e.g., Optics & Refraction"
                      maxLength={120}
                      className="min-h-11 text-base sm:text-sm"
                    />
                  </div>
                </div>

                {/* Student Multi-Select */}
                <div className="space-y-2.5 border-t border-border pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Label className="text-sm font-medium text-foreground">
                        Assign Students (
                        <span className="font-mono tabular-nums">
                          {selectedStudentIds.length}
                        </span>
                        /{students.length})
                      </Label>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleSelectSubjectStudents}
                        className="min-h-11 touch-manipulation text-xs"
                      >
                        Subject Students
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleSelectAllStudents}
                        className="min-h-11 touch-manipulation text-xs"
                      >
                        Select All
                      </Button>
                      {selectedStudentIds.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedStudentIds([])}
                          className="min-h-11 touch-manipulation text-xs text-muted-foreground"
                        >
                          Clear
                        </Button>
                      )}
                    </div>
                  </div>

                  {students.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No approved students yet. Approve or add students in{" "}
                      <Link
                        href="/teacher/students"
                        className="font-medium text-accent-brand underline underline-offset-4"
                      >
                        Roster
                      </Link>{" "}
                      first.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {students.map((student) => {
                        const selected = selectedStudentIds.includes(student.id);
                        return (
                          <button
                            key={student.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleStudent(student.id)}
                            className={cn(
                              "inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                              selected
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-card text-foreground hover:bg-muted",
                            )}
                          >
                            {selected && (
                              <Check className="size-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>{student.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Monospace JSON Editor */}
            <Card className="border border-border bg-card shadow-xs ring-0">
              <CardHeader className="space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2 font-heading text-lg font-semibold">
                      <Code2 className="size-4 text-muted-foreground" aria-hidden="true" />
                      <span>Questions JSON</span>
                    </CardTitle>
                    <CardDescription>
                      Paste a{" "}
                      <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
                        {"{ questions: [...] }"}
                      </code>{" "}
                      object or a JSON array (max 512 KB, 200 questions).
                    </CardDescription>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => void handleFileUpload(e)}
                      className="sr-only"
                      aria-label="Upload JSON file"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-11 touch-manipulation gap-2"
                    >
                      <Upload className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>Upload .json</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleLoadSample}
                      className="min-h-11 touch-manipulation gap-2"
                    >
                      <Sparkles className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>Load Sample</span>
                    </Button>
                  </div>
                </div>

                {uploadedFileName && (
                  <div className="inline-flex w-fit items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2.5 py-1 text-xs text-foreground">
                    <FileJson className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    <span>{uploadedFileName}</span>
                  </div>
                )}
              </CardHeader>

              <CardContent className="space-y-2">
                <Label htmlFor="mcq-json-editor" className="sr-only">
                  MCQ JSON Payload
                </Label>
                <textarea
                  id="mcq-json-editor"
                  value={rawJson}
                  onChange={(e) => {
                    setRawJson(e.target.value);
                    setServerError(null);
                  }}
                  spellCheck={false}
                  placeholder={`{\n  "questions": [\n    {\n      "question": "Which unit measures electric resistance?",\n      "options": ["Volt", "Ampere", "Ohm", "Watt"],\n      "correctAnswerIndex": 2,\n      "marks": 1,\n      "explanation": "Resistance is measured in Ohms (Ω)."\n    }\n  ]\n}`}
                  className="min-h-72 w-full rounded-lg border border-border bg-muted/30 p-3.5 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:min-h-96 sm:text-sm"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-mono tabular-nums">
                    {(analysis.byteLength / 1024).toFixed(1)} / 512.0 KB
                  </span>
                  <span>
                    0-indexed{" "}
                    <code className="rounded bg-muted px-1 py-0.5 font-mono">
                      correctAnswerIndex
                    </code>{" "}
                    (0 = A, 1 = B, 2 = C, 3 = D)
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Live Validation & Preview Pane */}
          <div className="space-y-4 lg:sticky lg:top-20">
            <Card className="border border-border bg-card shadow-xs ring-0">
              <CardHeader className="space-y-3 border-b border-border pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="font-heading text-lg font-semibold">
                    Live Validation &amp; Preview
                  </CardTitle>
                  {analysis.readyToPublish ? (
                    <Badge
                      variant="outline"
                      className="gap-1 border-success/40 bg-success/10 text-success"
                    >
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      <span>Ready to Publish</span>
                    </Badge>
                  ) : analysis.hasJson ? (
                    <Badge
                      variant="outline"
                      className="gap-1 border-destructive/40 bg-destructive/10 text-destructive"
                    >
                      <AlertCircle className="size-3.5" aria-hidden="true" />
                      <span>
                        {analysis.issues.length} issue
                        {analysis.issues.length === 1 ? "" : "s"}
                      </span>
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-border bg-muted text-muted-foreground"
                    >
                      Waiting for JSON
                    </Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  {subjects.find((s) => s.id === subjectId) && (
                    <SubjectPill
                      name={subjects.find((s) => s.id === subjectId)!.name}
                      colorHex={
                        subjects.find((s) => s.id === subjectId)!.colorHex
                      }
                    />
                  )}
                  <span className="font-mono tabular-nums">
                    {analysis.validQuestionCount} valid question
                    {analysis.validQuestionCount === 1 ? "" : "s"}
                  </span>
                  <span className="font-mono tabular-nums">
                    {analysis.totalMarks} total marks
                  </span>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                {!analysis.hasJson && (
                  <div className="rounded-lg border border-dashed border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">
                    Paste JSON on the left, upload a{" "}
                    <code className="font-mono text-xs">.json</code> file, or
                    click <strong>Load Sample</strong> to inspect the live
                    preview.
                  </div>
                )}

                {analysis.issues.length > 0 && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3.5"
                  >
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-destructive">
                      <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                      <span>Validation Errors</span>
                    </p>
                    <ul className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
                      {analysis.issues.map((issue, idx) => (
                        <li
                          key={`${issue.path}-${idx}`}
                          className="flex flex-wrap items-baseline gap-1.5 text-foreground"
                        >
                          <code className="rounded bg-destructive/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-destructive">
                            {issue.path}
                          </code>
                          <span className="text-muted-foreground">
                            {issue.message}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {analysis.previewQuestions.length > 0 && (
                  <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
                    {analysis.previewQuestions.map((item) => {
                      if (!item.valid || !item.data) {
                        return (
                          <div
                            key={item.index}
                            className="rounded-lg border border-destructive/50 bg-destructive/5 p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-destructive tabular-nums">
                                Question #{item.index + 1} (Invalid)
                              </span>
                              <Badge
                                variant="outline"
                                className="border-destructive/40 bg-destructive/10 text-destructive"
                              >
                                Needs Fix
                              </Badge>
                            </div>
                            <ul className="mt-2 space-y-1 text-xs text-destructive">
                              {item.errors.map((err, errIdx) => (
                                <li key={errIdx} className="break-words">
                                  • {err}
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      }

                      const q = item.data;
                      return (
                        <div
                          key={item.index}
                          className="space-y-2.5 rounded-lg border border-border bg-card p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-muted-foreground tabular-nums">
                              Q{item.index + 1}
                            </span>
                            <Badge
                              variant="outline"
                              className="border-border bg-muted/60 font-mono text-xs tabular-nums"
                            >
                              {q.marks} {q.marks === 1 ? "mark" : "marks"}
                            </Badge>
                          </div>

                          <p className="break-words text-sm font-medium leading-relaxed text-foreground">
                            {q.question}
                          </p>

                          <div className="grid gap-1.5">
                            {q.options.map((opt, optIdx) => {
                              const isCorrect = optIdx === q.correctAnswerIndex;
                              return (
                                <div
                                  key={optIdx}
                                  className={cn(
                                    "flex items-start justify-between gap-2 rounded-md border px-2.5 py-2 text-xs",
                                    isCorrect
                                      ? "border-success/50 bg-success/10 text-foreground"
                                      : "border-border bg-muted/20 text-muted-foreground",
                                  )}
                                >
                                  <div className="flex min-w-0 items-start gap-2">
                                    <span
                                      className={cn(
                                        "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded font-mono text-[11px] font-semibold",
                                        isCorrect
                                          ? "bg-success text-white"
                                          : "bg-muted text-foreground",
                                      )}
                                    >
                                      {OPTION_LETTERS[optIdx]}
                                    </span>
                                    <span className="break-words leading-snug">
                                      {opt}
                                    </span>
                                  </div>
                                  {isCorrect && (
                                    <span className="inline-flex shrink-0 items-center gap-1 font-medium text-success">
                                      <CheckCircle2
                                        className="size-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Correct</span>
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {q.explanation && (
                            <p className="rounded-md border border-border bg-muted/30 px-2.5 py-2 text-xs leading-relaxed text-muted-foreground break-words">
                              <strong className="font-medium text-foreground">
                                Explanation:
                              </strong>{" "}
                              {q.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
