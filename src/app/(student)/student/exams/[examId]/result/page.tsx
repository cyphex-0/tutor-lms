import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StudentMcqResultClient } from "@/components/student/student-mcq-result-client";
import { getMcqAttemptResult } from "@/server/dal/mcq-exams";

export const metadata: Metadata = {
  title: "Exam Result",
};

export default async function StudentMcqResultPage({
  params,
}: {
  params: Promise<{ examId: string }>;
}) {
  const { examId } = await params;
  const result = await getMcqAttemptResult(examId);

  if (!result) {
    redirect(`/student/exams/${examId}`);
  }

  return <StudentMcqResultClient result={result} />;
}
