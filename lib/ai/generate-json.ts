import {
  NoObjectGeneratedError,
  generateObject,
  generateText,
  type LanguageModel,
} from "ai";
import type { z } from "zod";

import { parseJsonWithRepair } from "@/lib/ai/json";

export interface GenerateJsonOptions<T> {
  model: LanguageModel;
  schema: z.ZodType<T>;
  schemaName: string;
  schemaDescription?: string;
  system: string;
  prompt: string;
  abortSignal?: AbortSignal;
  temperature?: number;
}

/**
 * 结构化生成双路径：
 * 1. generateObject + Zod（首选）
 * 2. 结构化失败时 generateText + JSON 修复 + Zod 校验（降级）
 */
export async function generateJson<T>({
  model,
  schema,
  schemaName,
  schemaDescription,
  system,
  prompt,
  abortSignal,
  temperature = 0.4,
}: GenerateJsonOptions<T>): Promise<T> {
  try {
    const { object } = await generateObject({
      model,
      schema,
      schemaName,
      schemaDescription,
      system,
      prompt,
      temperature,
      abortSignal,
    });
    return schema.parse(object);
  } catch (error) {
    if (!(error instanceof NoObjectGeneratedError)) {
      throw error;
    }

    const { text } = await generateText({
      model,
      system,
      prompt: `${prompt}\n\n只输出一个合法 JSON 对象，不要代码围栏，不要解释。`,
      temperature: 0,
      abortSignal,
    });

    const repaired = parseJsonWithRepair(text, schema);
    if (!repaired.success) {
      throw error;
    }

    return repaired.data;
  }
}
