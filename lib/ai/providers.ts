import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

import { ModelConfigError } from "@/lib/ai/errors";
import { ProviderIdSchema, type ProviderId } from "@/lib/types/settings";

const PROVIDER_ENV_KEYS: Record<ProviderId, string[]> = {
  openai: ["OPENAI_API_KEY"],
  anthropic: ["ANTHROPIC_API_KEY"],
  google: ["GOOGLE_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY"],
  deepseek: ["DEEPSEEK_API_KEY"],
  qwen: ["DASHSCOPE_API_KEY", "QWEN_API_KEY"],
};

/** OpenAI 兼容协议供应商的 baseURL */
const COMPATIBLE_BASE_URLS: Partial<Record<ProviderId, string>> = {
  deepseek: "https://api.deepseek.com/v1",
  qwen: "https://dashscope.aliyuncs.com/compatible-mode/v1",
};

export interface GetModelOptions {
  /** 格式：provider/model-name */
  modelId: string;
  /** 客户端当次传入，不落库；为空时回退到服务端环境变量 */
  apiKey?: string;
}

export function parseModelId(modelId: string): {
  provider: ProviderId;
  modelName: string;
} {
  const slashIndex = modelId.indexOf("/");
  if (slashIndex <= 0 || slashIndex === modelId.length - 1) {
    throw new ModelConfigError(
      "INVALID_MODEL_ID",
      "modelId 格式必须为 provider/model-name",
    );
  }

  const provider = modelId.slice(0, slashIndex);
  const modelName = modelId.slice(slashIndex + 1);
  const parsedProvider = ProviderIdSchema.safeParse(provider);
  if (!parsedProvider.success) {
    throw new ModelConfigError(
      "UNKNOWN_PROVIDER",
      `不支持的供应商：${provider}`,
    );
  }

  return { provider: parsedProvider.data, modelName };
}

function resolveApiKey(provider: ProviderId, apiKey?: string): string {
  const provided = apiKey?.trim();
  if (provided) return provided;

  for (const envName of PROVIDER_ENV_KEYS[provider]) {
    const value = process.env[envName]?.trim();
    if (value) return value;
  }

  throw new ModelConfigError(
    "MISSING_API_KEY",
    `未配置 ${provider} 的 API Key，请在设置面板填写或写入 .env.local`,
  );
}

/**
 * 把 provider/model-name 转成 AI SDK 模型实例。
 * 找不到供应商或缺少 Key 时直接 throw，不做静默 fallback。
 */
export function getModel({
  modelId,
  apiKey,
}: GetModelOptions): LanguageModel {
  const { provider, modelName } = parseModelId(modelId);
  const resolvedKey = resolveApiKey(provider, apiKey);

  switch (provider) {
    case "openai": {
      const baseURL = process.env.OPENAI_BASE_URL?.trim();
      return createOpenAI({
        apiKey: resolvedKey,
        ...(baseURL ? { baseURL } : {}),
      })(modelName);
    }
    case "anthropic":
      return createAnthropic({ apiKey: resolvedKey })(modelName);
    case "google":
      return createGoogle({ apiKey: resolvedKey })(modelName);
    case "deepseek":
    case "qwen":
      return createOpenAI({
        apiKey: resolvedKey,
        baseURL: COMPATIBLE_BASE_URLS[provider],
        name: provider,
      })(modelName);
  }
}
