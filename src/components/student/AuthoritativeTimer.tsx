"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

export type TimerUrgency = "neutral" | "warning" | "critical" | "expired";

export interface AuthoritativeTimerProps {
  endsAt: Date | string;
  onExpire?: () => void;
  size?: "default" | "compact";
  className?: string;
}

const FIVE_MINUTES_MS = 5 * 60 * 1000;
const ONE_MINUTE_MS = 60 * 1000;

export function formatRemainingMs(remainingMs: number): string {
  const clamped = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function getTimerUrgency(remainingMs: number): TimerUrgency {
  if (remainingMs <= 0) return "expired";
  if (remainingMs < ONE_MINUTE_MS) return "critical";
  if (remainingMs < FIVE_MINUTES_MS) return "warning";
  return "neutral";
}

export function AuthoritativeTimer({
  endsAt,
  onExpire,
  size = "default",
  className,
}: AuthoritativeTimerProps) {
  const endsAtMs =
    typeof endsAt === "string" ? new Date(endsAt).getTime() : endsAt.getTime();

  const offsetRef = useRef<number>(0);
  const expiredFiredRef = useRef<boolean>(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, endsAtMs - Date.now()),
  );
  const [synced, setSynced] = useState<boolean>(false);

  const recalculate = useCallback(() => {
    const correctedNow = Date.now() + offsetRef.current;
    const nextRemaining = Math.max(0, endsAtMs - correctedNow);
    setRemainingMs(nextRemaining);

    if (nextRemaining <= 0 && !expiredFiredRef.current) {
      expiredFiredRef.current = true;
      onExpireRef.current?.();
    }
  }, [endsAtMs]);

  const syncServerClock = useCallback(async () => {
    try {
      const reqStart = Date.now();
      const res = await fetch("/api/time", {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { serverNowMs?: number };
      if (typeof data.serverNowMs === "number") {
        const reqEnd = Date.now();
        // Estimate midpoint of request round-trip for tighter skew compensation
        const midpointLocal = reqStart + Math.round((reqEnd - reqStart) / 2);
        offsetRef.current = data.serverNowMs - midpointLocal;
        setSynced(true);
        recalculate();
      }
    } catch {
      // Fall back to local clock + last known offset until next sync
    }
  }, [recalculate]);

  useEffect(() => {
    expiredFiredRef.current = false;
    recalculate();
    void syncServerClock();

    const intervalId = window.setInterval(recalculate, 250);

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        recalculate();
        void syncServerClock();
      }
    }

    function handleFocus() {
      recalculate();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, [recalculate, syncServerClock]);

  const urgency = getTimerUrgency(remainingMs);
  const formatted = formatRemainingMs(remainingMs);

  const urgencyCue =
    urgency === "expired"
      ? "Time up"
      : urgency === "critical"
        ? "Final min"
        : urgency === "warning"
          ? "Low time"
          : null;

  const Icon =
    urgency === "expired" || urgency === "critical"
      ? AlertCircle
      : urgency === "warning"
        ? AlertTriangle
        : Clock;

  return (
    <div
      role="timer"
      aria-live={urgency === "critical" || urgency === "expired" ? "assertive" : "off"}
      aria-label={`Time remaining: ${formatted}${urgencyCue ? `, ${urgencyCue}` : ""}`}
      data-synced={synced ? "true" : "false"}
      data-urgency={urgency}
      className={cn(
        "inline-flex items-center gap-2 rounded-md border font-mono font-semibold tabular-nums transition-colors duration-150",
        size === "compact" ? "px-2.5 py-1 text-xs" : "min-h-10 px-3 py-1.5 text-sm sm:text-base",
        urgency === "neutral" &&
          "border-border bg-muted text-foreground",
        urgency === "warning" &&
          "border-warning/40 bg-warning/10 text-warning",
        (urgency === "critical" || urgency === "expired") &&
          "border-destructive/50 bg-destructive/10 text-destructive",
        className,
      )}
    >
      <Icon
        className={cn(
          "shrink-0",
          size === "compact" ? "size-3.5" : "size-4",
          urgency === "critical" && "motion-safe:animate-pulse",
        )}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span translate="no" suppressHydrationWarning>
        {formatted}
      </span>
      {urgencyCue && (
        <span
          className={cn(
            "font-sans font-semibold tracking-tight",
            size === "compact" ? "text-[11px]" : "text-xs",
          )}
        >
          &middot; {urgencyCue}
        </span>
      )}
    </div>
  );
}
