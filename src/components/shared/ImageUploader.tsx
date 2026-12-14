"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import imageCompression from "browser-image-compression";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RotateCcw,
  Trash2,
  ZoomIn,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

export type UploadableMimeType = "image/webp" | "image/jpeg" | "image/png";

export interface UploadedImageItem {
  id: string;
  url: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface RequestUploadUrlPayload {
  mimeType: UploadableMimeType;
  sizeBytes: number;
}

export interface RequestUploadUrlResponse {
  uploadUrl: string;
  objectKey: string;
  publicUrl: string;
}

export interface ConfirmUploadPayload {
  objectKey: string;
  mimeType: UploadableMimeType;
  sizeBytes: number;
}

export type ImageUploadStage =
  | "idle"
  | "compressing"
  | "uploading"
  | "confirming"
  | "saved"
  | "error";

interface ImageUploaderState {
  stage: ImageUploadStage;
  progress: number;
  errorMessage: string | null;
  images: UploadedImageItem[];
  deletingId: string | null;
  canRetry: boolean;
}

interface ImageUploaderActions {
  selectFromCamera: () => void;
  selectFromGallery: () => void;
  retry: () => void;
  deleteImage: (imageId: string) => Promise<void>;
  inspectImage: (image: UploadedImageItem, index: number) => void;
}

interface ImageUploaderMeta {
  maxImages: number;
  disabled: boolean;
  isBusy: boolean;
  isAtLimit: boolean;
  canDelete: boolean;
}

interface ImageUploaderContextValue {
  state: ImageUploaderState;
  actions: ImageUploaderActions;
  meta: ImageUploaderMeta;
}

const ImageUploaderContext = createContext<ImageUploaderContextValue | null>(
  null,
);

function useImageUploader() {
  const ctx = use(ImageUploaderContext);
  if (!ctx) {
    throw new Error(
      "ImageUploader compound components must be used within <ImageUploader>.",
    );
  }
  return ctx;
}

export interface ImageUploaderProps {
  images: UploadedImageItem[];
  maxImages?: number;
  disabled?: boolean;
  onRequestUploadUrl: (
    payload: RequestUploadUrlPayload,
  ) => Promise<ActionResult<RequestUploadUrlResponse>>;
  onConfirmUpload: (
    payload: ConfirmUploadPayload,
  ) => Promise<ActionResult<UploadedImageItem>>;
  onDeleteImage?: (imageId: string) => Promise<ActionResult<unknown>>;
  onUploaded?: (image: UploadedImageItem) => void;
  onDeleted?: (imageId: string) => void;
  onImageClick?: (image: UploadedImageItem, index: number) => void;
  className?: string;
  children?: ReactNode;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function normalizeUploadMimeType(type: string): UploadableMimeType {
  if (type === "image/png" || type === "image/jpeg" || type === "image/webp") {
    return type;
  }
  return "image/webp";
}

function uploadFileWithProgress(
  uploadUrl: string,
  file: Blob,
  contentType: string,
  onProgress: (percent: number) => void,
  onXhrCreated: (xhr: XMLHttpRequest) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    onXhrCreated(xhr);
    xhr.open("PUT", uploadUrl, true);
    xhr.timeout = 60_000;
    xhr.setRequestHeader("Content-Type", contentType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(
          100,
          Math.max(0, Math.round((event.loaded / event.total) * 100)),
        );
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Storage upload failed (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          "Network error while uploading. Check your connection and retry.",
        ),
      );
    };

    xhr.ontimeout = () => {
      reject(new Error("Upload timed out on slow network. Tap Retry."));
    };

    xhr.onabort = () => {
      reject(new Error("Upload cancelled."));
    };

    xhr.send(file);
  });
}

function ImageUploaderRoot({
  images,
  maxImages = 5,
  disabled = false,
  onRequestUploadUrl,
  onConfirmUpload,
  onDeleteImage,
  onUploaded,
  onDeleted,
  onImageClick,
  className,
  children,
}: ImageUploaderProps) {
  const [stage, setStage] = useState<ImageUploadStage>("idle");
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const activeXhrRef = useRef<XMLHttpRequest | null>(null);
  const lastRawFileRef = useRef<File | null>(null);
  const lastCompressedRef = useRef<{
    blob: Blob;
    mimeType: UploadableMimeType;
    sizeBytes: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      activeXhrRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (stage !== "saved") return;
    const timer = window.setTimeout(() => {
      setStage((prev) => (prev === "saved" ? "idle" : prev));
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const isBusy =
    stage === "compressing" || stage === "uploading" || stage === "confirming";
  const isAtLimit = images.length >= maxImages;

  const uploadCompressedBlob = useCallback(
    async (
      blob: Blob,
      mimeType: UploadableMimeType,
      sizeBytes: number,
    ): Promise<void> => {
      setStage("uploading");
      setProgress(0);
      setErrorMessage(null);

      const urlRes = await onRequestUploadUrl({ mimeType, sizeBytes });
      if (!urlRes.ok) {
        setStage("error");
        setErrorMessage(urlRes.message);
        setCanRetry(true);
        return;
      }

      await uploadFileWithProgress(
        urlRes.data.uploadUrl,
        blob,
        mimeType,
        (pct) => setProgress(pct),
        (xhr) => {
          activeXhrRef.current = xhr;
        },
      );
      activeXhrRef.current = null;

      setStage("confirming");
      setProgress(100);

      const confirmRes = await onConfirmUpload({
        objectKey: urlRes.data.objectKey,
        mimeType,
        sizeBytes,
      });

      if (!confirmRes.ok) {
        setStage("error");
        setErrorMessage(confirmRes.message);
        setCanRetry(true);
        return;
      }

      lastRawFileRef.current = null;
      lastCompressedRef.current = null;
      setCanRetry(false);
      setStage("saved");
      onUploaded?.(confirmRes.data);
    },
    [onConfirmUpload, onRequestUploadUrl, onUploaded],
  );

  const processFile = useCallback(
    async (file: File) => {
      if (disabled || isBusy || isAtLimit) return;

      lastRawFileRef.current = file;
      lastCompressedRef.current = null;
      setCanRetry(true);
      setErrorMessage(null);
      setStage("compressing");
      setProgress(0);

      try {
        const compressed = await imageCompression(file, {
          maxSizeMB: 0.4,
          maxWidthOrHeight: 1600,
          useWebWorker: true,
          fileType: "image/webp",
          initialQuality: 0.78,
          onProgress: (pct) => setProgress(Math.round(pct)),
        });

        const mimeType = normalizeUploadMimeType(compressed.type);
        const sizeBytes = compressed.size;

        lastCompressedRef.current = {
          blob: compressed,
          mimeType,
          sizeBytes,
        };

        await uploadCompressedBlob(compressed, mimeType, sizeBytes);
      } catch (err) {
        activeXhrRef.current = null;
        setStage("error");
        setCanRetry(true);
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Could not process photo. Please try again.",
        );
      }
    },
    [disabled, isAtLimit, isBusy, uploadCompressedBlob],
  );

  const handleFileChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      void processFile(file);
    },
    [processFile],
  );

  const retry = useCallback(() => {
    if (disabled || isBusy || isAtLimit) return;

    const cached = lastCompressedRef.current;
    if (cached) {
      setErrorMessage(null);
      void uploadCompressedBlob(
        cached.blob,
        cached.mimeType,
        cached.sizeBytes,
      ).catch((err) => {
        activeXhrRef.current = null;
        setStage("error");
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Upload failed. Please try again.",
        );
      });
      return;
    }

    if (lastRawFileRef.current) {
      void processFile(lastRawFileRef.current);
    }
  }, [disabled, isAtLimit, isBusy, processFile, uploadCompressedBlob]);

  const deleteImage = useCallback(
    async (imageId: string) => {
      if (!onDeleteImage || disabled || deletingId) return;
      setDeletingId(imageId);
      setErrorMessage(null);
      try {
        const res = await onDeleteImage(imageId);
        if (!res.ok) {
          setStage("error");
          setErrorMessage(res.message);
          setCanRetry(false);
          return;
        }
        onDeleted?.(imageId);
      } catch {
        setStage("error");
        setErrorMessage("Failed to remove photo. Please try again.");
        setCanRetry(false);
      } finally {
        setDeletingId(null);
      }
    },
    [deletingId, disabled, onDeleteImage, onDeleted],
  );

  const selectFromCamera = useCallback(() => {
    if (disabled || isBusy || isAtLimit) return;
    cameraInputRef.current?.click();
  }, [disabled, isAtLimit, isBusy]);

  const selectFromGallery = useCallback(() => {
    if (disabled || isBusy || isAtLimit) return;
    galleryInputRef.current?.click();
  }, [disabled, isAtLimit, isBusy]);

  const inspectImage = useCallback(
    (image: UploadedImageItem, index: number) => {
      onImageClick?.(image, index);
    },
    [onImageClick],
  );

  const value = useMemo<ImageUploaderContextValue>(
    () => ({
      state: {
        stage,
        progress,
        errorMessage,
        images,
        deletingId,
        canRetry,
      },
      actions: {
        selectFromCamera,
        selectFromGallery,
        retry,
        deleteImage,
        inspectImage,
      },
      meta: {
        maxImages,
        disabled,
        isBusy,
        isAtLimit,
        canDelete: Boolean(onDeleteImage),
      },
    }),
    [
      canRetry,
      deleteImage,
      deletingId,
      disabled,
      errorMessage,
      images,
      inspectImage,
      isAtLimit,
      isBusy,
      maxImages,
      onDeleteImage,
      progress,
      retry,
      selectFromCamera,
      selectFromGallery,
      stage,
    ],
  );

  return (
    <ImageUploaderContext.Provider value={value}>
      <div className={cn("space-y-3", className)}>
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />

        {children ?? (
          <>
            <ImageUploaderGallery />
            <ImageUploaderStatus />
            <ImageUploaderControls />
          </>
        )}
      </div>
    </ImageUploaderContext.Provider>
  );
}

function ImageUploaderControls({ className }: { className?: string }) {
  const { state, actions, meta } = useImageUploader();
  const controlsDisabled = meta.disabled || meta.isBusy || meta.isAtLimit;

  return (
    <div className={cn("space-y-2", className)}>
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="default"
          disabled={controlsDisabled}
          onClick={actions.selectFromCamera}
          className="min-h-11 touch-manipulation gap-2 bg-primary px-3 text-primary-foreground hover:bg-primary/90"
        >
          <Camera className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className="truncate">Camera</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={controlsDisabled}
          onClick={actions.selectFromGallery}
          className="min-h-11 touch-manipulation gap-2 border-border bg-card px-3 text-foreground hover:bg-muted"
        >
          <ImagePlus className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className="truncate">Gallery</span>
        </Button>
      </div>

      <p className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Auto-compressed to WebP (&le; 400 KB)</span>
        <span className="font-mono tabular-nums">
          {state.images.length}/{meta.maxImages}
        </span>
      </p>
    </div>
  );
}

function ImageUploaderStatus({ className }: { className?: string }) {
  const { state, actions } = useImageUploader();

  if (state.stage === "idle") {
    return null;
  }

  if (state.stage === "error") {
    return (
      <div
        role="alert"
        aria-live="polite"
        className={cn(
          "flex flex-col gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between",
          className,
        )}
      >
        <div className="flex items-start gap-2">
          <AlertCircle
            className="mt-0.5 size-4 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="leading-snug">
            {state.errorMessage || "Upload failed. Please try again."}
          </span>
        </div>
        {state.canRetry && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={actions.retry}
            className="min-h-11 shrink-0 touch-manipulation gap-1.5 border-destructive/40 bg-card text-destructive hover:bg-destructive/10 sm:min-h-9"
          >
            <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Retry</span>
          </Button>
        )}
      </div>
    );
  }

  if (state.stage === "saved") {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          "flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2.5 text-sm font-medium text-success",
          className,
        )}
      >
        <CheckCircle2 className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>Saved</span>
      </div>
    );
  }

  const label =
    state.stage === "compressing"
      ? "Compressing…"
      : state.stage === "uploading"
        ? "Uploading…"
        : "Saving…";

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "space-y-2 rounded-lg border border-border bg-muted/60 p-3",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-foreground">
        <span className="inline-flex items-center gap-2">
          <Loader2
            className="size-3.5 animate-spin text-accent-brand"
            aria-hidden="true"
          />
          <span>{label}</span>
        </span>
        <span className="font-mono text-muted-foreground tabular-nums">
          {state.progress}%
        </span>
      </div>
      <div
        aria-hidden="true"
        className="h-1.5 w-full overflow-hidden rounded-full bg-border"
      >
        <div
          className="h-full rounded-full bg-accent-brand transition-[width] duration-150"
          style={{ width: `${state.progress}%` }}
        />
      </div>
    </div>
  );
}

function ImageUploaderGallery({ className }: { className?: string }) {
  const { state, actions, meta } = useImageUploader();

  if (state.images.length === 0) {
    return null;
  }

  return (
    <div className={cn("grid grid-cols-3 gap-2 sm:grid-cols-4", className)}>
      {state.images.map((image, index) => {
        const isDeleting = state.deletingId === image.id;
        return (
          <div
            key={image.id}
            className="group relative overflow-hidden rounded-lg border border-border bg-muted"
          >
            <button
              type="button"
              onClick={() => actions.inspectImage(image, index)}
              className="relative block aspect-square w-full touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              aria-label={`Inspect photo ${index + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={`Uploaded proof ${index + 1}`}
                className="size-full object-cover"
                loading="lazy"
              />
              <span className="absolute right-1.5 bottom-1.5 flex size-6 items-center justify-center rounded-md bg-foreground/70 text-background opacity-90">
                <ZoomIn className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              </span>
            </button>

            {image.sizeBytes ? (
              <span className="pointer-events-none absolute top-1.5 left-1.5 rounded bg-foreground/75 px-1.5 py-0.5 font-mono text-[10px] font-medium text-background tabular-nums">
                {formatBytes(image.sizeBytes)}
              </span>
            ) : null}

            {!meta.disabled && meta.canDelete && (
              <button
                type="button"
                disabled={isDeleting || meta.isBusy}
                onClick={() => void actions.deleteImage(image.id)}
                aria-label={`Remove photo ${index + 1}`}
                className="absolute top-1 right-1 flex size-8 touch-manipulation items-center justify-center rounded-md bg-card/90 text-destructive shadow-xs ring-1 ring-border transition-colors hover:bg-destructive hover:text-destructive-foreground disabled:opacity-50"
              >
                {isDeleting ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export const ImageUploader = Object.assign(ImageUploaderRoot, {
  Root: ImageUploaderRoot,
  Controls: ImageUploaderControls,
  Status: ImageUploaderStatus,
  Gallery: ImageUploaderGallery,
});
