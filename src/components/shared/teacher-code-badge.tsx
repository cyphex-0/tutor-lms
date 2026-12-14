"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface TeacherCodeBadgeProps {
  teacherCode: string;
  className?: string;
  showLabel?: boolean;
}

export function TeacherCodeBadge({
  teacherCode,
  className,
  showLabel = true,
}: TeacherCodeBadgeProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(teacherCode);
      setCopied(true);
      toast.success(`Teacher code ${teacherCode} copied`);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy code. Please copy it manually.");
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy teacher invite code ${teacherCode}`}
      className={cn(
        "inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-md border border-border bg-muted px-3 py-1.5 text-sm text-foreground transition-colors hover:bg-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
    >
      {showLabel && (
        <span className="text-xs font-medium text-muted-foreground">
          Invite Code
        </span>
      )}
      <span
        translate="no"
        className="font-mono text-sm font-medium tracking-tight text-foreground tabular-nums"
      >
        {teacherCode}
      </span>
      {copied ? (
        <Check
          className="size-4 shrink-0 text-success"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      ) : (
        <Copy
          className="size-4 shrink-0 text-muted-foreground"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      )}
    </button>
  );
}
