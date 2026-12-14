"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  Circle,
  Copy,
  Edit3,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  ProofLightbox,
  type ProofLightboxImage,
} from "@/components/shared/ProofLightbox";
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
import {
  formatDisplayDate,
  getLocalDateString,
  shiftDateString,
} from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import {
  reviewChecklistItem,
  upsertDailyChecklist,
} from "@/server/actions/checklists";
import type {
  ChecklistItemRecord,
  DailyChecklistRecord,
} from "@/server/dal/checklists";

export interface TeacherChecklistStudentOption {
  id: string;
  name: string;
  assignedSubjects: Array<{
    id: string;
    name: string;
    colorHex: string;
  }>;
}

interface BuilderItemRow {
  localKey: string;
  id?: string;
  title: string;
  description: string;
  showDescription: boolean;
}

interface TeacherChecklistsClientProps {
  initialDate: string;
  hasExplicitDateParam: boolean;
  initialChecklists: DailyChecklistRecord[];
  students: TeacherChecklistStudentOption[];
  subjects: Array<{ id: string; name: string; colorHex: string }>;
  lockedStudentId?: string;
  initialStudentFilter?: string;
  initialSubjectFilter?: string;
}

function makeLocalKey(): string {
  return `row-${Math.random().toString(36).slice(2, 10)}`;
}

function createEmptyRow(): BuilderItemRow {
  return {
    localKey: makeLocalKey(),
    title: "",
    description: "",
    showDescription: false,
  };
}

export function TeacherChecklistsClient({
  initialDate,
  hasExplicitDateParam,
  initialChecklists,
  students,
  subjects,
  lockedStudentId,
  initialStudentFilter = "",
  initialSubjectFilter = "",
}: TeacherChecklistsClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [checklists, setChecklists] =
    useState<DailyChecklistRecord[]>(initialChecklists);
  const [studentFilter, setStudentFilter] = useState(
    lockedStudentId || initialStudentFilter,
  );
  const [subjectFilter, setSubjectFilter] = useState(initialSubjectFilter);

  // Sync server props when searchParams navigation completes
  useEffect(() => {
    setSelectedDate(initialDate);
  }, [initialDate]);

  useEffect(() => {
    setChecklists(initialChecklists);
  }, [initialChecklists]);

  // Align initial default date with user's local calendar date if no ?date= was provided
  useEffect(() => {
    if (hasExplicitDateParam) return;
    const localToday = getLocalDateString();
    if (localToday !== initialDate) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("date", localToday);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }
  }, [hasExplicitDateParam, initialDate, pathname, router, searchParams]);

  // Builder state
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderStudentId, setBuilderStudentId] = useState(
    lockedStudentId || initialStudentFilter || students[0]?.id || "",
  );
  const [builderSubjectId, setBuilderSubjectId] = useState("");
  const [builderNotes, setBuilderNotes] = useState("");
  const [builderRows, setBuilderRows] = useState<BuilderItemRow[]>([
    createEmptyRow(),
  ]);
  const [savingBuilder, setSavingBuilder] = useState(false);
  const [copyingYesterday, setCopyingYesterday] = useState(false);

  const rowInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const pendingFocusKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pendingFocusKeyRef.current) return;
    const el = rowInputRefs.current[pendingFocusKeyRef.current];
    if (el) {
      el.focus();
      pendingFocusKeyRef.current = null;
    }
  }, [builderRows]);

  // Lightbox + review state
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxInitialIndex, setLightboxInitialIndex] = useState(0);
  const [activeReviewItem, setActiveReviewItem] = useState<{
    checklist: DailyChecklistRecord;
    item: ChecklistItemRecord;
  } | null>(null);
  const [reviewChecked, setReviewChecked] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  // Available subjects for selected builder student
  const builderStudent = useMemo(
    () => students.find((s) => s.id === builderStudentId) ?? null,
    [builderStudentId, students],
  );

  const builderSubjects = useMemo(
    () => builderStudent?.assignedSubjects ?? [],
    [builderStudent],
  );

  useEffect(() => {
    if (builderSubjects.length === 0) {
      setBuilderSubjectId("");
      return;
    }
    const stillValid = builderSubjects.some((s) => s.id === builderSubjectId);
    if (!stillValid) {
      setBuilderSubjectId(builderSubjects[0]?.id ?? "");
    }
  }, [builderSubjectId, builderSubjects]);

  // Hydrate builder from existing checklist when (student, subject, date) matches
  const existingForBuilder = useMemo(
    () =>
      checklists.find(
        (c) =>
          c.studentId === builderStudentId &&
          c.subjectId === builderSubjectId &&
          c.date === selectedDate,
      ) ?? null,
    [builderStudentId, builderSubjectId, checklists, selectedDate],
  );

  useEffect(() => {
    if (!builderOpen) return;
    if (existingForBuilder) {
      setBuilderNotes(existingForBuilder.notes ?? "");
      setBuilderRows(
        existingForBuilder.items.length > 0
          ? existingForBuilder.items.map((item) => ({
              localKey: makeLocalKey(),
              id: item.id,
              title: item.title,
              description: item.description ?? "",
              showDescription: Boolean(item.description),
            }))
          : [createEmptyRow()],
      );
    } else {
      setBuilderNotes("");
      setBuilderRows([createEmptyRow()]);
    }
  }, [builderOpen, existingForBuilder]);

  const visibleChecklists = useMemo(() => {
    return checklists.filter((c) => {
      if (studentFilter && c.studentId !== studentFilter) return false;
      if (subjectFilter && c.subjectId !== subjectFilter) return false;
      return true;
    });
  }, [checklists, studentFilter, subjectFilter]);

  const summary = useMemo(() => {
    let totalItems = 0;
    let doneItems = 0;
    let totalProofs = 0;
    for (const checklist of visibleChecklists) {
      totalItems += checklist.items.length;
      for (const item of checklist.items) {
        if (item.isCompleted) doneItems += 1;
        totalProofs += item.proofImages.length;
      }
    }
    return { totalItems, doneItems, totalProofs };
  }, [visibleChecklists]);

  function navigateWithParams(next: {
    date?: string;
    student?: string;
    subject?: string;
  }) {
    const params = new URLSearchParams(searchParams.toString());
    const nextDate = next.date ?? selectedDate;
    params.set("date", nextDate);

    if (!lockedStudentId) {
      const nextStudent =
        next.student !== undefined ? next.student : studentFilter;
      if (nextStudent) {
        params.set("student", nextStudent);
      } else {
        params.delete("student");
      }

      const nextSubject =
        next.subject !== undefined ? next.subject : subjectFilter;
      if (nextSubject) {
        params.set("subject", nextSubject);
      } else {
        params.delete("subject");
      }
    }

    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function handleDateChange(newDate: string) {
    if (!newDate) return;
    setSelectedDate(newDate);
    navigateWithParams({ date: newDate });
  }

  function handleOpenBuilderForChecklist(checklist: DailyChecklistRecord) {
    setBuilderStudentId(checklist.studentId);
    setBuilderSubjectId(checklist.subjectId);
    setBuilderOpen(true);
  }

  function handleRowKeyDown(
    e: KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
  ) {
    if (e.key !== "Enter" || e.shiftKey) return;
    e.preventDefault();
    const newRow = createEmptyRow();
    pendingFocusKeyRef.current = newRow.localKey;
    setBuilderRows((prev) => {
      const next = [...prev];
      next.splice(rowIndex + 1, 0, newRow);
      return next;
    });
  }

  function handleAddRow() {
    const newRow = createEmptyRow();
    pendingFocusKeyRef.current = newRow.localKey;
    setBuilderRows((prev) => [...prev, newRow]);
  }

  function handleRemoveRow(localKey: string) {
    setBuilderRows((prev) => {
      const filtered = prev.filter((r) => r.localKey !== localKey);
      return filtered.length > 0 ? filtered : [createEmptyRow()];
    });
  }

  async function handleSaveBuilder(copyYesterday = false) {
    if (!builderStudentId || !builderSubjectId) {
      toast.error("Select a student and an assigned subject first.");
      return;
    }

    const cleanedItems = builderRows
      .map((row) => ({
        ...(row.id ? { id: row.id } : {}),
        title: row.title.trim(),
        description: row.description.trim() || null,
      }))
      .filter((row) => row.title.length > 0);

    if (!copyYesterday && cleanedItems.length === 0) {
      toast.error("Add at least one task before saving.");
      return;
    }

    if (copyYesterday) {
      setCopyingYesterday(true);
    } else {
      setSavingBuilder(true);
    }

    try {
      const result = await upsertDailyChecklist({
        studentId: builderStudentId,
        subjectId: builderSubjectId,
        date: selectedDate,
        notes: builderNotes.trim() || null,
        items: cleanedItems,
        copyUnfinishedFromDate: copyYesterday
          ? shiftDateString(selectedDate, -1)
          : null,
      });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      const saved = result.data;
      setChecklists((prev) => {
        const idx = prev.findIndex((c) => c.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [...prev, saved];
      });

      setBuilderNotes(saved.notes ?? "");
      setBuilderRows(
        saved.items.length > 0
          ? saved.items.map((item) => ({
              localKey: makeLocalKey(),
              id: item.id,
              title: item.title,
              description: item.description ?? "",
              showDescription: Boolean(item.description),
            }))
          : [createEmptyRow()],
      );

      toast.success(
        copyYesterday
          ? "Copied yesterday's unfinished items"
          : "Checklist saved",
      );
      router.refresh();
    } catch {
      toast.error("Failed to save checklist. Please try again.");
    } finally {
      setSavingBuilder(false);
      setCopyingYesterday(false);
    }
  }

  function openReviewLightbox(
    checklist: DailyChecklistRecord,
    item: ChecklistItemRecord,
    initialIndex = 0,
  ) {
    setActiveReviewItem({ checklist, item });
    setReviewChecked(item.teacherReviewed);
    setReviewFeedback(item.teacherFeedback ?? "");
    setLightboxInitialIndex(initialIndex);
    setLightboxOpen(true);
  }

  async function handleSaveReview() {
    if (!activeReviewItem) return;
    setSavingReview(true);
    try {
      const result = await reviewChecklistItem({
        itemId: activeReviewItem.item.id,
        teacherReviewed: reviewChecked,
        teacherFeedback: reviewFeedback.trim() || null,
      });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      setChecklists((prev) =>
        prev.map((c) => {
          if (c.id !== result.data.checklistId) return c;
          return {
            ...c,
            items: c.items.map((it) =>
              it.id === result.data.id
                ? {
                    ...it,
                    teacherReviewed: result.data.teacherReviewed,
                    teacherFeedback: result.data.teacherFeedback,
                  }
                : it,
            ),
          };
        }),
      );

      toast.success(
        result.data.teacherReviewed ? "Marked as verified" : "Review updated",
      );
      setLightboxOpen(false);
      router.refresh();
    } catch {
      toast.error("Failed to save review. Please try again.");
    } finally {
      setSavingReview(false);
    }
  }

  const lightboxImages: ProofLightboxImage[] = useMemo(() => {
    if (!activeReviewItem) return [];
    return activeReviewItem.item.proofImages.map((img) => ({
      id: img.id,
      url: img.url,
      sizeBytes: img.sizeBytes,
      uploadedAt: img.uploadedAt,
      caption: activeReviewItem.item.title,
    }));
  }, [activeReviewItem]);

  const localToday = getLocalDateString();
  const yesterdayStr = shiftDateString(localToday, -1);
  const tomorrowStr = shiftDateString(localToday, 1);

  return (
    <div className="space-y-5">
      {/* Top Controls Bar */}
      <Card className="border border-border bg-card shadow-xs ring-0">
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Date Picker + Quick Switcher */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex items-center">
                <Calendar
                  className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  aria-label="Checklist date"
                  className="min-h-11 w-full rounded-lg border border-border bg-background pr-3 pl-9 font-mono text-base text-foreground tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-44 sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5 sm:flex">
                {[
                  { label: "Yesterday", value: yesterdayStr },
                  { label: "Today", value: localToday },
                  { label: "Tomorrow", value: tomorrowStr },
                ].map((preset) => {
                  const active = selectedDate === preset.value;
                  return (
                    <Button
                      key={preset.label}
                      type="button"
                      variant={active ? "default" : "outline"}
                      onClick={() => handleDateChange(preset.value)}
                      className={cn(
                        "min-h-11 touch-manipulation px-3 text-xs sm:text-sm",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "border-border bg-card text-foreground hover:bg-muted",
                      )}
                    >
                      {preset.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Summary Pills + Builder Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              <Badge
                variant="secondary"
                className="min-h-9 rounded-md border border-border bg-muted px-3 font-mono text-xs font-medium text-foreground tabular-nums"
              >
                {summary.doneItems}/{summary.totalItems} Done &bull;{" "}
                {summary.totalProofs} Proofs
              </Badge>

              <Button
                type="button"
                variant={builderOpen ? "outline" : "default"}
                onClick={() => setBuilderOpen((prev) => !prev)}
                className={cn(
                  "min-h-11 touch-manipulation gap-2 px-4",
                  builderOpen
                    ? "border-border bg-card text-foreground hover:bg-muted"
                    : "bg-primary text-primary-foreground hover:bg-primary/90",
                )}
              >
                <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{builderOpen ? "Close Builder" : "Build Checklist"}</span>
              </Button>
            </div>
          </div>

          {/* Filters (Only on /teacher/checklists) */}
          {!lockedStudentId && (
            <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label
                  htmlFor="teacher-checklist-student-filter"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Filter by student
                </Label>
                <select
                  id="teacher-checklist-student-filter"
                  value={studentFilter}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStudentFilter(val);
                    navigateWithParams({ student: val });
                  }}
                  className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
                >
                  <option value="">All active students</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="teacher-checklist-subject-filter"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Filter by subject
                </Label>
                <select
                  id="teacher-checklist-subject-filter"
                  value={subjectFilter}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSubjectFilter(val);
                    navigateWithParams({ subject: val });
                  }}
                  className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
                >
                  <option value="">All subjects</option>
                  {subjects.map((subj) => (
                    <option key={subj.id} value={subj.id}>
                      {subj.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Fast Enter-to-Add Checklist Builder */}
      {builderOpen && (
        <Card className="border border-primary/25 bg-card shadow-xs ring-0">
          <CardHeader className="pb-3">
            <CardTitle className="font-heading text-lg font-semibold text-foreground">
              Checklist Builder &mdash; {formatDisplayDate(selectedDate)}
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Press <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs">Enter</kbd> on any task to add the next row fast.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {students.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                No approved students yet.{" "}
                <Link
                  href="/teacher/students"
                  className="font-medium text-accent-brand underline underline-offset-2"
                >
                  Add or approve a student
                </Link>{" "}
                before creating checklists.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {!lockedStudentId && (
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="builder-student"
                        className="text-sm font-medium text-foreground"
                      >
                        Student
                      </Label>
                      <select
                        id="builder-student"
                        value={builderStudentId}
                        onChange={(e) => setBuilderStudentId(e.target.value)}
                        className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
                      >
                        {students.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="builder-subject"
                      className="text-sm font-medium text-foreground"
                    >
                      Assigned Subject
                    </Label>
                    {builderSubjects.length === 0 ? (
                      <div className="flex min-h-11 items-center justify-between rounded-lg border border-dashed border-border bg-muted/40 px-3 text-xs text-muted-foreground">
                        <span>No subjects assigned to this student.</span>
                        {builderStudent && (
                          <Link
                            href={`/teacher/students/${builderStudent.id}`}
                            className="font-medium text-accent-brand underline"
                          >
                            Assign
                          </Link>
                        )}
                      </div>
                    ) : (
                      <select
                        id="builder-subject"
                        value={builderSubjectId}
                        onChange={(e) => setBuilderSubjectId(e.target.value)}
                        className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
                      >
                        {builderSubjects.map((subj) => (
                          <option key={subj.id} value={subj.id}>
                            {subj.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                {builderSubjects.length > 0 && (
                  <>
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="builder-notes"
                        className="text-sm font-medium text-foreground"
                      >
                        Daily Note (optional)
                      </Label>
                      <Input
                        id="builder-notes"
                        value={builderNotes}
                        onChange={(e) => setBuilderNotes(e.target.value)}
                        placeholder="e.g., Focus on Chapter 3 word problems"
                        maxLength={1000}
                        className="min-h-11 text-base sm:text-sm"
                      />
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm font-medium text-foreground">
                          Tasks ({builderRows.length})
                        </Label>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={savingBuilder || copyingYesterday}
                          onClick={() => void handleSaveBuilder(true)}
                          className="min-h-11 touch-manipulation gap-1.5 border-border bg-card px-3 text-xs text-foreground hover:bg-muted sm:min-h-9"
                        >
                          {copyingYesterday ? (
                            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Copy className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          )}
                          <span>Copy yesterday&apos;s unfinished</span>
                        </Button>
                      </div>

                      <div className="space-y-2">
                        {builderRows.map((row, index) => (
                          <div
                            key={row.localKey}
                            className="space-y-2 rounded-lg border border-border bg-muted/30 p-2.5"
                          >
                            <div className="flex items-center gap-2">
                              <span className="w-6 shrink-0 text-center font-mono text-xs text-muted-foreground tabular-nums">
                                {index + 1}.
                              </span>
                              <Input
                                ref={(el) => {
                                  rowInputRefs.current[row.localKey] = el;
                                }}
                                value={row.title}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setBuilderRows((prev) =>
                                    prev.map((r) =>
                                      r.localKey === row.localKey
                                        ? { ...r, title: val }
                                        : r,
                                    ),
                                  );
                                }}
                                onKeyDown={(e) => handleRowKeyDown(e, index)}
                                placeholder="e.g., Chapter 2: 1 MCQ Set, 3 CQs"
                                maxLength={200}
                                aria-label={`Task ${index + 1} title`}
                                className="min-h-11 flex-1 bg-card text-base sm:text-sm"
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => handleRemoveRow(row.localKey)}
                                aria-label={`Remove task ${index + 1}`}
                                className="min-h-11 min-w-11 shrink-0 touch-manipulation text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                              </Button>
                            </div>

                            {row.showDescription ? (
                              <div className="pl-8">
                                <Input
                                  value={row.description}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setBuilderRows((prev) =>
                                      prev.map((r) =>
                                        r.localKey === row.localKey
                                          ? { ...r, description: val }
                                          : r,
                                      ),
                                    );
                                  }}
                                  placeholder="Optional instructions for student…"
                                  maxLength={1000}
                                  aria-label={`Task ${index + 1} instructions`}
                                  className="min-h-11 bg-card text-base sm:text-sm"
                                />
                              </div>
                            ) : (
                              <div className="pl-8">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBuilderRows((prev) =>
                                      prev.map((r) =>
                                        r.localKey === row.localKey
                                          ? { ...r, showDescription: true }
                                          : r,
                                      ),
                                    )
                                  }
                                  className="text-xs font-medium text-accent-brand hover:underline"
                                >
                                  + Add instructions
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleAddRow}
                          className="min-h-11 touch-manipulation gap-2 border-border bg-card text-foreground hover:bg-muted"
                        >
                          <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
                          <span>Add Task Row</span>
                        </Button>

                        <Button
                          type="button"
                          disabled={savingBuilder || copyingYesterday}
                          onClick={() => void handleSaveBuilder(false)}
                          className="min-h-11 touch-manipulation gap-2 bg-primary px-5 text-primary-foreground hover:bg-primary/90"
                        >
                          {savingBuilder ? (
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <Save className="size-4" strokeWidth={1.75} aria-hidden="true" />
                          )}
                          <span>
                            {savingBuilder ? "Saving…" : "Save Checklist"}
                          </span>
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Checklist Cards */}
      {visibleChecklists.length === 0 ? (
        <Card className="border border-dashed border-border bg-card shadow-xs ring-0">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <p className="font-heading text-base font-semibold text-foreground">
              No checklists for {formatDisplayDate(selectedDate)}
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              Build a subject checklist for this date or copy unfinished tasks
              from yesterday.
            </p>
            {!builderOpen && (
              <Button
                type="button"
                onClick={() => setBuilderOpen(true)}
                className="min-h-11 touch-manipulation gap-2 bg-primary px-5 text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Build Checklist</span>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {visibleChecklists.map((checklist) => {
            const doneCount = checklist.items.filter(
              (i) => i.isCompleted,
            ).length;
            const proofCount = checklist.items.reduce(
              (acc, i) => acc + i.proofImages.length,
              0,
            );

            return (
              <Card
                key={checklist.id}
                className="border border-border bg-card shadow-xs ring-0"
              >
                <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SubjectPill
                        name={checklist.subject.name}
                        colorHex={checklist.subject.colorHex}
                      />
                      {!lockedStudentId && (
                        <Link
                          href={`/teacher/students/${checklist.student.id}`}
                          className="truncate font-heading text-base font-semibold text-foreground hover:text-accent-brand hover:underline"
                        >
                          {checklist.student.name}
                        </Link>
                      )}
                    </div>
                    {checklist.notes && (
                      <p className="text-sm text-muted-foreground">
                        {checklist.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="secondary"
                      className="rounded-md border border-border bg-muted px-2.5 py-1 font-mono text-xs text-foreground tabular-nums"
                    >
                      {doneCount}/{checklist.items.length} Done &bull;{" "}
                      {proofCount} Proofs
                    </Badge>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenBuilderForChecklist(checklist)}
                      className="min-h-11 touch-manipulation gap-1.5 border-border bg-card px-3 text-foreground hover:bg-muted sm:min-h-9"
                    >
                      <Edit3 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Edit</span>
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="divide-y divide-border p-0">
                  {checklist.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span className="mt-0.5 shrink-0">
                          {item.isCompleted ? (
                            <CheckCircle2
                              className="size-5 text-success"
                              strokeWidth={1.75}
                              aria-label="Completed"
                            />
                          ) : (
                            <Circle
                              className="size-5 text-muted-foreground"
                              strokeWidth={1.75}
                              aria-label="Pending"
                            />
                          )}
                        </span>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p
                              className={cn(
                                "text-sm font-medium text-foreground",
                                item.isCompleted &&
                                  "line-through text-muted-foreground",
                              )}
                            >
                              {item.title}
                            </p>
                            {item.teacherReviewed && (
                              <Badge className="gap-1 border border-success/30 bg-success/10 text-success">
                                <ShieldCheck
                                  className="size-3"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <span>Verified</span>
                              </Badge>
                            )}
                          </div>

                          {item.description && (
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              {item.description}
                            </p>
                          )}

                          {item.teacherFeedback && (
                            <p className="rounded-md border border-border bg-muted/40 px-2.5 py-1.5 text-xs text-foreground">
                              <span className="font-medium text-muted-foreground">
                                Feedback:{" "}
                              </span>
                              {item.teacherFeedback}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Proof Thumbnails + Review Action */}
                      <div className="flex shrink-0 flex-wrap items-center gap-2 pl-8 sm:pl-0">
                        {item.proofImages.slice(0, 3).map((img, idx) => (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() =>
                              openReviewLightbox(checklist, item, idx)
                            }
                            aria-label={`Inspect proof photo ${idx + 1} for ${item.title}`}
                            className="size-11 overflow-hidden rounded-md border border-border bg-muted transition-colors hover:border-accent-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={img.url}
                              alt=""
                              width={44}
                              height={44}
                              loading="lazy"
                              className="size-full object-cover"
                            />
                          </button>
                        ))}
                        {item.proofImages.length > 3 && (
                          <span className="font-mono text-xs text-muted-foreground tabular-nums">
                            +{item.proofImages.length - 3}
                          </span>
                        )}

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openReviewLightbox(checklist, item, 0)}
                          className={cn(
                            "min-h-11 touch-manipulation gap-1.5 px-3 sm:min-h-9",
                            item.proofImages.length > 0
                              ? "border-primary/30 bg-card text-primary hover:bg-muted"
                              : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                          )}
                        >
                          <ImageIcon
                            className="size-3.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>
                            {item.proofImages.length > 0
                              ? `Review (${item.proofImages.length})`
                              : "Verify"}
                          </span>
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Zoomable Proof Review Lightbox */}
      <ProofLightbox
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        images={lightboxImages}
        initialIndex={lightboxInitialIndex}
        title={activeReviewItem?.item.title || "Proof Review"}
        subtitle={
          activeReviewItem
            ? `${activeReviewItem.checklist.student.name} • ${activeReviewItem.checklist.subject.name}`
            : undefined
        }
      >
        <ProofLightbox.Header />
        <ProofLightbox.Viewer />
        <ProofLightbox.ReviewPanel
          reviewed={reviewChecked}
          feedback={reviewFeedback}
          saving={savingReview}
          onReviewedChange={setReviewChecked}
          onFeedbackChange={setReviewFeedback}
          onSave={() => void handleSaveReview()}
        />
      </ProofLightbox>
    </div>
  );
}
