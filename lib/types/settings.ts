import { z } from "zod";

import { TtsProviderSchema } from "@/lib/types/tts";

/** 支持的 LLM 供应商；modelId 格式统一为 provider/model-name */
export const ProviderIdSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "deepseek",
  "qwen",
]);
export type ProviderId = z.infer<typeof ProviderIdSchema>;

export const ThemeSchema = z.enum(["light", "dark", "system"]);
export type Theme = z.infer<typeof ThemeSchema>;

export const LanguageSchema = z.enum(["zh", "en"]);
export type Language = z.infer<typeof LanguageSchema>;

export const ApiKeysSchema = z.partialRecord(ProviderIdSchema, z.string());
export type ApiKeys = z.infer<typeof ApiKeysSchema>;

export const SettingsSchema = z.object({
  apiKeys: ApiKeysSchema.default({}),
  modelId: z.string().min(1),
  language: LanguageSchema.default("zh"),
  ttsEnabled: z.boolean().default(true),
  ttsProvider: TtsProviderSchema.default("openai"),
  ttsVoice: z.string().min(1).max(100).default("alloy"),
});
export type Settings = z.infer<typeof SettingsSchema>;

/* ------------------------------- 设置面板 ------------------------------- */

export const ApiErrorSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const VerifyModelRequestSchema = z.object({
  modelId: z.string().min(3).max(150),
  /** 仅用于本次请求，不落库、不写日志；为空时回退到服务端环境变量 */
  apiKey: z.string().max(500).optional(),
});
export type VerifyModelRequest = z.infer<typeof VerifyModelRequestSchema>;

export const VerifyModelDataSchema = z.object({
  modelId: z.string(),
  message: z.string(),
  latencyMs: z.number().int().min(0),
});
export type VerifyModelData = z.infer<typeof VerifyModelDataSchema>;

export const ModelInfoSchema = z.object({
  id: z.string().min(3),
  label: z.string().min(1),
  provider: ProviderIdSchema,
  description: z.string().optional(),
});
export type ModelInfo = z.infer<typeof ModelInfoSchema>;

export const ModelListDataSchema = z.object({
  models: z.array(ModelInfoSchema),
  defaultModelId: z.string().min(3),
});
export type ModelListData = z.infer<typeof ModelListDataSchema>;

/* -------------------------------- 接口响应 -------------------------------- */

export const VerifyModelResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), data: VerifyModelDataSchema }),
  z.object({ ok: z.literal(false), error: ApiErrorSchema }),
]);
export type VerifyModelResponse = z.infer<typeof VerifyModelResponseSchema>;

export const ModelListResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), data: ModelListDataSchema }),
  z.object({ ok: z.literal(false), error: ApiErrorSchema }),
]);
export type ModelListResponse = z.infer<typeof ModelListResponseSchema>;
