import { PrismaClient } from "@prisma/client";
import { computeAccessCodeDigest } from "../src/lib/access-code";
import { normalizeName } from "../src/server/validators/auth";

const prisma = new PrismaClient();

const SEED_TEACHER_EMAIL = "teacher@tuitionlms.local";
const SEED_TEACHER_NAME = "Dr. Tariq Rahman";
const SEED_TEACHER_CODE = "TCH-4829";

const SEED_STUDENT_NAME = "Arafat Hossain";
const SEED_STUDENT_ACCESS_CODE = "49208174";

async function main(): Promise<void> {
  const teacher = await prisma.user.upsert({
    where: { email: SEED_TEACHER_EMAIL },
    update: {
      name: SEED_TEACHER_NAME,
      normalizedName: normalizeName(SEED_TEACHER_NAME),
      role: "TEACHER",
      teacherCode: SEED_TEACHER_CODE,
    },
    create: {
      name: SEED_TEACHER_NAME,
      normalizedName: normalizeName(SEED_TEACHER_NAME),
      email: SEED_TEACHER_EMAIL,
      role: "TEACHER",
      teacherCode: SEED_TEACHER_CODE,
    },
  });

  const studentDigest = computeAccessCodeDigest(SEED_STUDENT_ACCESS_CODE);

  const student = await prisma.user.upsert({
    where: { accessCodeDigest: studentDigest },
    update: {
      name: SEED_STUDENT_NAME,
      normalizedName: normalizeName(SEED_STUDENT_NAME),
      email: null,
      role: "STUDENT",
    },
    create: {
      name: SEED_STUDENT_NAME,
      normalizedName: normalizeName(SEED_STUDENT_NAME),
      email: null,
      role: "STUDENT",
      accessCodeDigest: studentDigest,
    },
  });

  await prisma.teacherStudent.upsert({
    where: {
      teacherId_studentId: {
        teacherId: teacher.id,
        studentId: student.id,
      },
    },
    update: {
      status: "APPROVED",
    },
    create: {
      teacherId: teacher.id,
      studentId: student.id,
      status: "APPROVED",
      createdBy: "TEACHER",
    },
  });

  console.log("Seeded TuitionLMS Phase 1 fixtures:");
  console.log(
    `  Teacher: ${teacher.name} (${teacher.email}, code: ${teacher.teacherCode})`,
  );
  console.log(
    `  Student: ${student.name} (email: null, accessCode: ${SEED_STUDENT_ACCESS_CODE})`,
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
