import {
  ClassroomSchema,
  type Classroom,
} from "@/lib/types/classroom";
import { getDatabase } from "@/lib/db/database";

export async function saveClassroom(
  classroom: Classroom,
): Promise<Classroom> {
  const parsed = ClassroomSchema.parse(classroom);
  await getDatabase().classrooms.put(parsed);
  return parsed;
}

export async function getClassroom(id: string): Promise<Classroom | null> {
  const raw = await getDatabase().classrooms.get(id);
  if (!raw) return null;

  const parsed = ClassroomSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("课堂数据未通过 Schema 校验，可能已损坏");
  }
  return parsed.data;
}

export async function listRecentClassrooms(
  limit = 5,
): Promise<Classroom[]> {
  const rows = await getDatabase()
    .classrooms.orderBy("updatedAt")
    .reverse()
    .limit(limit)
    .toArray();

  return rows.flatMap((row) => {
    const parsed = ClassroomSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}
