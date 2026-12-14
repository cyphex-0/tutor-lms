import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import {
  ForbiddenError,
  requireStudent,
  requireTeacher,
} from "@/server/dal/auth-guards";
import {
  type AllowedProofMimeType,
  formatUtcDateString,
  MAX_PROOFS_PER_ITEM,
  parseUtcDateString,
} from "@/server/validators/checklists";

export interface ProofImageRecord {
  id: string;
  checklistItemId: string;
  objectKey: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: Date;
}

export interface ChecklistItemRecord {
  id: string;
  checklistId: string;
  title: string;
  description: string | null;
  sortOrder: number;
  isCompleted: boolean;
  completedAt: Date | null;
  teacherReviewed: boolean;
  teacherFeedback: string | null;
  createdAt: Date;
  proofImages: ProofImageRecord[];
}

export interface DailyChecklistRecord {
  id: string;
  teacherId: string;
  studentId: string;
  subjectId: string;
  date: string; // YYYY-MM-DD
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  student: {
    id: string;
    name: string;
  };
  teacher: {
    id: string;
    name: string;
    teacherCode: string | null;
  };
  subject: {
    id: string;
    name: string;
    colorHex: string;
  };
  items: ChecklistItemRecord[];
}

const checklistSelect = {
  id: true,
  teacherId: true,
  studentId: true,
  subjectId: true,
  date: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
  student: {
    select: {
      id: true,
      name: true,
    },
  },
  teacher: {
    select: {
      id: true,
      name: true,
      teacherCode: true,
    },
  },
  subject: {
    select: {
      id: true,
      name: true,
      colorHex: true,
    },
  },
  items: {
    orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }],
    select: {
      id: true,
      checklistId: true,
      title: true,
      description: true,
      sortOrder: true,
      isCompleted: true,
      completedAt: true,
      teacherReviewed: true,
      teacherFeedback: true,
      createdAt: true,
      proofImages: {
        orderBy: [{ uploadedAt: "asc" as const }],
        select: {
          id: true,
          checklistItemId: true,
          objectKey: true,
          url: true,
          mimeType: true,
          sizeBytes: true,
          uploadedAt: true,
        },
      },
    },
  },
};

function mapChecklistRecord(
  row: Omit<DailyChecklistRecord, "date"> & { date: Date },
): DailyChecklistRecord {
  return {
    ...row,
    date: formatUtcDateString(row.date),
  };
}

/**
 * Lists daily checklists owned by the authenticated teacher for a given `YYYY-MM-DD` date,
 * optionally filtered by `studentId` and/or `subjectId`.
 */
export const getTeacherChecklists = cache(
  async (filters: {
    date: string;
    studentId?: string;
    subjectId?: string;
  }): Promise<DailyChecklistRecord[]> => {
    const { teacherId } = await requireTeacher();
    const parsedDate = parseUtcDateString(filters.date);
    if (!parsedDate) {
      return [];
    }

    const rows = await prisma.dailyChecklist.findMany({
      where: {
        teacherId,
        date: parsedDate,
        ...(filters.studentId ? { studentId: filters.studentId } : {}),
        ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
      },
      orderBy: [{ student: { name: "asc" } }, { subject: { name: "asc" } }],
      select: checklistSelect,
    });

    return rows.map(mapChecklistRecord);
  },
);

/**
 * Lists daily checklists for the authenticated student on a given `YYYY-MM-DD` date,
 * strictly scoped to teachers with an `APPROVED` `TeacherStudent` link.
 */
export const getStudentChecklists = cache(
  async (filters: {
    date: string;
    teacherId?: string;
  }): Promise<DailyChecklistRecord[]> => {
    const { studentId } = await requireStudent();
    const parsedDate = parseUtcDateString(filters.date);
    if (!parsedDate) {
      return [];
    }

    const rows = await prisma.dailyChecklist.findMany({
      where: {
        studentId,
        date: parsedDate,
        ...(filters.teacherId ? { teacherId: filters.teacherId } : {}),
        teacher: {
          teacherLinks: {
            some: {
              studentId,
              status: "APPROVED",
            },
          },
        },
      },
      orderBy: [{ subject: { name: "asc" } }],
      select: checklistSelect,
    });

    return rows.map(mapChecklistRecord);
  },
);

/**
 * Teacher mutation: creates or updates a `DailyChecklist` for `(teacherId, studentId, subjectId, date)`.
 * Preserves `isCompleted`, `completedAt`, `teacherReviewed`, `teacherFeedback`, and `proofImages`
 * for unchanged existing item IDs, and optionally appends unfinished items from `copyUnfinishedFromDate`.
 */
export async function upsertDailyChecklistForTeacher(
  teacherId: string,
  input: {
    studentId: string;
    subjectId: string;
    date: Date;
    notes: string | null;
    items: Array<{
      id?: string;
      title: string;
      description?: string | null;
    }>;
    copyUnfinishedFromDate?: Date | null;
  },
): Promise<{
  checklist: DailyChecklistRecord;
  orphanedProofKeys: string[];
}> {
  return prisma.$transaction(async (tx) => {
    const [link, subject, previousChecklist] = await Promise.all([
      tx.teacherStudent.findFirst({
        where: {
          teacherId,
          studentId: input.studentId,
          status: "APPROVED",
        },
        select: { id: true },
      }),
      tx.subject.findFirst({
        where: {
          id: input.subjectId,
          teacherId,
        },
        select: { id: true },
      }),
      input.copyUnfinishedFromDate
        ? tx.dailyChecklist.findUnique({
            where: {
              teacherId_studentId_subjectId_date: {
                teacherId,
                studentId: input.studentId,
                subjectId: input.subjectId,
                date: input.copyUnfinishedFromDate,
              },
            },
            select: {
              items: {
                where: { isCompleted: false },
                orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
                select: {
                  title: true,
                  description: true,
                },
              },
            },
          })
        : Promise.resolve(null),
    ]);

    if (!link) {
      throw new ForbiddenError("Student is not approved for this teacher");
    }
    if (!subject) {
      throw new ForbiddenError("Subject does not belong to this teacher");
    }

    const assignedSubject = await tx.studentSubject.findUnique({
      where: {
        teacherStudentId_subjectId: {
          teacherStudentId: link.id,
          subjectId: input.subjectId,
        },
      },
      select: { id: true },
    });

    if (!assignedSubject) {
      throw new ForbiddenError("Subject is not assigned to this student");
    }

    const checklist = await tx.dailyChecklist.upsert({
      where: {
        teacherId_studentId_subjectId_date: {
          teacherId,
          studentId: input.studentId,
          subjectId: input.subjectId,
          date: input.date,
        },
      },
      create: {
        teacherId,
        studentId: input.studentId,
        subjectId: input.subjectId,
        date: input.date,
        notes: input.notes,
      },
      update: {
        notes: input.notes,
      },
      select: { id: true },
    });

    const existingItems = await tx.checklistItem.findMany({
      where: { checklistId: checklist.id },
      select: {
        id: true,
        proofImages: {
          select: { objectKey: true },
        },
      },
    });

    const existingItemMap = new Map(existingItems.map((item) => [item.id, item]));

    const copiedItems = (previousChecklist?.items ?? []).map((item) => ({
      title: item.title,
      description: item.description,
    }));

    const mergedItems: Array<{
      id?: string;
      title: string;
      description?: string | null;
    }> = [...input.items, ...copiedItems].slice(0, 50);

    const keptIds = new Set(
      mergedItems
        .map((item) => item.id)
        .filter((id): id is string => Boolean(id && existingItemMap.has(id))),
    );

    const orphanedProofKeys: string[] = [];
    for (const existing of existingItems) {
      if (!keptIds.has(existing.id)) {
        for (const proof of existing.proofImages) {
          orphanedProofKeys.push(proof.objectKey);
        }
      }
    }

    await tx.checklistItem.deleteMany({
      where: {
        checklistId: checklist.id,
        ...(keptIds.size > 0 ? { id: { notIn: Array.from(keptIds) } } : {}),
      },
    });

    const updatePromises: Promise<unknown>[] = [];
    const itemsToCreate: Array<{
      checklistId: string;
      title: string;
      description: string | null;
      sortOrder: number;
    }> = [];

    mergedItems.forEach((item, index) => {
      const normalizedDescription = item.description?.trim() || null;
      if (item.id && keptIds.has(item.id)) {
        updatePromises.push(
          tx.checklistItem.update({
            where: { id: item.id },
            data: {
              title: item.title,
              description: normalizedDescription,
              sortOrder: index,
            },
          }),
        );
      } else {
        itemsToCreate.push({
          checklistId: checklist.id,
          title: item.title,
          description: normalizedDescription,
          sortOrder: index,
        });
      }
    });

    if (itemsToCreate.length > 0) {
      updatePromises.push(
        tx.checklistItem.createMany({
          data: itemsToCreate,
        }),
      );
    }

    await Promise.all(updatePromises);

    const updated = await tx.dailyChecklist.findUniqueOrThrow({
      where: { id: checklist.id },
      select: checklistSelect,
    });

    return {
      checklist: mapChecklistRecord(updated),
      orphanedProofKeys,
    };
  });
}

/**
 * Student mutation: toggles `isCompleted` on a checklist item owned by `studentId`
 * under an `APPROVED` teacher link. Returns `null` if the item does not exist.
 */
export async function toggleChecklistItemForStudent(
  studentId: string,
  itemId: string,
  isCompleted: boolean,
): Promise<{
  id: string;
  checklistId: string;
  isCompleted: boolean;
  completedAt: Date | null;
} | null> {
  const item = await prisma.checklistItem.findUnique({
    where: { id: itemId },
    select: {
      id: true,
      checklist: {
        select: {
          studentId: true,
          teacherId: true,
        },
      },
    },
  });

  if (!item) {
    return null;
  }

  if (item.checklist.studentId !== studentId) {
    throw new ForbiddenError("You do not have permission to update this task");
  }

  const approvedLink = await prisma.teacherStudent.findFirst({
    where: {
      teacherId: item.checklist.teacherId,
      studentId,
      status: "APPROVED",
    },
    select: { id: true },
  });

  if (!approvedLink) {
    throw new ForbiddenError("Your link with this teacher is not approved");
  }

  return prisma.checklistItem.update({
    where: {
      id: itemId,
      checklist: {
        studentId,
      },
    },
    data: {
      isCompleted,
      completedAt: isCompleted ? new Date() : null,
    },
    select: {
      id: true,
      checklistId: true,
      isCompleted: true,
      completedAt: true,
    },
  });
}

/**
 * Teacher mutation: marks a checklist item as reviewed and sets optional feedback.
 * Returns `null` if the item does not exist.
 */
export async function reviewChecklistItemForTeacher(
  teacherId: string,
  itemId: string,
  data: {
    teacherReviewed: boolean;
    teacherFeedback: string | null;
  },
): Promise<{
  id: string;
  checklistId: string;
  teacherReviewed: boolean;
  teacherFeedback: string | null;
} | null> {
  const item = await prisma.checklistItem.findUnique({
    where: { id: itemId },
    select: {
      id: true,
      checklist: {
        select: {
          teacherId: true,
        },
      },
    },
  });

  if (!item) {
    return null;
  }

  if (item.checklist.teacherId !== teacherId) {
    throw new ForbiddenError("You do not have permission to review this task");
  }

  return prisma.checklistItem.update({
    where: {
      id: itemId,
      checklist: {
        teacherId,
      },
    },
    data: {
      teacherReviewed: data.teacherReviewed,
      teacherFeedback: data.teacherFeedback,
    },
    select: {
      id: true,
      checklistId: true,
      teacherReviewed: true,
      teacherFeedback: true,
    },
  });
}

/**
 * Verifies a `ChecklistItem` belongs to `studentId` and its `TeacherStudent` link is `APPROVED`.
 * Returns `null` if the item does not exist, or throws `ForbiddenError` on ownership/link mismatch.
 */
export async function getOwnedChecklistItemForProofUpload(
  studentId: string,
  checklistItemId: string,
): Promise<{
  checklistItemId: string;
  checklistId: string;
  teacherId: string;
  proofCount: number;
} | null> {
  const item = await prisma.checklistItem.findUnique({
    where: { id: checklistItemId },
    select: {
      id: true,
      checklistId: true,
      checklist: {
        select: {
          teacherId: true,
          studentId: true,
        },
      },
      _count: {
        select: {
          proofImages: true,
        },
      },
    },
  });

  if (!item) {
    return null;
  }

  if (item.checklist.studentId !== studentId) {
    throw new ForbiddenError(
      "You do not have permission to upload proof for this task",
    );
  }

  const approvedLink = await prisma.teacherStudent.findFirst({
    where: {
      teacherId: item.checklist.teacherId,
      studentId,
      status: "APPROVED",
    },
    select: { id: true },
  });

  if (!approvedLink) {
    throw new ForbiddenError("Your link with this teacher is not approved");
  }

  return {
    checklistItemId: item.id,
    checklistId: item.checklistId,
    teacherId: item.checklist.teacherId,
    proofCount: item._count.proofImages,
  };
}

/**
 * Atomically records a confirmed proof upload in PostgreSQL while enforcing the max-5-proofs cap.
 */
export async function createProofImageRecord(input: {
  checklistItemId: string;
  objectKey: string;
  url: string;
  mimeType: AllowedProofMimeType;
  sizeBytes: number;
}): Promise<ProofImageRecord> {
  return prisma.$transaction(async (tx) => {
    const existingCount = await tx.taskProofImage.count({
      where: { checklistItemId: input.checklistItemId },
    });

    if (existingCount >= MAX_PROOFS_PER_ITEM) {
      throw new Error("PROOF_LIMIT_EXCEEDED");
    }

    return tx.taskProofImage.create({
      data: {
        checklistItemId: input.checklistItemId,
        objectKey: input.objectKey,
        url: input.url,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
      },
      select: {
        id: true,
        checklistItemId: true,
        objectKey: true,
        url: true,
        mimeType: true,
        sizeBytes: true,
        uploadedAt: true,
      },
    });
  });
}

/**
 * Verifies a `TaskProofImage` belongs to `studentId` and returns its ID and R2 `objectKey`.
 * Returns `null` if not found, or throws `ForbiddenError` if owned by another student.
 */
export async function getOwnedProofImageForStudent(
  studentId: string,
  proofImageId: string,
): Promise<{ id: string; objectKey: string } | null> {
  const proof = await prisma.taskProofImage.findUnique({
    where: { id: proofImageId },
    select: {
      id: true,
      objectKey: true,
      checklistItem: {
        select: {
          checklist: {
            select: {
              studentId: true,
            },
          },
        },
      },
    },
  });

  if (!proof) {
    return null;
  }

  if (proof.checklistItem.checklist.studentId !== studentId) {
    throw new ForbiddenError(
      "You do not have permission to delete this proof photo",
    );
  }

  return {
    id: proof.id,
    objectKey: proof.objectKey,
  };
}

/**
 * Deletes a `TaskProofImage` row by ID.
 */
export async function deleteProofImageRecord(
  proofImageId: string,
): Promise<void> {
  await prisma.taskProofImage.delete({
    where: { id: proofImageId },
  });
}
