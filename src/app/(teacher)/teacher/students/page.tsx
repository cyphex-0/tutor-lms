import type { Metadata } from "next";
import { TeacherRosterClient } from "@/components/teacher/teacher-roster-client";
import { requireTeacher } from "@/server/dal/auth-guards";
import { getTeacherRoster } from "@/server/dal/roster";
import { getTeacherSubjects } from "@/server/dal/subjects";

export const metadata: Metadata = {
  title: "Student Roster",
};

export default async function TeacherStudentsPage() {
  const [{ user }, roster, subjects] = await Promise.all([
    requireTeacher(),
    getTeacherRoster(),
    getTeacherSubjects(),
  ]);

  return (
    <TeacherRosterClient
      teacherCode={user.teacherCode}
      roster={roster}
      subjects={subjects}
    />
  );
}
