import type { Metadata } from "next";
import type { ExamStatus, ExamType } from "@prisma/client";
import { TeacherExamsClient } from "@/components/teacher/teacher-exams-client";
import { getTeacherExams } from "@/server/dal/exams";
import { getTeacherSubjects } from "@/server/dal/subjects";

export const metadata: Metadata = {
  title: "Exams",
};

function parseExamType(value?: string): ExamType | undefined {
  if (value === "WRITTEN_CQ" || value === "MCQ") return value;
  return undefined;
}

function parseExamStatus(value?: string): ExamStatus | undefined {
  if (value === "DRAFT" || value === "PUBLISHED" || value === "ARCHIVED") {
    return value;
  }
  return undefined;
}

export default async function TeacherExamsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; status?: string; subject?: string }>;
}) {
  const params = await searchParams;
  const typeFilter = parseExamType(params.type);
  const statusFilter = parseExamStatus(params.status);
  const subjectFilter = params.subject?.trim() || undefined;

  const [exams, subjects] = await Promise.all([
    getTeacherExams({
      type: typeFilter,
      status: statusFilter,
      subjectId: subjectFilter,
    }),
    getTeacherSubjects(),
  ]);

  return (
    <TeacherExamsClient
      exams={exams}
      subjects={subjects}
      initialType={typeFilter ?? "ALL"}
      initialStatus={statusFilter ?? "ALL"}
      initialSubjectId={subjectFilter ?? "ALL"}
    />
  );
}
