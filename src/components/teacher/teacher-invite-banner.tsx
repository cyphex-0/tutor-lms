"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { toast } from "sonner";
import { TeacherCodeBadge } from "@/components/shared/teacher-code-badge";
import { Button } from "@/components/ui/button";

interface TeacherInviteBannerProps {
  teacherCode: string | null;
}

export function TeacherInviteBanner({ teacherCode }: TeacherInviteBannerProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!teacherCode) {
    return null;
  }

  async function handleCopyInviteUrl() {
    if (!teacherCode) return;
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const inviteUrl = `${origin}/student/join?code=${encodeURIComponent(teacherCode)}`;

    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedUrl(true);
      toast.success("Invite link copied to clipboard");
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      toast.error("Could not copy invite link. Please copy the code instead.");
    }
  }

  return (
    <section
      aria-label="Student invite code and link"
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <div className="min-w-0 space-y-1">
        <h2 className="font-heading text-base font-semibold text-foreground">
          Invite Google-authenticated students
        </h2>
        <p className="text-sm text-muted-foreground">
          Share your invite code or direct join link. Requests appear in{" "}
          <span className="font-medium text-foreground">Pending Requests</span>{" "}
          for your approval.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:shrink-0 sm:flex-row sm:items-center">
        <TeacherCodeBadge teacherCode={teacherCode} showLabel />
        <Button
          type="button"
          variant="outline"
          onClick={handleCopyInviteUrl}
          className="min-h-11 touch-manipulation gap-2 border-border bg-card px-4 text-foreground hover:bg-muted"
        >
          {copiedUrl ? (
            <>
              <Check
                className="size-4 shrink-0 text-success"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span>Link Copied</span>
            </>
          ) : (
            <>
              <Link2
                className="size-4 shrink-0 text-muted-foreground"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Copy Invite Link</span>
            </>
          )}
        </Button>
      </div>
    </section>
  );
}
