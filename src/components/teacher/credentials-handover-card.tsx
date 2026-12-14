"use client";

import { useState } from "react";
import { AlertTriangle, Check, Copy, MessageSquareShare } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface CredentialsHandoverCardProps {
  studentName: string;
  accessCode: string;
  title?: string;
  description?: string;
  onDone?: () => void;
  doneLabel?: string;
  className?: string;
}

function formatCodeDisplay(code: string): string {
  if (code.length === 8) {
    return `${code.slice(0, 4)} ${code.slice(4)}`;
  }
  return code;
}

export function CredentialsHandoverCard({
  studentName,
  accessCode,
  title = "Student Login Credentials",
  description = "Share these details with your student so they can sign in.",
  onDone,
  doneLabel = "Done",
  className,
}: CredentialsHandoverCardProps) {
  const [copiedDetails, setCopiedDetails] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  async function handleCopyLoginDetails() {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const loginUrl = origin ? `${origin}/login/student-code` : "/login/student-code";
    const message = [
      "TuitionLMS Student Login",
      `Name: ${studentName}`,
      `Access Code: ${accessCode}`,
      `Sign in at: ${loginUrl}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(message);
      setCopiedDetails(true);
      toast.success("Login details copied for WhatsApp / SMS");
      window.setTimeout(() => setCopiedDetails(false), 2500);
    } catch {
      toast.error("Could not copy login details. Please copy manually.");
    }
  }

  async function handleCopyCodeOnly() {
    try {
      await navigator.clipboard.writeText(accessCode);
      setCopiedCode(true);
      toast.success("8-digit access code copied");
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      toast.error("Could not copy access code. Please copy manually.");
    }
  }

  return (
    <div
      className={cn(
        "space-y-4 rounded-xl border border-border bg-card p-5",
        className,
      )}
    >
      <div className="space-y-1">
        <h3 className="font-heading text-lg font-semibold text-foreground">
          {title}
        </h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      {/* Shown-once warning */}
      <div
        role="status"
        className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-foreground"
      >
        <AlertTriangle
          className="mt-0.5 size-4 shrink-0 text-warning"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <p className="leading-snug">
          <span className="font-medium">Shown once:</span> Save or send this
          code now. For security, it cannot be viewed again later (you can
          regenerate a new code if lost).
        </p>
      </div>

      {/* Credentials Sheet */}
      <div className="space-y-3 rounded-lg border border-border bg-muted/50 p-4">
        <div>
          <p className="text-xs font-medium text-muted-foreground">
            Student Name
          </p>
          <p className="mt-0.5 text-base font-semibold text-foreground">
            {studentName}
          </p>
        </div>

        <div className="border-t border-border pt-3">
          <p className="text-xs font-medium text-muted-foreground">
            8-Digit Access Code
          </p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <p
              translate="no"
              className="font-mono text-2xl font-semibold tracking-wider text-foreground tabular-nums"
            >
              {formatCodeDisplay(accessCode)}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={handleCopyCodeOnly}
              aria-label="Copy 8-digit access code"
              className="min-h-11 shrink-0 touch-manipulation gap-1.5 border-border bg-card px-3 text-xs font-medium"
            >
              {copiedCode ? (
                <>
                  <Check
                    className="size-3.5 text-success"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy
                    className="size-3.5 text-muted-foreground"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Copy code</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="button"
          onClick={handleCopyLoginDetails}
          className="min-h-11 flex-1 touch-manipulation gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {copiedDetails ? (
            <>
              <Check className="size-4" strokeWidth={2} aria-hidden="true" />
              <span>Copied Login Details</span>
            </>
          ) : (
            <>
              <MessageSquareShare
                className="size-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Copy Login Details</span>
            </>
          )}
        </Button>

        {onDone && (
          <Button
            type="button"
            variant="outline"
            onClick={onDone}
            className="min-h-11 touch-manipulation border-border bg-card px-5 text-foreground hover:bg-muted"
          >
            {doneLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
