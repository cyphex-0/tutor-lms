"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronRight,
  Clock,
  KeyRound,
  Mail,
  Search,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { SubjectPill } from "@/components/shared/subject-pill";
import { AddStudentDialog } from "@/components/teacher/add-student-dialog";
import { TeacherInviteBanner } from "@/components/teacher/teacher-invite-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { reviewJoinRequest } from "@/server/actions/roster";
import type { TeacherRosterData } from "@/server/dal/roster";
import type { SubjectWithStudentCount } from "@/server/dal/subjects";

interface TeacherRosterClientProps {
  teacherCode: string | null;
  roster: TeacherRosterData;
  subjects: SubjectWithStudentCount[];
}

export function TeacherRosterClient({
  teacherCode,
  roster,
  subjects,
}: TeacherRosterClientProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);

  const filteredApproved = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return roster.approved;
    return roster.approved.filter((item) => {
      const nameMatch = item.student.name.toLowerCase().includes(q);
      const emailMatch = item.student.email?.toLowerCase().includes(q) ?? false;
      const subjectMatch = item.assignedSubjects.some((s) =>
        s.name.toLowerCase().includes(q),
      );
      return nameMatch || emailMatch || subjectMatch;
    });
  }, [roster.approved, searchQuery]);

  async function handleReview(
    linkId: string,
    studentName: string,
    decision: "APPROVED" | "REJECTED",
  ) {
    setPendingActionId(linkId);
    try {
      const result = await reviewJoinRequest(linkId, decision);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }

      toast.success(
        decision === "APPROVED"
          ? `${studentName} approved and added to your roster`
          : `Request from ${studentName} rejected`,
      );
      router.refresh();
    } catch {
      toast.error("Unable to update request. Please try again.");
    } finally {
      setPendingActionId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Student Roster
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage active students, assign subjects, and review join requests.
          </p>
        </div>

        <AddStudentDialog subjects={subjects} />
      </div>

      {/* Invite Banner */}
      <TeacherInviteBanner teacherCode={teacherCode} />

      {/* Tabbed Roster */}
      <Tabs defaultValue="active" className="space-y-4">
        <TabsList className="grid h-auto w-full grid-cols-2 rounded-lg border border-border bg-muted p-1 sm:inline-grid sm:w-auto">
          <TabsTrigger
            value="active"
            className="min-h-11 gap-1.5 rounded-md px-2.5 text-sm font-medium sm:gap-2 sm:px-4"
          >
            <span className="truncate">Active Students</span>
            <Badge
              variant="secondary"
              className="rounded-sm bg-background px-1.5 py-0 font-mono text-xs text-foreground tabular-nums"
            >
              {roster.approved.length}
            </Badge>
          </TabsTrigger>

          <TabsTrigger
            value="pending"
            className="min-h-11 gap-1.5 rounded-md px-2.5 text-sm font-medium sm:gap-2 sm:px-4"
          >
            <span className="truncate">Pending Requests</span>
            <Badge
              variant="secondary"
              className={
                roster.pending.length > 0
                  ? "rounded-sm border border-warning/30 bg-warning/15 px-1.5 py-0 font-mono text-xs text-warning tabular-nums"
                  : "rounded-sm bg-background px-1.5 py-0 font-mono text-xs text-muted-foreground tabular-nums"
              }
            >
              {roster.pending.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        {/* Active Students Tab */}
        <TabsContent value="active" className="space-y-4">
          {roster.approved.length > 0 && (
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by student name, email, or subject…"
                aria-label="Search active students"
                className="min-h-11 border-input bg-card pl-10 text-base sm:max-w-sm sm:text-sm"
              />
            </div>
          )}

          {roster.approved.length === 0 ? (
            <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border bg-card p-6">
              <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
                <Users className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 className="font-heading text-base font-semibold text-foreground">
                  No active students yet
                </h3>
                <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                  Add a student directly with an 8-digit access code, or share
                  your invite link above so Google-authenticated students can
                  request to join.
                </p>
              </div>
            </div>
          ) : filteredApproved.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-6 text-center">
              <p className="text-sm font-medium text-foreground">
                No students match &ldquo;{searchQuery.trim()}&rdquo;
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try searching by another name or subject.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {filteredApproved.map((item) => (
                <li key={item.linkId}>
                  <Link
                    href={`/teacher/students/${item.student.id}`}
                    className="group flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/25 hover:bg-muted/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-between sm:p-5"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-heading text-base font-semibold text-foreground">
                          {item.student.name}
                        </span>
                        <Badge
                          variant="outline"
                          className="inline-flex items-center gap-1 rounded-sm border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                        >
                          {item.student.isManagedCodeAccount ? (
                            <>
                              <KeyRound
                                className="size-3"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span>Access Code</span>
                            </>
                          ) : (
                            <>
                              <Mail
                                className="size-3"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span>Google</span>
                            </>
                          )}
                        </Badge>
                      </div>

                      {item.student.email && (
                        <p className="truncate text-xs text-muted-foreground">
                          {item.student.email}
                        </p>
                      )}

                      {item.assignedSubjects.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {item.assignedSubjects.map((subject) => (
                            <SubjectPill
                              key={subject.id}
                              name={subject.name}
                              colorHex={subject.colorHex}
                            />
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          No subjects assigned yet
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-border pt-3 text-sm font-medium text-accent-brand sm:border-t-0 sm:pt-0">
                      <span>Manage</span>
                      <ChevronRight
                        className="size-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        {/* Pending Requests Tab */}
        <TabsContent value="pending" className="space-y-3">
          {roster.pending.length === 0 ? (
            <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border bg-card p-6">
              <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
                <Clock className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 className="font-heading text-base font-semibold text-foreground">
                  No pending join requests
                </h3>
                <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                  When a Google-authenticated student enters your{" "}
                  <span
                    translate="no"
                    className="font-mono font-medium text-foreground tabular-nums"
                  >
                    {teacherCode ?? "TCH-XXXX"}
                  </span>{" "}
                  code, their request will appear here for one-tap approval.
                </p>
              </div>
            </div>
          ) : (
            <ul className="space-y-3">
              {roster.pending.map((item) => {
                const isBusy = pendingActionId === item.linkId;
                return (
                  <li
                    key={item.linkId}
                    className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-heading text-base font-semibold text-foreground">
                          {item.student.name}
                        </p>
                        <Badge
                          variant="outline"
                          className="rounded-sm border-warning/30 bg-warning/10 text-warning"
                        >
                          Pending
                        </Badge>
                      </div>
                      {item.student.email && (
                        <p className="truncate text-xs text-muted-foreground">
                          {item.student.email}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() =>
                          handleReview(item.linkId, item.student.name, "REJECTED")
                        }
                        className="min-h-11 touch-manipulation gap-1.5 border-border bg-card text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
                        <span>Reject</span>
                      </Button>

                      <Button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleReview(item.linkId, item.student.name, "APPROVED")
                        }
                        className="min-h-11 touch-manipulation gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
                      >
                        <Check className="size-4" strokeWidth={2} aria-hidden="true" />
                        <span>Approve</span>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
