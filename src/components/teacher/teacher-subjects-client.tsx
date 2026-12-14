"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { SubjectPill } from "@/components/shared/subject-pill";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_SUBJECT_COLOR,
  SUBJECT_COLOR_SWATCHES,
} from "@/lib/subject-colors";
import { cn } from "@/lib/utils";
import {
  createSubject,
  deleteSubject,
  updateSubject,
} from "@/server/actions/subjects";
import type { SubjectWithStudentCount } from "@/server/dal/subjects";

interface TeacherSubjectsClientProps {
  subjects: SubjectWithStudentCount[];
}

export function TeacherSubjectsClient({
  subjects,
}: TeacherSubjectsClientProps) {
  const router = useRouter();

  // Create/Edit Dialog state
  const [formOpen, setFormOpen] = useState(false);
  const [editingSubject, setEditingSubject] =
    useState<SubjectWithStudentCount | null>(null);
  const [name, setName] = useState("");
  const [colorHex, setColorHex] = useState<string>(DEFAULT_SUBJECT_COLOR);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete Confirmation Dialog state
  const [deletingSubject, setDeletingSubject] =
    useState<SubjectWithStudentCount | null>(null);
  const [deleting, setDeleting] = useState(false);

  function openCreateDialog() {
    setEditingSubject(null);
    setName("");
    setColorHex(DEFAULT_SUBJECT_COLOR);
    setFormError(null);
    setFormOpen(true);
  }

  function openEditDialog(subject: SubjectWithStudentCount) {
    setEditingSubject(subject);
    setName(subject.name);
    setColorHex(subject.colorHex);
    setFormError(null);
    setFormOpen(true);
  }

  async function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("Subject name is required.");
      return;
    }

    setSubmitting(true);
    try {
      const result = editingSubject
        ? await updateSubject({
            subjectId: editingSubject.id,
            name: trimmedName,
            colorHex,
          })
        : await createSubject({
            name: trimmedName,
            colorHex,
          });

      if (!result.ok) {
        const fieldErr =
          result.fieldErrors?.name?.[0] ?? result.fieldErrors?.colorHex?.[0];
        setFormError(fieldErr ?? result.message);
        return;
      }

      toast.success(
        editingSubject
          ? `Updated "${result.data.name}"`
          : `Created "${result.data.name}"`,
      );
      setFormOpen(false);
      router.refresh();
    } catch {
      setFormError("Unable to save subject. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deletingSubject) return;

    setDeleting(true);
    try {
      const result = await deleteSubject(deletingSubject.id);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success(`Deleted "${deletingSubject.name}"`);
      setDeletingSubject(null);
      router.refresh();
    } catch {
      toast.error("Unable to delete subject. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Subjects
          </h1>
          <p className="text-sm text-muted-foreground">
            Organize the subjects you teach and assign them to students.
          </p>
        </div>

        <Button
          type="button"
          onClick={openCreateDialog}
          className="min-h-11 touch-manipulation gap-2 bg-primary px-4 text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Add Subject</span>
        </Button>
      </div>

      {/* Subject List / Empty State */}
      {subjects.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border bg-card p-6">
          <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
            <BookOpen className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-heading text-base font-semibold text-foreground">
              No subjects created yet
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              Add subjects like Bangla, English, or Higher Math. Each subject
              gets a color badge so students can scan their checklists and exams
              at a glance.
            </p>
          </div>
          <Button
            type="button"
            onClick={openCreateDialog}
            className="mt-1 min-h-11 touch-manipulation gap-2 bg-primary px-4 text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Create First Subject</span>
          </Button>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject) => (
            <li
              key={subject.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 sm:p-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <SubjectPill
                    name={subject.name}
                    colorHex={subject.colorHex}
                    className="max-w-full px-3 py-1.5 text-sm font-semibold"
                  />
                </div>

                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Users className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="tabular-nums">
                    {subject.studentCount}{" "}
                    {subject.studentCount === 1
                      ? "assigned student"
                      : "assigned students"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-border pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openEditDialog(subject)}
                  aria-label={`Edit ${subject.name}`}
                  className="min-h-11 flex-1 touch-manipulation gap-1.5 border-border bg-card text-foreground hover:bg-muted"
                >
                  <Pencil
                    className="size-3.5 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Edit</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDeletingSubject(subject)}
                  aria-label={`Delete ${subject.name}`}
                  className="min-h-11 touch-manipulation gap-1.5 border-border bg-card px-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2
                    className="size-3.5 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Delete</span>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Create / Edit Subject Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="border border-border bg-card p-5 sm:max-w-md sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-semibold text-foreground">
              {editingSubject ? "Edit Subject" : "Add Subject"}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Choose a clear subject name and an accessible color marker.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleFormSubmit} className="space-y-5 pt-2">
            <div className="space-y-2">
              <Label
                htmlFor="subject-name-input"
                className="text-sm font-medium text-foreground"
              >
                Subject Name
              </Label>
              <Input
                id="subject-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Higher Mathematics"
                maxLength={60}
                disabled={submitting}
                required
                className="min-h-11 border-input bg-card text-base sm:text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">
                Color Marker
              </Label>
              <div
                role="radiogroup"
                aria-label="Subject color"
                className="grid grid-cols-4 gap-2 sm:grid-cols-8"
              >
                {SUBJECT_COLOR_SWATCHES.map((swatch) => {
                  const selected =
                    colorHex.toUpperCase() === swatch.hex.toUpperCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={swatch.label}
                      title={swatch.label}
                      disabled={submitting}
                      onClick={() => setColorHex(swatch.hex)}
                      className={cn(
                        "flex min-h-11 w-full touch-manipulation items-center justify-center rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        selected
                          ? "border-foreground ring-2 ring-ring ring-offset-2 ring-offset-card"
                          : "border-border hover:border-foreground/40",
                      )}
                      style={{ backgroundColor: swatch.hex }}
                    >
                      {selected && (
                        <Check
                          className="size-4 text-white"
                          strokeWidth={2.5}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2.5">
              <span className="text-xs font-medium text-muted-foreground">
                Preview
              </span>
              <SubjectPill
                name={name.trim() || "Subject Name"}
                colorHex={colorHex}
              />
            </div>

            {formError && (
              <div
                role="alert"
                aria-live="polite"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
              >
                {formError}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => setFormOpen(false)}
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
                  {submitting
                    ? "Saving…"
                    : editingSubject
                      ? "Save Changes"
                      : "Create Subject"}
                </span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deletingSubject)}
        onOpenChange={(open) => {
          if (!open) setDeletingSubject(null);
        }}
      >
        <DialogContent className="border border-border bg-card p-5 sm:max-w-md sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-semibold text-foreground">
              Delete &ldquo;{deletingSubject?.name}&rdquo;?
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
              {deletingSubject && deletingSubject.studentCount > 0
                ? `This subject is currently assigned to ${deletingSubject.studentCount} ${deletingSubject.studentCount === 1 ? "student" : "students"}. Deleting it will remove it from their subject list.`
                : "This action permanently removes this subject from your catalog."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeletingSubject(null)}
              className="min-h-11 touch-manipulation border-border bg-card text-foreground hover:bg-muted"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleDeleteConfirm}
              className="min-h-11 touch-manipulation gap-2"
            >
              {deleting && (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              )}
              <span>{deleting ? "Deleting…" : "Delete Subject"}</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
