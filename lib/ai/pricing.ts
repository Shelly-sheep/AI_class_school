import type { TokenUsage } from "@/lib/types/usage";

export interface ModelPricing {
  /** USD / 1M input tokens */
  inputPerMTok: number;
  /** USD / 1M output tokens */
  outputPerMTok: number;
}

/**
 * 公开标价参考值（USD / 1M tokens）。
 * 供应商会调整价格，这里只用于估算；可在本文件统一维护。
 */
export const MODEL_PRICING: Record<string, ModelPricing> = {
  "deepseek/deepseek-chat": { inputPerMTok: 0.27, outputPerMTok: 1.1 },
  "deepseek/deepseek-reasoner": { inputPerMTok: 0.55, outputPerMTok: 2.19 },
  "qwen/qwen-turbo": { inputPerMTok: 0.05, outputPerMTok: 0.2 },
  "qwen/qwen-plus": { inputPerMTok: 0.4, outputPerMTok: 1.2 },
  "qwen/qwen-max": { inputPerMTok: 1.6, outputPerMTok: 6.4 },
  "openai/gpt-4o-mini": { inputPerMTok: 0.15, outputPerMTok: 0.6 },
  "openai/gpt-4o": { inputPerMTok: 2.5, outputPerMTok: 10 },
  "anthropic/claude-sonnet-4-5": { inputPerMTok: 3, outputPerMTok: 15 },
  "anthropic/claude-haiku-4-5": { inputPerMTok: 1, outputPerMTok: 5 },
  "google/gemini-2.5-flash": { inputPerMTok: 0.3, outputPerMTok: 2.5 },
  "google/gemini-2.5-pro": { inputPerMTok: 1.25, outputPerMTok: 10 },
};

/** 支持 `provider/model-日期后缀` 的宽松匹配 */
export function getModelPricing(modelId: string): ModelPricing | null {
  const normalized = modelId.trim().toLowerCase();
  if (!normalized) return null;

  for (const [key, pricing] of Object.entries(MODEL_PRICING)) {
    if (normalized === key || normalized.startsWith(`${key}-`)) {
      return pricing;
    }
  }
  return null;
}

export function isPricingKnown(modelId: string): boolean {
  return getModelPricing(modelId) !== null;
}

/** 按 input/output token 估算费用；未知模型返回 0 */
export function estimateCostUsd(modelId: string, usage: TokenUsage): number {
  const pricing = getModelPricing(modelId);
  if (!pricing) return 0;

  const cost =
    (usage.inputTokens / 1_000_000) * pricing.inputPerMTok +
    (usage.outputTokens / 1_000_000) * pricing.outputPerMTok;
  return Math.round(cost * 1e8) / 1e8;
}
