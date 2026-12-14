import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StudentExamRoomClient } from "@/components/student/student-exam-room-client";
import { StudentMcqRoomClient } from "@/components/student/student-mcq-room-client";
import { getStudentExamRoom } from "@/server/dal/exams";
import { getActiveMcqAttempt } from "@/server/dal/mcq-exams";

export const metadata: Metadata = {
  title: "Exam Room",
};

export default async function StudentExamRoomPage({
  params,
}: {
  params: Promise<{ examId: string }>;
}) {
  const { examId } = await params;
  const room = await getStudentExamRoom(examId);

  if (
    !room ||
    room.status !== "IN_PROGRESS" ||
    Date.now() > room.endsAt.getTime()
  ) {
    if (room?.exam.type === "MCQ") {
      redirect(`/student/exams/${examId}/result`);
    }
    redirect(`/student/exams/${examId}`);
  }

  if (room.exam.type === "MCQ") {
    const mcqAttempt = await getActiveMcqAttempt(examId);
    if (!mcqAttempt) {
      redirect(`/student/exams/${examId}/result`);
    }
    return <StudentMcqRoomClient attempt={mcqAttempt} />;
  }

  return <StudentExamRoomClient room={room} />;
}
