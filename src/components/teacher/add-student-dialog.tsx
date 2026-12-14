"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { SubjectTogglePill } from "@/components/shared/subject-pill";
import { CredentialsHandoverCard } from "@/components/teacher/credentials-handover-card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createStudentWithAccessCode,
  type CreateManagedStudentResult,
} from "@/server/actions/roster";
import type { SubjectWithStudentCount } from "@/server/dal/subjects";

interface AddStudentDialogProps {
  subjects: SubjectWithStudentCount[];
}

export function AddStudentDialog({ subjects }: AddStudentDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdStudent, setCreatedStudent] =
    useState<CreateManagedStudentResult | null>(null);

  function resetForm() {
    setName("");
    setSelectedSubjectIds([]);
    setErrorMessage(null);
    setCreatedStudent(null);
  }

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      resetForm();
    }
  }

  function toggleSubject(subjectId: string) {
    setSelectedSubjectIds((prev) =>
      prev.includes(subjectId)
        ? prev.filter((id) => id !== subjectId)
        : [...prev, subjectId],
    );
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setErrorMessage("Student name must be at least 2 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await createStudentWithAccessCode({
        name: trimmedName,
        subjectIds: selectedSubjectIds,
      });

      if (!result.ok) {
        const nameErr = result.fieldErrors?.name?.[0];
        setErrorMessage(nameErr ?? result.message);
        return;
      }

      setCreatedStudent(result.data);
      toast.success(`Added ${result.data.name} to your roster`);
      router.refresh();
    } catch {
      setErrorMessage("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            className="min-h-11 touch-manipulation gap-2 bg-primary px-4 text-primary-foreground hover:bg-primary/90"
          >
            <UserPlus className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Add Student</span>
          </Button>
        }
      />

      <DialogContent className="max-h-[90vh] overflow-y-auto border border-border bg-card p-5 sm:max-w-lg sm:p-6">
        {createdStudent ? (
          <CredentialsHandoverCard
            studentName={createdStudent.name}
            accessCode={createdStudent.accessCode}
            title="Student Created"
            description="Hand over these credentials so the student can sign in with their name and 8-digit code."
            onDone={() => handleOpenChange(false)}
            doneLabel="Back to Roster"
            className="border-0 p-0"
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="font-heading text-lg font-semibold text-foreground">
                Add Student with Access Code
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                Create an email-less student account with an 8-digit login code
                and assign their subjects.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-5 pt-2">
              <div className="space-y-2">
                <Label
                  htmlFor="add-student-name"
                  className="text-sm font-medium text-foreground"
                >
                  Student Full Name
                </Label>
                <Input
                  id="add-student-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Arafat Hossain"
                  autoComplete="name"
                  spellCheck={false}
                  disabled={submitting}
                  required
                  minLength={2}
                  maxLength={80}
                  className="min-h-11 border-input bg-card text-base sm:text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  Students sign in using this exact name (case-insensitive) and
                  their 8-digit code.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-sm font-medium text-foreground">
                    Assign Subjects (Optional)
                  </Label>
                  {selectedSubjectIds.length > 0 && (
                    <span className="text-xs font-medium text-muted-foreground tabular-nums">
                      {selectedSubjectIds.length} selected
                    </span>
                  )}
                </div>

                {subjects.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                    No subjects created yet.{" "}
                    <Link
                      href="/teacher/subjects"
                      onClick={() => handleOpenChange(false)}
                      className="font-medium text-accent-brand underline underline-offset-4"
                    >
                      Create subjects
                    </Link>{" "}
                    first, or assign them later.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {subjects.map((subject) => (
                      <SubjectTogglePill
                        key={subject.id}
                        name={subject.name}
                        colorHex={subject.colorHex}
                        selected={selectedSubjectIds.includes(subject.id)}
                        disabled={submitting}
                        onToggle={() => toggleSubject(subject.id)}
                      />
                    ))}
                  </div>
                )}
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
                >
                  {errorMessage}
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                  disabled={submitting}
                  className="min-h-11 touch-manipulation border-border bg-card text-foreground hover:bg-muted"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="min-h-11 touch-manipulation gap-2 bg-primary px-5 text-primary-foreground hover:bg-primary/90"
                >
                  {submitting && (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {submitting ? "Creating…" : "Create & Generate Code"}
                  </span>
                </Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
