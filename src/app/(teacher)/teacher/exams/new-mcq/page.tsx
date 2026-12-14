import type { Metadata } from "next";
import { TeacherMcqNewClient } from "@/components/teacher/teacher-mcq-new-client";
import { getTeacherRoster } from "@/server/dal/roster";
import { getTeacherSubjects } from "@/server/dal/subjects";

export const metadata: Metadata = {
  title: "New MCQ Exam (JSON Studio)",
};

export default async function TeacherNewMcqExamPage() {
  const [subjects, roster] = await Promise.all([
    getTeacherSubjects(),
    getTeacherRoster(),
  ]);

  return (
    <TeacherMcqNewClient
      subjects={subjects}
      students={roster.approved.map((item) => ({
        id: item.student.id,
        name: item.student.name,
        assignedSubjectIds: item.assignedSubjects.map((sub) => sub.id),
      }))}
    />
  );
}
