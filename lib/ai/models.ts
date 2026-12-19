import {
  ProviderIdSchema,
  type ModelInfo,
  type ProviderId,
} from "@/lib/types/settings";

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  deepseek: "DeepSeek",
  qwen: "通义千问 Qwen",
};

export const MODELS: ModelInfo[] = [
  {
    id: "deepseek/deepseek-chat",
    label: "DeepSeek Chat",
    provider: "deepseek",
    description: "通用对话，性价比高",
  },
  {
    id: "deepseek/deepseek-reasoner",
    label: "DeepSeek Reasoner",
    provider: "deepseek",
    description: "深度推理，速度较慢",
  },
  {
    id: "qwen/qwen-plus",
    label: "Qwen Plus",
    provider: "qwen",
    description: "通义千问通用模型",
  },
  {
    id: "qwen/qwen-turbo",
    label: "Qwen Turbo",
    provider: "qwen",
    description: "低延迟，适合快速验证",
  },
  {
    id: "qwen/qwen-max",
    label: "Qwen Max",
    provider: "qwen",
    description: "能力更强，成本更高",
  },
  {
    id: "openai/gpt-4o-mini",
    label: "GPT-4o mini",
    provider: "openai",
    description: "轻量、稳定",
  },
  {
    id: "openai/gpt-4o",
    label: "GPT-4o",
    provider: "openai",
    description: "综合能力强",
  },
  {
    id: "anthropic/claude-sonnet-4-5",
    label: "Claude Sonnet 4.5",
    provider: "anthropic",
    description: "长文本与结构化输出表现好",
  },
  {
    id: "anthropic/claude-haiku-4-5",
    label: "Claude Haiku 4.5",
    provider: "anthropic",
    description: "低延迟轻量模型",
  },
  {
    id: "google/gemini-2.5-flash",
    label: "Gemini 2.5 Flash",
    provider: "google",
    description: "响应快，适合生成任务",
  },
  {
    id: "google/gemini-2.5-pro",
    label: "Gemini 2.5 Pro",
    provider: "google",
    description: "综合能力更强",
  },
];

export const FALLBACK_MODEL_ID = "deepseek/deepseek-chat";

export function getProviderFromModelId(modelId: string): ProviderId {
  const provider = modelId.split("/")[0];
  const found = MODELS.find((model) => model.provider === provider);
  if (!found) {
    throw new Error(`未知的模型供应商标识：${modelId}`);
  }
  return found.provider;
}

/** 宽松解析：已知供应商即可，允许目录外的新模型名 */
export function resolveProviderId(modelId: string): ProviderId | null {
  const parsed = ProviderIdSchema.safeParse(modelId.split("/")[0]);
  return parsed.success ? parsed.data : null;
}

export function getModelsByProvider(provider: ProviderId): ModelInfo[] {
  return MODELS.filter((model) => model.provider === provider);
}

export function getDefaultModelForProvider(provider: ProviderId): string {
  return getModelsByProvider(provider)[0]?.id ?? FALLBACK_MODEL_ID;
}

export function isKnownModelId(modelId: string): boolean {
  return MODELS.some((model) => model.id === modelId);
}
