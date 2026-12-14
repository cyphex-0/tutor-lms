import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudentExamBriefingClient } from "@/components/student/student-exam-briefing-client";
import { getStudentExamBriefing } from "@/server/dal/exams";

export const metadata: Metadata = {
  title: "Exam Briefing",
};

export default async function StudentExamBriefingPage({
  params,
}: {
  params: Promise<{ examId: string }>;
}) {
  const { examId } = await params;
  const briefing = await getStudentExamBriefing(examId);

  if (!briefing) {
    notFound();
  }

  return (
    <StudentExamBriefingClient
      briefing={briefing}
      serverNowMs={Date.now()}
    />
  );
}
