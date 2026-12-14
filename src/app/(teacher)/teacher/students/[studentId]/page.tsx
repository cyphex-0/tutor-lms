import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudentDetailClient } from "@/components/teacher/student-detail-client";
import { isValidDateString } from "@/lib/date-utils";
import { getTeacherChecklists } from "@/server/dal/checklists";
import { getTeacherStudentExamHistory } from "@/server/dal/exams";
import { getTeacherStudentDetail } from "@/server/dal/roster";
import { formatUtcDateString } from "@/server/validators/checklists";

export const metadata: Metadata = {
  title: "Student Details",
};

export default async function TeacherStudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  const [{ studentId }, query] = await Promise.all([params, searchParams]);
  const hasExplicitDateParam = isValidDateString(query.date);
  const activeDate = hasExplicitDateParam
    ? query.date!
    : formatUtcDateString(new Date());

  const [detail, initialChecklists, examHistory] = await Promise.all([
    getTeacherStudentDetail(studentId),
    getTeacherChecklists({ date: activeDate, studentId }),
    getTeacherStudentExamHistory(studentId),
  ]);

  if (!detail) {
    notFound();
  }

  return (
    <StudentDetailClient
      detail={detail}
      initialChecklistDate={activeDate}
      hasExplicitChecklistDateParam={hasExplicitDateParam}
      initialChecklists={initialChecklists}
      examHistory={examHistory}
    />
  );
}
