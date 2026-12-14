"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function StudentError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Student workspace error:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg py-8">
      <Card className="border border-border bg-card shadow-xs ring-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
            <AlertTriangle
              className="size-5 text-destructive"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Something went wrong</span>
          </CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            We could not load this page. Check your connection and try again.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={() => retry()}
            className="min-h-11 gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <RotateCcw className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Try again</span>
          </Button>
          <Link
            href="/student/dashboard"
            className="inline-flex min-h-11 items-center rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            Back to Dashboard
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
