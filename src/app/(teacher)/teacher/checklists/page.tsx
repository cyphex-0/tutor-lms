import type { Metadata } from "next";
import { TeacherChecklistsClient } from "@/components/teacher/teacher-checklists-client";
import { isValidDateString } from "@/lib/date-utils";
import { getTeacherChecklists } from "@/server/dal/checklists";
import { getTeacherRoster } from "@/server/dal/roster";
import { getTeacherSubjects } from "@/server/dal/subjects";
import { formatUtcDateString } from "@/server/validators/checklists";

export const metadata: Metadata = {
  title: "Daily Checklists",
};

export default async function TeacherChecklistsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; student?: string; subject?: string }>;
}) {
  const params = await searchParams;
  const hasExplicitDateParam = isValidDateString(params.date);
  const activeDate = hasExplicitDateParam
    ? params.date!
    : formatUtcDateString(new Date());
  const studentFilter = params.student?.trim() || "";
  const subjectFilter = params.subject?.trim() || "";

  const [checklists, roster, subjects] = await Promise.all([
    getTeacherChecklists({
      date: activeDate,
      ...(studentFilter ? { studentId: studentFilter } : {}),
      ...(subjectFilter ? { subjectId: subjectFilter } : {}),
    }),
    getTeacherRoster(),
    getTeacherSubjects(),
  ]);

  const studentOptions = roster.approved.map((entry) => ({
    id: entry.student.id,
    name: entry.student.name,
    assignedSubjects: entry.assignedSubjects,
  }));

  const subjectOptions = subjects.map((s) => ({
    id: s.id,
    name: s.name,
    colorHex: s.colorHex,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Daily Checklists
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Publish per-subject tasks, copy unfinished work, and verify student
          notebook proofs.
        </p>
      </div>

      <TeacherChecklistsClient
        initialDate={activeDate}
        hasExplicitDateParam={hasExplicitDateParam}
        initialChecklists={checklists}
        students={studentOptions}
        subjects={subjectOptions}
        initialStudentFilter={studentFilter}
        initialSubjectFilter={subjectFilter}
      />
    </div>
  );
}
