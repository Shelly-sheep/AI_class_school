import type { LanguageModelUsage } from "ai";

import { TokenUsageSchema, type TokenUsage } from "@/lib/types/usage";

/** 把 AI SDK 的 usage 转成可序列化、可持久化的结构 */
export function toTokenUsage(
  usage: LanguageModelUsage | undefined,
): TokenUsage | undefined {
  if (!usage) return undefined;

  const inputTokens = Math.max(0, usage.inputTokens ?? 0);
  const outputTokens = Math.max(0, usage.outputTokens ?? 0);
  const totalTokens = Math.max(
    0,
    usage.totalTokens ?? inputTokens + outputTokens,
  );

  return TokenUsageSchema.parse({
    inputTokens,
    outputTokens,
    totalTokens,
    calls: 1,
  });
}

export function addTokenUsage(
  ...items: Array<TokenUsage | undefined>
): TokenUsage | undefined {
  const valid = items.filter((item): item is TokenUsage => Boolean(item));
  if (valid.length === 0) return undefined;

  return {
    inputTokens: valid.reduce((sum, item) => sum + item.inputTokens, 0),
    outputTokens: valid.reduce((sum, item) => sum + item.outputTokens, 0),
    totalTokens: valid.reduce((sum, item) => sum + item.totalTokens, 0),
    calls: valid.reduce((sum, item) => sum + item.calls, 0),
  };
}
