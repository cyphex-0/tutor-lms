"use client";

import {
  startTransition,
  useEffect,
  useMemo,
  useOptimistic,
  useState,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Camera,
  Check,
  ChevronRight,
  MessageSquareText,
  ShieldCheck,
  X,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  formatDisplayDate,
  getLocalDateString,
  shiftDateString,
} from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { toggleChecklistItem } from "@/server/actions/checklists";
import {
  confirmProofUpload,
  createProofUploadUrl,
  deleteProofImage,
} from "@/server/actions/uploads";
import type {
  ChecklistItemRecord,
  DailyChecklistRecord,
} from "@/server/dal/checklists";

interface StudentChecklistsClientProps {
  initialDate: string;
  hasExplicitDateParam: boolean;
  initialChecklists: DailyChecklistRecord[];
  activeTeacherId?: string;
}

export function StudentChecklistsClient({
  initialDate,
  hasExplicitDateParam,
  initialChecklists,
  activeTeacherId,
}: StudentChecklistsClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [checklists, setChecklists] =
    useState<DailyChecklistRecord[]>(initialChecklists);
  const [selectedDate, setSelectedDate] = useState(initialDate);

  // Sync with server navigation updates
  useEffect(() => {
    setSelectedDate(initialDate);
  }, [initialDate]);

  useEffect(() => {
    setChecklists(initialChecklists);
  }, [initialChecklists]);

  // Align initial default date with student's local calendar date if no ?date= was provided
  useEffect(() => {
    if (hasExplicitDateParam) return;
    const localToday = getLocalDateString();
    if (localToday !== initialDate) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("date", localToday);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }
  }, [hasExplicitDateParam, initialDate, pathname, router, searchParams]);

  // Optimistic checkbox state
  const [optimisticChecklists, applyOptimisticToggle] = useOptimistic(
    checklists,
    (
      state: DailyChecklistRecord[],
      update: { itemId: string; isCompleted: boolean },
    ) =>
      state.map((checklist) => ({
        ...checklist,
        items: checklist.items.map((item) =>
          item.id === update.itemId
            ? {
                ...item,
                isCompleted: update.isCompleted,
                completedAt: update.isCompleted ? new Date() : null,
              }
            : item,
        ),
      })),
  );

  // Bottom sheet (Drawer) state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // Lightbox state for inspecting uploaded proof photos
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const activeTask = useMemo<{
    checklist: DailyChecklistRecord;
    item: ChecklistItemRecord;
  } | null>(() => {
    if (!selectedItemId) return null;
    for (const checklist of optimisticChecklists) {
      const item = checklist.items.find((i) => i.id === selectedItemId);
      if (item) {
        return { checklist, item };
      }
    }
    return null;
  }, [optimisticChecklists, selectedItemId]);

  const totals = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const checklist of optimisticChecklists) {
      total += checklist.items.length;
      for (const item of checklist.items) {
        if (item.isCompleted) done += 1;
      }
    }
    return { total, done };
  }, [optimisticChecklists]);

  function handleSelectDate(dateStr: string) {
    setSelectedDate(dateStr);
    const params = new URLSearchParams(searchParams.toString());
    params.set("date", dateStr);
    if (activeTeacherId) {
      params.set("teacher", activeTeacherId);
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function handleToggleItem(itemId: string, nextCompleted: boolean) {
    startTransition(async () => {
      applyOptimisticToggle({ itemId, isCompleted: nextCompleted });

      const result = await toggleChecklistItem({
        itemId,
        isCompleted: nextCompleted,
      });

      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      setChecklists((prev) =>
        prev.map((checklist) =>
          checklist.id === result.data.checklistId
            ? {
                ...checklist,
                items: checklist.items.map((item) =>
                  item.id === result.data.id
                    ? {
                        ...item,
                        isCompleted: result.data.isCompleted,
                        completedAt: result.data.completedAt,
                      }
                    : item,
                ),
              }
            : checklist,
        ),
      );
      router.refresh();
    });
  }

  function handleOpenTaskDrawer(itemId: string) {
    setSelectedItemId(itemId);
    setDrawerOpen(true);
  }

  function handleProofUploaded(itemId: string, uploaded: UploadedImageItem) {
    setChecklists((prev) =>
      prev.map((checklist) => ({
        ...checklist,
        items: checklist.items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                proofImages: [
                  ...item.proofImages,
                  {
                    id: uploaded.id,
                    checklistItemId: itemId,
                    objectKey: "",
                    url: uploaded.url,
                    mimeType: uploaded.mimeType ?? "image/webp",
                    sizeBytes: uploaded.sizeBytes ?? 0,
                    uploadedAt: new Date(),
                  },
                ],
              }
            : item,
        ),
      })),
    );
    toast.success("Proof photo saved");
    router.refresh();
  }

  function handleProofDeleted(itemId: string, proofImageId: string) {
    setChecklists((prev) =>
      prev.map((checklist) => ({
        ...checklist,
        items: checklist.items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                proofImages: item.proofImages.filter(
                  (img) => img.id !== proofImageId,
                ),
              }
            : item,
        ),
      })),
    );
    toast.success("Proof photo removed");
    router.refresh();
  }

  const localToday = getLocalDateString();
  const yesterdayStr = shiftDateString(localToday, -1);
  const tomorrowStr = shiftDateString(localToday, 1);

  const drawerLightboxImages: ProofLightboxImage[] = useMemo(() => {
    if (!activeTask) return [];
    return activeTask.item.proofImages.map((img) => ({
      id: img.id,
      url: img.url,
      sizeBytes: img.sizeBytes,
      uploadedAt: img.uploadedAt,
      caption: activeTask.item.title,
    }));
  }, [activeTask]);

  return (
    <div className="space-y-4">
      {/* Sticky-friendly Date Switcher + Progress Pill */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center">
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
                onClick={() => handleSelectDate(preset.value)}
                className={cn(
                  "min-h-11 touch-manipulation px-3 text-xs sm:px-4 sm:text-sm",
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

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <span className="text-sm font-medium text-muted-foreground">
            {formatDisplayDate(selectedDate)}
          </span>
          <Badge
            variant="secondary"
            className={cn(
              "rounded-md border px-2.5 py-1 font-mono text-xs tabular-nums",
              totals.total > 0 && totals.done === totals.total
                ? "border-success/30 bg-success/10 text-success"
                : "border-border bg-muted text-foreground",
            )}
          >
            {totals.done}/{totals.total} Done
          </Badge>
        </div>
      </div>

      {/* Grouped Subject Checklists */}
      {optimisticChecklists.length === 0 ? (
        <Card className="border border-dashed border-border bg-card shadow-xs ring-0">
          <CardContent className="py-10 text-center">
            <p className="font-heading text-base font-semibold text-foreground">
              No study tasks for {formatDisplayDate(selectedDate)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Your teacher hasn&apos;t published a checklist for this day yet.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {optimisticChecklists.map((checklist) => {
            const subjectDone = checklist.items.filter(
              (i) => i.isCompleted,
            ).length;
            const allDone =
              checklist.items.length > 0 &&
              subjectDone === checklist.items.length;

            return (
              <Card
                key={checklist.id}
                className="overflow-hidden border border-border bg-card shadow-xs ring-0"
              >
                <CardHeader className="space-y-1.5 border-b border-border bg-card px-4 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <SubjectPill
                      name={checklist.subject.name}
                      colorHex={checklist.subject.colorHex}
                    />
                    <span
                      className={cn(
                        "font-mono text-xs font-medium tabular-nums",
                        allDone ? "text-success" : "text-muted-foreground",
                      )}
                    >
                      {subjectDone}/{checklist.items.length} Done
                    </span>
                  </div>
                  {checklist.notes && (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {checklist.notes}
                    </p>
                  )}
                </CardHeader>

                <CardContent className="divide-y divide-border p-0">
                  {checklist.items.map((item) => {
                    const proofCount = item.proofImages.length;

                    return (
                      <div
                        key={item.id}
                        className="flex items-stretch gap-1 transition-colors hover:bg-muted/30"
                      >
                        {/* Dedicated Optimistic Checkbox Tap Target */}
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={item.isCompleted}
                          aria-label={
                            item.isCompleted
                              ? `Mark "${item.title}" as not done`
                              : `Mark "${item.title}" as done`
                          }
                          onClick={() =>
                            handleToggleItem(item.id, !item.isCompleted)
                          }
                          className="flex min-h-14 w-14 shrink-0 touch-manipulation items-center justify-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                        >
                          <span
                            className={cn(
                              "flex size-6 items-center justify-center rounded-md border-2 transition-colors",
                              item.isCompleted
                                ? "border-success bg-success text-white"
                                : "border-border bg-card text-transparent",
                            )}
                          >
                            <Check
                              className="size-4"
                              strokeWidth={2.5}
                              aria-hidden="true"
                            />
                          </span>
                        </button>

                        {/* Task Body Tap Target -> Opens Bottom Sheet */}
                        <button
                          type="button"
                          onClick={() => handleOpenTaskDrawer(item.id)}
                          className="flex min-w-0 flex-1 touch-manipulation items-center justify-between gap-3 py-3 pr-3.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <p
                              className={cn(
                                "text-sm leading-snug font-medium text-foreground",
                                item.isCompleted &&
                                  "line-through text-muted-foreground",
                              )}
                            >
                              {item.title}
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {item.isCompleted && (
                                <Badge className="border border-success/30 bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
                                  Done
                                </Badge>
                              )}

                              {item.teacherReviewed && (
                                <Badge className="gap-1 border border-accent-brand/30 bg-accent/60 px-2 py-0.5 text-xs font-medium text-accent-brand">
                                  <ShieldCheck
                                    className="size-3"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                  <span>Verified</span>
                                </Badge>
                              )}

                              {proofCount > 0 ? (
                                <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground tabular-nums">
                                  <Camera
                                    className="size-3"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                  <span>{proofCount}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                  <Camera
                                    className="size-3"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                  <span>Add proof</span>
                                </span>
                              )}

                              {item.teacherFeedback && (
                                <span className="inline-flex items-center gap-1 text-xs text-accent-brand">
                                  <MessageSquareText
                                    className="size-3"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                  <span>Note</span>
                                </span>
                              )}
                            </div>
                          </div>

                          <ChevronRight
                            className="size-4 shrink-0 text-muted-foreground"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Thumb-Friendly Task Detail & Proof Upload Bottom Sheet */}
      <Drawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        swipeDirection="down"
        showSwipeHandle
      >
        <DrawerContent className="mx-auto max-w-xl bg-card text-foreground">
          {activeTask && (
            <>
              <DrawerHeader className="flex flex-row items-start justify-between gap-3 border-b border-border px-4 py-3 text-left">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <SubjectPill
                      name={activeTask.checklist.subject.name}
                      colorHex={activeTask.checklist.subject.colorHex}
                    />
                    {activeTask.item.isCompleted && (
                      <Badge className="border border-success/30 bg-success/10 text-success">
                        Done
                      </Badge>
                    )}
                  </div>
                  <DrawerTitle className="font-heading text-base font-semibold text-foreground sm:text-lg">
                    {activeTask.item.title}
                  </DrawerTitle>
                  <DrawerDescription className="text-xs text-muted-foreground">
                    {activeTask.checklist.teacher.name} &bull;{" "}
                    {formatDisplayDate(activeTask.checklist.date)}
                  </DrawerDescription>
                </div>

                <DrawerClose
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Close task details"
                      className="min-h-11 min-w-11 shrink-0 touch-manipulation text-muted-foreground"
                    />
                  }
                >
                  <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
                </DrawerClose>
              </DrawerHeader>

              <div className="space-y-5 overflow-y-auto px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                {/* Quick Done Toggle */}
                <Button
                  type="button"
                  variant={activeTask.item.isCompleted ? "outline" : "default"}
                  onClick={() =>
                    handleToggleItem(
                      activeTask.item.id,
                      !activeTask.item.isCompleted,
                    )
                  }
                  className={cn(
                    "min-h-11 w-full touch-manipulation gap-2",
                    activeTask.item.isCompleted
                      ? "border-success/40 bg-success/10 text-success hover:bg-success/15"
                      : "bg-primary text-primary-foreground hover:bg-primary/90",
                  )}
                >
                  <Check className="size-4" strokeWidth={2} aria-hidden="true" />
                  <span>
                    {activeTask.item.isCompleted
                      ? "Completed — Tap to Undo"
                      : "Mark Task Done"}
                  </span>
                </Button>

                {/* Teacher Instructions */}
                {activeTask.item.description && (
                  <div className="space-y-1 rounded-lg border border-border bg-muted/40 p-3">
                    <p className="text-xs font-medium text-muted-foreground">
                      Instructions
                    </p>
                    <p className="text-sm leading-relaxed text-foreground">
                      {activeTask.item.description}
                    </p>
                  </div>
                )}

                {/* Teacher Verification & Feedback */}
                {(activeTask.item.teacherReviewed ||
                  activeTask.item.teacherFeedback) && (
                  <div className="space-y-1.5 rounded-lg border border-accent-brand/30 bg-accent/40 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-accent-brand">
                      <ShieldCheck
                        className="size-4"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>
                        {activeTask.item.teacherReviewed
                          ? "Verified by Teacher"
                          : "Teacher Feedback"}
                      </span>
                    </div>
                    {activeTask.item.teacherFeedback && (
                      <p className="text-sm leading-relaxed text-foreground">
                        {activeTask.item.teacherFeedback}
                      </p>
                    )}
                  </div>
                )}

                {/* Proof Uploader */}
                <div className="space-y-2">
                  <p className="text-sm font-medium text-foreground">
                    Notebook Proof Photos
                  </p>
                  <ImageUploader
                    images={activeTask.item.proofImages.map((img) => ({
                      id: img.id,
                      url: img.url,
                      mimeType: img.mimeType,
                      sizeBytes: img.sizeBytes,
                    }))}
                    maxImages={5}
                    onRequestUploadUrl={({ mimeType, sizeBytes }) =>
                      createProofUploadUrl({
                        checklistItemId: activeTask.item.id,
                        mimeType,
                        sizeBytes,
                      })
                    }
                    onConfirmUpload={({ objectKey, mimeType, sizeBytes }) =>
                      confirmProofUpload({
                        checklistItemId: activeTask.item.id,
                        objectKey,
                        mimeType,
                        sizeBytes,
                      })
                    }
                    onDeleteImage={(proofImageId) =>
                      deleteProofImage({ proofImageId })
                    }
                    onUploaded={(img) =>
                      handleProofUploaded(activeTask.item.id, img)
                    }
                    onDeleted={(imgId) =>
                      handleProofDeleted(activeTask.item.id, imgId)
                    }
                    onImageClick={(_img, idx) => {
                      setLightboxIndex(idx);
                      setLightboxOpen(true);
                    }}
                  />
                </div>
              </div>
            </>
          )}
        </DrawerContent>
      </Drawer>

      {/* Fullscreen Proof Viewer for Student */}
      <ProofLightbox
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        images={drawerLightboxImages}
        initialIndex={lightboxIndex}
        title={activeTask?.item.title || "Proof Photo"}
        subtitle={activeTask?.checklist.subject.name}
      />
    </div>
  );
}
