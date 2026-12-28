import Dexie, { type EntityTable } from "dexie";

import type { Classroom } from "@/lib/types/classroom";
import type { UsageRecord } from "@/lib/types/usage";

class AIClassroomDatabase extends Dexie {
  classrooms!: EntityTable<Classroom, "id">;
  usage!: EntityTable<UsageRecord, "id">;

  constructor() {
    super("aiclassroom");
    this.version(1).stores({
      classrooms: "id, updatedAt, createdAt",
    });
    this.version(2).stores({
      classrooms: "id, updatedAt, createdAt",
      usage: "id, createdAt, task, modelId",
    });
  }
}

let database: AIClassroomDatabase | null = null;

/** Dexie 只能在浏览器创建；调用方必须保证在客户端执行 */
export function getDatabase(): AIClassroomDatabase {
  if (typeof window === "undefined") {
    throw new Error("Dexie 只能在浏览器中使用");
  }
  database ??= new AIClassroomDatabase();
  return database;
}
