import { z } from "zod";

export const TtsProviderSchema = z.enum(["openai", "indextts"]);
export type TtsProvider = z.infer<typeof TtsProviderSchema>;

export const TtsRequestSchema = z.object({
  text: z.string().min(1).max(1_000),
  provider: TtsProviderSchema.default("openai"),
  voice: z.string().min(1).max(100).default("alloy"),
  /** 仅用于本次请求，不落库、不写日志；为空时回退服务端环境变量 */
  apiKey: z.string().max(500).optional(),
});
export type TtsRequest = z.infer<typeof TtsRequestSchema>;
