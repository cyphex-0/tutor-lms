"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SignOutButtonProps {
  className?: string;
  compact?: boolean;
}

export function SignOutButton({
  className,
  compact = false,
}: SignOutButtonProps) {
  const [isPending, setIsPending] = useState(false);

  async function handleSignOut() {
    setIsPending(true);
    await signOut({ redirectTo: "/login" });
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleSignOut}
      disabled={isPending}
      aria-label={compact ? "Sign out" : undefined}
      className={cn(
        "min-h-11 touch-manipulation gap-2 border-border bg-card text-foreground hover:bg-muted",
        compact ? "w-11 px-0" : "px-3.5",
        className,
      )}
    >
      <LogOut className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      {!compact && (
        <span>{isPending ? "Signing out…" : "Sign out"}</span>
      )}
    </Button>
  );
}
