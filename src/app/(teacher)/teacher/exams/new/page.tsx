import type { Metadata } from "next";
import { TeacherExamNewClient } from "@/components/teacher/teacher-exam-new-client";
import { getTeacherRoster } from "@/server/dal/roster";
import { getTeacherSubjects } from "@/server/dal/subjects";

export const metadata: Metadata = {
  title: "Create Written Exam",
};

export default async function TeacherNewExamPage() {
  const [subjects, roster] = await Promise.all([
    getTeacherSubjects(),
    getTeacherRoster(),
  ]);

  return (
    <TeacherExamNewClient
      subjects={subjects}
      students={roster.approved.map((item) => ({
        id: item.student.id,
        name: item.student.name,
        assignedSubjectIds: item.assignedSubjects.map((sub) => sub.id),
      }))}
    />
  );
}
