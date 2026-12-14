"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AttemptStatus, ExamType } from "@prisma/client";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
  Send,
  Trash2,
  ZoomIn,
} from "lucide-react";
import { toast } from "sonner";
import {
  ImageUploader,
  type UploadedImageItem,
} from "@/components/shared/ImageUploader";
import {
  ProofLightbox,
  type ProofLightboxImage,
} from "@/components/shared/ProofLightbox";
import { SubjectPill } from "@/components/shared/subject-pill";
import { AuthoritativeTimer } from "@/components/student/AuthoritativeTimer";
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
import {
  attachWrittenAnswerImage,
  createWrittenAnswerUploadUrl,
  deleteWrittenAnswerImage,
  reorderWrittenAnswerImages,
  submitWrittenExam,
} from "@/server/actions/written-exams";
import { MAX_WRITTEN_PAGES_PER_ATTEMPT } from "@/server/validators/exams";

interface WrittenPageItem {
  id: string;
  objectKey: string;
  url: string;
  pageNumber: number;
  uploadedAt: Date;
}

interface StudentExamRoomData {
  id: string;
  examId: string;
  startedAt: Date;
  endsAt: Date;
  status: AttemptStatus;
  exam: {
    id: string;
    title: string;
    topic: string | null;
    instructions: string | null;
    type: ExamType;
    durationMinutes: number;
    totalMarks: number;
    questionPaperUrl: string | null;
    subject: {
      id: string;
      name: string;
      colorHex: string;
    };
    teacher: {
      id: string;
      name: string;
    };
  };
  writtenImages: WrittenPageItem[];
}

interface StudentExamRoomClientProps {
  room: StudentExamRoomData;
}

export function StudentExamRoomClient({ room }: StudentExamRoomClientProps) {
  const router = useRouter();
  const redirectTimerRef = useRef<number | null>(null);

  const [pages, setPages] = useState<WrittenPageItem[]>(room.writtenImages);
  const [isExpired, setIsExpired] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [paperLightboxOpen, setPaperLightboxOpen] = useState(false);
  const [answerLightboxIndex, setAnswerLightboxIndex] = useState<number | null>(
    null,
  );

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleExpire = useCallback(() => {
    setIsExpired(true);
    setSubmitDialogOpen(false);
    if (redirectTimerRef.current === null) {
      redirectTimerRef.current = window.setTimeout(() => {
        router.replace(`/student/exams/${room.exam.id}`);
        router.refresh();
      }, 2200);
    }
  }, [room.exam.id, router]);

  const uploaderImages: UploadedImageItem[] = useMemo(
    () =>
      pages.map((p) => ({
        id: p.id,
        url: p.url,
      })),
    [pages],
  );

  const answerLightboxImages: ProofLightboxImage[] = useMemo(
    () =>
      pages.map((p, idx) => ({
        id: p.id,
        url: p.url,
        uploadedAt: p.uploadedAt,
        caption: `Page ${idx + 1}`,
      })),
    [pages],
  );

  const isPdfPaper =
    Boolean(room.exam.questionPaperUrl) &&
    room.exam.questionPaperUrl!.toLowerCase().endsWith(".pdf");

  const controlsLocked = isExpired || submitting;

  async function handleMovePage(index: number, direction: -1 | 1) {
    if (controlsLocked || reordering) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= pages.length) return;

    const previous = pages;
    const next = [...pages];
    const currentItem = next[index];
    const targetItem = next[targetIndex];
    if (!currentItem || !targetItem) return;

    next[index] = targetItem;
    next[targetIndex] = currentItem;
    const renumbered = next.map((item, idx) => ({
      ...item,
      pageNumber: idx + 1,
    }));

    setPages(renumbered);
    setReordering(true);

    try {
      const res = await reorderWrittenAnswerImages({
        attemptId: room.id,
        orderedImageIds: renumbered.map((p) => p.id),
      });
      if (!res.ok) {
        setPages(previous);
        toast.error(res.message);
      }
    } finally {
      setReordering(false);
    }
  }

  async function handleDeletePage(imageId: string) {
    if (controlsLocked || deletingId) return;
    setDeletingId(imageId);
    try {
      const res = await deleteWrittenAnswerImage({
        attemptId: room.id,
        imageId,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      setPages((prev) =>
        prev
          .filter((p) => p.id !== imageId)
          .map((p, idx) => ({ ...p, pageNumber: idx + 1 })),
      );
      toast.success("Page removed");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleFinalSubmit() {
    if (controlsLocked || pages.length === 0) return;
    setSubmitting(true);
    try {
      const res = await submitWrittenExam({ attemptId: room.id });
      if (!res.ok) {
        toast.error(res.message);
        setSubmitDialogOpen(false);
        return;
      }
      toast.success("Answer sheet submitted");
      router.replace(`/student/exams/${room.exam.id}`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  if (room.exam.type === "MCQ") {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="sticky top-16 z-20 flex items-center justify-between gap-3 rounded-xl border border-border bg-card/95 px-4 py-3 backdrop-blur-xs">
          <p className="truncate font-heading text-base font-semibold text-foreground">
            {room.exam.title}
          </p>
          <AuthoritativeTimer endsAt={room.endsAt} onExpire={handleExpire} />
        </div>
        <Card className="border border-border bg-card shadow-xs ring-0">
          <CardHeader>
            <CardTitle className="font-heading text-lg font-semibold">
              MCQ Exam Runner
            </CardTitle>
            <CardDescription>
              MCQ question rendering and instant grading will be wired in Phase 5.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href={`/student/exams/${room.exam.id}`}
              className="inline-flex min-h-11 items-center rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
            >
              Back to Exam Briefing
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Sticky Authoritative Timer Bar */}
      <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/95 px-4 py-3 shadow-xs backdrop-blur-xs">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <SubjectPill
              name={room.exam.subject.name}
              colorHex={room.exam.subject.colorHex}
            />
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {room.exam.totalMarks}&nbsp;marks
            </span>
          </div>
          <h1 className="mt-1 truncate font-heading text-base font-semibold text-foreground sm:text-lg">
            {room.exam.title}
          </h1>
        </div>

        <AuthoritativeTimer endsAt={room.endsAt} onExpire={handleExpire} />
      </div>

      {/* Expiry Lock Banner */}
      {isExpired && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-destructive"
        >
          <Lock className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-heading text-sm font-semibold sm:text-base">
              Time Expired — Locking Exam Room
            </p>
            <p className="text-xs leading-relaxed sm:text-sm">
              New uploads and edits are locked. Redirecting to your submission
              status…
            </p>
          </div>
        </div>
      )}

      {/* Question Paper & Prompt */}
      <Card className="border border-border bg-card shadow-xs ring-0">
        <CardHeader>
          <CardTitle className="font-heading text-lg font-semibold">
            Question Paper
          </CardTitle>
          {room.exam.topic && (
            <CardDescription>Topic: {room.exam.topic}</CardDescription>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {room.exam.instructions && (
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="max-w-prose whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {room.exam.instructions}
              </p>
            </div>
          )}

          {room.exam.questionPaperUrl && (
            <div>
              {isPdfPaper ? (
                <a
                  href={room.exam.questionPaperUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <FileText className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Open Question Paper PDF</span>
                  <ExternalLink className="size-3.5 text-muted-foreground" aria-hidden="true" />
                </a>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setPaperLightboxOpen(true)}
                    className="group relative block w-full overflow-hidden rounded-lg border border-border bg-muted/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={room.exam.questionPaperUrl}
                      alt={`${room.exam.title} question paper`}
                      width={800}
                      height={600}
                      className="max-h-72 w-full object-contain"
                    />
                    <span className="absolute right-2.5 bottom-2.5 inline-flex min-h-9 items-center gap-1.5 rounded-md bg-foreground/80 px-3 text-xs font-medium text-background">
                      <ZoomIn className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Zoom Paper</span>
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Answer Sheet Upload Tray */}
      <Card className="border border-border bg-card shadow-xs ring-0">
        <CardHeader>
          <CardTitle className="font-heading text-lg font-semibold">
            Answer Sheet Pages
          </CardTitle>
          <CardDescription>
            Take clear photos of each page in order. Photos are compressed automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ImageUploader.Root
            images={uploaderImages}
            maxImages={MAX_WRITTEN_PAGES_PER_ATTEMPT}
            disabled={controlsLocked}
            onRequestUploadUrl={async (payload) => {
              const res = await createWrittenAnswerUploadUrl({
                attemptId: room.id,
                mimeType: payload.mimeType,
                sizeBytes: payload.sizeBytes,
              });
              return res;
            }}
            onConfirmUpload={async (payload) => {
              const res = await attachWrittenAnswerImage({
                attemptId: room.id,
                objectKey: payload.objectKey,
              });
              if (!res.ok) return res;
              setPages((prev) => [...prev, res.data]);
              return {
                ok: true,
                data: {
                  id: res.data.id,
                  url: res.data.url,
                },
              };
            }}
          >
            <ImageUploader.Status />
            <ImageUploader.Controls />
          </ImageUploader.Root>

          {/* Numbered Page 1, Page 2... Cards */}
          {pages.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/30 p-5 text-center text-sm text-muted-foreground">
              No answer pages uploaded yet. Use Camera or Gallery above to add Page 1.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pages.map((page, index) => {
                const isDeleting = deletingId === page.id;
                return (
                  <div
                    key={page.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-2.5 sm:p-3"
                  >
                    <button
                      type="button"
                      onClick={() => setAnswerLightboxIndex(index)}
                      className="flex min-w-0 flex-1 touch-manipulation items-center gap-3 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={page.url}
                        alt={`Answer sheet page ${index + 1}`}
                        width={64}
                        height={64}
                        className="size-14 shrink-0 rounded-md border border-border bg-muted object-cover sm:size-16"
                      />
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
                          Page {index + 1}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Tap to zoom &amp; verify
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={controlsLocked || reordering || index === 0}
                        onClick={() => void handleMovePage(index, -1)}
                        aria-label={`Move Page ${index + 1} up`}
                        className="min-h-11 min-w-11 touch-manipulation"
                      >
                        <ArrowUp className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={
                          controlsLocked || reordering || index === pages.length - 1
                        }
                        onClick={() => void handleMovePage(index, 1)}
                        aria-label={`Move Page ${index + 1} down`}
                        className="min-h-11 min-w-11 touch-manipulation"
                      >
                        <ArrowDown className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={controlsLocked || isDeleting}
                        onClick={() => void handleDeletePage(page.id)}
                        aria-label={`Delete Page ${index + 1}`}
                        className="min-h-11 min-w-11 touch-manipulation text-destructive hover:bg-destructive/10"
                      >
                        {isDeleting ? (
                          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Final Submit Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {pages.length === 0 ? (
            <>
              <AlertCircle className="size-4 text-warning" aria-hidden="true" />
              <span>Upload at least 1 page before submitting.</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
              <span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {pages.length}
                </span>{" "}
                page{pages.length === 1 ? "" : "s"} ready to submit
              </span>
            </>
          )}
        </div>

        <Button
          type="button"
          disabled={controlsLocked || pages.length === 0}
          onClick={() => setSubmitDialogOpen(true)}
          className="min-h-11 touch-manipulation gap-2 bg-primary px-6 text-primary-foreground hover:bg-primary/90"
        >
          <Send className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Submit Answer Sheet</span>
        </Button>
      </div>

      {/* Question Paper Lightbox */}
      {room.exam.questionPaperUrl && !isPdfPaper && (
        <ProofLightbox.Root
          open={paperLightboxOpen}
          onOpenChange={setPaperLightboxOpen}
          images={[
            {
              id: "question-paper",
              url: room.exam.questionPaperUrl,
              caption: `${room.exam.title} — Question Paper`,
            },
          ]}
          title="Question Paper"
          subtitle={room.exam.title}
        />
      )}

      {/* Answer Pages Lightbox */}
      <ProofLightbox.Root
        open={answerLightboxIndex !== null}
        onOpenChange={(open) => {
          if (!open) setAnswerLightboxIndex(null);
        }}
        images={answerLightboxImages}
        initialIndex={answerLightboxIndex ?? 0}
        title="Your Answer Sheet"
        subtitle={room.exam.title}
      />

      {/* Submit Confirmation Dialog */}
      <Dialog open={submitDialogOpen} onOpenChange={setSubmitDialogOpen}>
        <DialogContent className="max-w-md overscroll-contain">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-semibold">
              Submit Answer Sheet?
            </DialogTitle>
            <DialogDescription>
              You are submitting{" "}
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {pages.length}
              </span>{" "}
              page{pages.length === 1 ? "" : "s"} for &ldquo;{room.exam.title}
              &rdquo;. You cannot add or remove pages after submitting.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => setSubmitDialogOpen(false)}
              className="min-h-11 touch-manipulation"
            >
              Keep Editing
            </Button>
            <Button
              type="button"
              disabled={submitting || isExpired}
              onClick={() => void handleFinalSubmit()}
              className="min-h-11 touch-manipulation gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {submitting && (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              )}
              <span>{submitting ? "Submitting…" : "Confirm Submit"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
