import { nanoid } from "nanoid";

import { estimateCostUsd } from "@/lib/ai/pricing";
import { getDatabase } from "@/lib/db/database";
import {
  UsageRecordSchema,
  type TokenUsage,
  type UsageRecord,
  type UsageTask,
} from "@/lib/types/usage";

export interface RecordUsageInput {
  task: UsageTask;
  modelId: string;
  usage: TokenUsage;
  label?: string;
  classroomId?: string;
  sectionId?: string;
}

/** 记录一次成功的模型调用；无法统计的用量直接忽略 */
export async function recordUsage(
  input: RecordUsageInput,
): Promise<UsageRecord | null> {
  if (input.usage.totalTokens <= 0 && input.usage.calls <= 0) return null;

  const record = UsageRecordSchema.parse({
    id: nanoid(12),
    createdAt: new Date().toISOString(),
    modelId: input.modelId,
    task: input.task,
    inputTokens: input.usage.inputTokens,
    outputTokens: input.usage.outputTokens,
    totalTokens: input.usage.totalTokens,
    calls: Math.max(1, input.usage.calls),
    costUsd: estimateCostUsd(input.modelId, input.usage),
    ...(input.label ? { label: input.label.slice(0, 200) } : {}),
    ...(input.classroomId ? { classroomId: input.classroomId } : {}),
    ...(input.sectionId ? { sectionId: input.sectionId } : {}),
  });

  await getDatabase().usage.put(record);
  return record;
}

export async function listUsage(limit = 200): Promise<UsageRecord[]> {
  const rows = await getDatabase()
    .usage.orderBy("createdAt")
    .reverse()
    .limit(limit)
    .toArray();

  return rows.flatMap((row) => {
    const parsed = UsageRecordSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}

export async function clearUsage(): Promise<void> {
  await getDatabase().usage.clear();
}
