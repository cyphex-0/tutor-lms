import type { Metadata } from "next";
import { StudentJoinClient } from "@/components/student/student-join-client";
import { getStudentTeachers } from "@/server/dal/roster";

export const metadata: Metadata = {
  title: "Join Teacher",
};

export default async function StudentJoinPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const [params, teachers] = await Promise.all([
    searchParams,
    getStudentTeachers(),
  ]);

  return (
    <StudentJoinClient
      initialCode={params.code ?? ""}
      teachers={teachers}
    />
  );
}
