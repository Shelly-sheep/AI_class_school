import { z } from "zod";

import { RoleSchema } from "@/lib/types/classroom";
import { ApiErrorSchema } from "@/lib/types/settings";
import { TokenUsageSchema } from "@/lib/types/usage";

export const ChatMessageSchema = z.object({
  id: z.string().min(1),
  /** user / system 为内部保留值，其余必须是课堂角色 id */
  roleId: z.string().min(1),
  content: z.string().min(1).max(1_000),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const ChatRequestSchema = z.object({
  topic: z.string().min(5).max(500),
  modelId: z.string().min(3).max(150),
  apiKey: z.string().max(500).optional(),
  roles: z.array(RoleSchema).min(3).max(5),
  sectionTitle: z.string().min(1).max(60).optional(),
  sectionSummary: z.string().min(1).max(200).optional(),
  history: z.array(ChatMessageSchema).max(20).default([]),
  question: z.string().min(1).max(500),
});
export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export const ChatDataSchema = z.object({
  message: ChatMessageSchema,
  usage: TokenUsageSchema.optional(),
});
export type ChatData = z.infer<typeof ChatDataSchema>;

export const ChatResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), data: ChatDataSchema }),
  z.object({ ok: z.literal(false), error: ApiErrorSchema }),
]);
export type ChatResponse = z.infer<typeof ChatResponseSchema>;

export const DiscussionRequestSchema = z.object({
  topic: z.string().min(5).max(500),
  modelId: z.string().min(3).max(150),
  apiKey: z.string().max(500).optional(),
  roles: z.array(RoleSchema).min(3).max(5),
  sectionId: z.string().min(1),
  sectionTitle: z.string().min(1).max(60),
  sectionSummary: z.string().min(1).max(200),
  /** 1 轮 = teacher + student 一次往返 */
  maxRounds: z.number().int().min(1).max(5).default(5),
});
export type DiscussionRequest = z.infer<typeof DiscussionRequestSchema>;

export const DiscussionStopReasonSchema = z.enum([
  "max_rounds",
  "provider_error",
  "empty_reply",
]);
export type DiscussionStopReason = z.infer<
  typeof DiscussionStopReasonSchema
>;

export const DiscussionDataSchema = z.object({
  messages: z.array(ChatMessageSchema),
  degraded: z.boolean(),
  stopReason: DiscussionStopReasonSchema,
  /** 供应商错误码，仅用于 UI 内联提示，不含密钥 */
  errorCode: z.string().optional(),
  usage: TokenUsageSchema.optional(),
});
export type DiscussionData = z.infer<typeof DiscussionDataSchema>;

export const DiscussionResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), data: DiscussionDataSchema }),
  z.object({ ok: z.literal(false), error: ApiErrorSchema }),
]);
export type DiscussionResponse = z.infer<typeof DiscussionResponseSchema>;
