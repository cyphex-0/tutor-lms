"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface ProofLightboxImage {
  id: string;
  url: string;
  sizeBytes?: number;
  uploadedAt?: Date | string;
  caption?: string;
}

interface ProofLightboxContextValue {
  images: ProofLightboxImage[];
  currentIndex: number;
  currentImage: ProofLightboxImage | null;
  zoomed: boolean;
  title?: string;
  subtitle?: string;
  setZoomed: (zoomed: boolean) => void;
  toggleZoom: () => void;
  goPrev: () => void;
  goNext: () => void;
  selectIndex: (index: number) => void;
  close: () => void;
}

const ProofLightboxContext = createContext<ProofLightboxContextValue | null>(
  null,
);

function useProofLightbox() {
  const ctx = use(ProofLightboxContext);
  if (!ctx) {
    throw new Error(
      "ProofLightbox compound components must be used within <ProofLightbox>.",
    );
  }
  return ctx;
}

function formatBytes(bytes?: number): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export interface ProofLightboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  images: ProofLightboxImage[];
  initialIndex?: number;
  title?: string;
  subtitle?: string;
  children?: ReactNode;
}

function ProofLightboxRoot({
  open,
  onOpenChange,
  images,
  initialIndex = 0,
  title,
  subtitle,
  children,
}: ProofLightboxProps) {
  const safeInitial =
    images.length > 0
      ? Math.min(Math.max(0, initialIndex), images.length - 1)
      : 0;

  const [currentIndex, setCurrentIndex] = useState(safeInitial);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (open) {
      setCurrentIndex(safeInitial);
      setZoomed(false);
    }
  }, [open, safeInitial]);

  const goPrev = useCallback(() => {
    if (images.length <= 1) return;
    setZoomed(false);
    setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
  }, [images.length]);

  const goNext = useCallback(() => {
    if (images.length <= 1) return;
    setZoomed(false);
    setCurrentIndex((prev) => (prev + 1) % images.length);
  }, [images.length]);

  const selectIndex = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= images.length) return;
      setZoomed(false);
      setCurrentIndex(idx);
    },
    [images.length],
  );

  const toggleZoom = useCallback(() => {
    setZoomed((prev) => !prev);
  }, []);

  const close = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goNext, goPrev, open]);

  const currentImage = images[currentIndex] ?? null;

  const value = useMemo<ProofLightboxContextValue>(
    () => ({
      images,
      currentIndex,
      currentImage,
      zoomed,
      title,
      subtitle,
      setZoomed,
      toggleZoom,
      goPrev,
      goNext,
      selectIndex,
      close,
    }),
    [
      close,
      currentImage,
      currentIndex,
      goNext,
      goPrev,
      images,
      selectIndex,
      subtitle,
      title,
      toggleZoom,
      zoomed,
    ],
  );

  return (
    <ProofLightboxContext.Provider value={value}>
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-foreground/80 backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
          <DialogPrimitive.Popup
            className="fixed inset-2 z-50 mx-auto flex max-w-4xl flex-col overflow-hidden overscroll-contain rounded-xl border border-border bg-card text-foreground shadow-xl outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inset-6"
            aria-label={title || "Proof image viewer"}
          >
            {children ?? (
              <>
                <ProofLightboxHeader />
                <ProofLightboxViewer />
              </>
            )}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </ProofLightboxContext.Provider>
  );
}

function ProofLightboxHeader({ className }: { className?: string }) {
  const { images, currentIndex, currentImage, zoomed, toggleZoom, title, subtitle, close } =
    useProofLightbox();
  const sizeLabel = formatBytes(currentImage?.sizeBytes);

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <DialogPrimitive.Title className="truncate font-heading text-base font-semibold text-foreground">
          {title || "Proof Photo"}
        </DialogPrimitive.Title>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          {subtitle && <span className="truncate">{subtitle}</span>}
          {images.length > 0 && (
            <span className="font-mono tabular-nums">
              {currentIndex + 1} / {images.length}
            </span>
          )}
          {sizeLabel && (
            <span className="font-mono tabular-nums">&bull; {sizeLabel}</span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {currentImage && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleZoom}
            aria-label={zoomed ? "Zoom out" : "Zoom in"}
            aria-pressed={zoomed}
            className="min-h-11 min-w-11 touch-manipulation gap-1.5 border-border px-3"
          >
            {zoomed ? (
              <ZoomOut className="size-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <ZoomIn className="size-4" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{zoomed ? "1x" : "2x"}</span>
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={close}
          aria-label="Close viewer"
          className="min-h-11 min-w-11 touch-manipulation text-muted-foreground hover:text-foreground"
        >
          <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

function ProofLightboxViewer({ className }: { className?: string }) {
  const {
    images,
    currentIndex,
    currentImage,
    zoomed,
    toggleZoom,
    goPrev,
    goNext,
    selectIndex,
  } = useProofLightbox();

  return (
    <div className={cn("relative flex min-h-0 flex-1 flex-col bg-muted/40", className)}>
      {currentImage ? (
        <>
          <div
            className={cn(
              "relative flex min-h-0 flex-1 items-center justify-center p-3 sm:p-5",
              zoomed ? "overflow-auto" : "overflow-hidden",
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={currentImage.url}
              alt={currentImage.caption || `Proof photo ${currentIndex + 1}`}
              onClick={toggleZoom}
              className={cn(
                "rounded-lg border border-border bg-card transition-transform duration-150 select-none",
                zoomed
                  ? "max-h-none max-w-none scale-150 cursor-zoom-out sm:scale-[1.75]"
                  : "max-h-full max-w-full cursor-zoom-in object-contain",
              )}
            />

            {images.length > 1 && (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={goPrev}
                  aria-label="Previous photo"
                  className="absolute top-1/2 left-2 min-h-11 min-w-11 -translate-y-1/2 touch-manipulation rounded-full border border-border bg-card/90 shadow-sm hover:bg-card"
                >
                  <ChevronLeft className="size-5" strokeWidth={1.75} aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={goNext}
                  aria-label="Next photo"
                  className="absolute top-1/2 right-2 min-h-11 min-w-11 -translate-y-1/2 touch-manipulation rounded-full border border-border bg-card/90 shadow-sm hover:bg-card"
                >
                  <ChevronRight className="size-5" strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex items-center justify-center gap-2 overflow-x-auto border-t border-border bg-card/80 px-4 py-2">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => selectIndex(idx)}
                  aria-label={`View photo ${idx + 1}`}
                  className={cn(
                    "size-11 shrink-0 overflow-hidden rounded-md border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    idx === currentIndex
                      ? "border-accent-brand"
                      : "border-transparent opacity-70 hover:opacity-100",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt=""
                    className="size-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">
          No proof photos attached for this task yet.
        </div>
      )}
    </div>
  );
}

export interface ProofLightboxReviewPanelProps {
  reviewed: boolean;
  feedback: string;
  saving?: boolean;
  onReviewedChange: (reviewed: boolean) => void;
  onFeedbackChange: (feedback: string) => void;
  onSave: () => void;
  className?: string;
}

function ProofLightboxReviewPanel({
  reviewed,
  feedback,
  saving = false,
  onReviewedChange,
  onFeedbackChange,
  onSave,
  className,
}: ProofLightboxReviewPanelProps) {
  return (
    <div
      className={cn(
        "border-t border-border bg-card p-3 sm:p-4",
        className,
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button
          type="button"
          variant={reviewed ? "default" : "outline"}
          aria-pressed={reviewed}
          disabled={saving}
          onClick={() => onReviewedChange(!reviewed)}
          className={cn(
            "min-h-11 shrink-0 touch-manipulation gap-2 px-4",
            reviewed
              ? "bg-success text-white hover:bg-success/90"
              : "border-border bg-card text-foreground hover:bg-muted",
          )}
        >
          <CheckCircle2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>{reviewed ? "Verified" : "Mark Verified"}</span>
        </Button>

        <Input
          type="text"
          value={feedback}
          onChange={(e) => onFeedbackChange(e.target.value)}
          placeholder="Optional short feedback for student…"
          maxLength={500}
          disabled={saving}
          aria-label="Teacher feedback"
          className="min-h-11 flex-1 text-base sm:text-sm"
        />

        <Button
          type="button"
          disabled={saving}
          onClick={onSave}
          className="min-h-11 shrink-0 touch-manipulation gap-2 bg-primary px-5 text-primary-foreground hover:bg-primary/90"
        >
          {saving && (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          )}
          <span>{saving ? "Saving…" : "Save Review"}</span>
        </Button>
      </div>
    </div>
  );
}

export const ProofLightbox = Object.assign(ProofLightboxRoot, {
  Root: ProofLightboxRoot,
  Header: ProofLightboxHeader,
  Viewer: ProofLightboxViewer,
  ReviewPanel: ProofLightboxReviewPanel,
});
