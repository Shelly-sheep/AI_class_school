import { z } from "zod";

/** LLM 调用场景 */
export const UsageTaskSchema = z.enum([
  "roles",
  "outline",
  "actions",
  "chat",
  "discussion",
]);
export type UsageTask = z.infer<typeof UsageTaskSchema>;

export const USAGE_TASK_LABELS: Record<UsageTask, string> = {
  roles: "角色生成",
  outline: "大纲生成",
  actions: "章节场景",
  chat: "课堂问答",
  discussion: "多角色讨论",
};

/** 一次或多次模型调用聚合后的 token 用量 */
export const TokenUsageSchema = z.object({
  inputTokens: z.number().int().min(0).default(0),
  outputTokens: z.number().int().min(0).default(0),
  totalTokens: z.number().int().min(0).default(0),
  calls: z.number().int().min(0).default(1),
});
export type TokenUsage = z.infer<typeof TokenUsageSchema>;

/** 持久化到 IndexedDB 的单条用量记录 */
export const UsageRecordSchema = z.object({
  id: z.string().min(1).max(64),
  createdAt: z.string().min(1),
  modelId: z.string().min(1).max(150),
  task: UsageTaskSchema,
  inputTokens: z.number().int().min(0),
  outputTokens: z.number().int().min(0),
  totalTokens: z.number().int().min(0),
  calls: z.number().int().min(1),
  /** 按公开价格估算，单位 USD */
  costUsd: z.number().min(0),
  label: z.string().max(200).optional(),
  classroomId: z.string().max(64).optional(),
  sectionId: z.string().max(128).optional(),
});
export type UsageRecord = z.infer<typeof UsageRecordSchema>;
