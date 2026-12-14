import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TeacherExamDetailClient } from "@/components/teacher/teacher-exam-detail-client";
import { getTeacherExamDetail } from "@/server/dal/exams";
import { getTeacherMcqAnalytics } from "@/server/dal/mcq-exams";
import { getTeacherRoster } from "@/server/dal/roster";

export const metadata: Metadata = {
  title: "Exam Details",
};

export default async function TeacherExamDetailPage({
  params,
}: {
  params: Promise<{ examId: string }>;
}) {
  const { examId } = await params;

  const [exam, roster] = await Promise.all([
    getTeacherExamDetail(examId),
    getTeacherRoster(),
  ]);

  if (!exam) {
    notFound();
  }

  const mcqAnalytics =
    exam.type === "MCQ" ? await getTeacherMcqAnalytics(examId) : null;

  return (
    <TeacherExamDetailClient
      exam={exam}
      mcqAnalytics={mcqAnalytics}
      approvedStudents={roster.approved.map((item) => ({
        id: item.student.id,
        name: item.student.name,
      }))}
    />
  );
}
