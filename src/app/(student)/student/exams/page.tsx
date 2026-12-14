import type { Metadata } from "next";
import { StudentExamsClient } from "@/components/student/student-exams-client";
import { getStudentExams } from "@/server/dal/exams";
import { getStudentTeachers } from "@/server/dal/roster";

export const metadata: Metadata = {
  title: "Exams",
};

export default async function StudentExamsPage({
  searchParams,
}: {
  searchParams: Promise<{ teacher?: string }>;
}) {
  const params = await searchParams;
  const teachersData = await getStudentTeachers();
  const approvedTeachers = teachersData.approved;

  const activeTeacher =
    approvedTeachers.find((t) => t.teacher.id === params.teacher) ??
    (approvedTeachers.length === 1 ? approvedTeachers[0] : null);

  const exams = await getStudentExams(
    activeTeacher ? { teacherId: activeTeacher.teacher.id } : undefined,
  );

  return (
    <StudentExamsClient
      exams={exams}
      approvedTeachers={approvedTeachers.map((t) => ({
        id: t.teacher.id,
        name: t.teacher.name,
      }))}
      activeTeacherId={activeTeacher?.teacher.id ?? null}
    />
  );
}
