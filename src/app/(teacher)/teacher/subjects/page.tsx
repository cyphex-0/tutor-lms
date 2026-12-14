import type { Metadata } from "next";
import { TeacherSubjectsClient } from "@/components/teacher/teacher-subjects-client";
import { getTeacherSubjects } from "@/server/dal/subjects";

export const metadata: Metadata = {
  title: "Subjects",
};

export default async function TeacherSubjectsPage() {
  const subjects = await getTeacherSubjects();

  return <TeacherSubjectsClient subjects={subjects} />;
}
