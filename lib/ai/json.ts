import type { z } from "zod";

export interface JsonRepairResult {
  text: string;
  repairs: string[];
}

export type JsonParseResult<T> =
  | { success: true; data: T; repairs: string[] }
  | {
      success: false;
      stage: "syntax" | "schema";
      message: string;
      text: string;
      repairs: string[];
      issues?: z.ZodError["issues"];
    };

/**
 * 对 LLM 原始文本做保守修复：
 * 去代码围栏、去前后说明、替换中文引号、删除尾逗号。
 * 修复后仍由 Zod 做最终校验，工具本身不猜测缺失字段。
 */
export function repairJsonText(raw: string): JsonRepairResult {
  const repairs: string[] = [];
  let text = raw.replace(/^\uFEFF/, "").trim();

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    text = fenced[1].trim();
    repairs.push("strip-code-fence");
  }

  const withStraightQuotes = text
    .replace(/[“”„]/g, '"')
    .replace(/[‘’]/g, "'");
  if (withStraightQuotes !== text) {
    text = withStraightQuotes;
    repairs.push("normalize-quotes");
  }

  const objectStart = text.indexOf("{");
  const arrayStart = text.indexOf("[");
  const starts = [objectStart, arrayStart].filter((index) => index >= 0);
  if (starts.length > 0) {
    const start = Math.min(...starts);
    if (start > 0) {
      text = text.slice(start);
      repairs.push("trim-preamble");
    }
  }

  const objectEnd = text.lastIndexOf("}");
  const arrayEnd = text.lastIndexOf("]");
  const end = Math.max(objectEnd, arrayEnd);
  if (end >= 0 && end < text.length - 1) {
    text = text.slice(0, end + 1);
    repairs.push("trim-trailing-text");
  }

  const withoutTrailingCommas = text.replace(/,\s*([}\]])/g, "$1");
  if (withoutTrailingCommas !== text) {
    text = withoutTrailingCommas;
    repairs.push("remove-trailing-comma");
  }

  return { text: text.trim(), repairs };
}

export function parseJsonWithRepair<T>(
  raw: string,
  schema: z.ZodType<T>,
): JsonParseResult<T> {
  const { text, repairs } = repairJsonText(raw);

  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return {
      success: false,
      stage: "syntax",
      message: error instanceof Error ? error.message : "JSON 语法错误",
      text,
      repairs,
    };
  }

  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    return {
      success: false,
      stage: "schema",
      message: "JSON 未通过 Zod 校验",
      text,
      repairs,
      issues: parsed.error.issues,
    };
  }

  return { success: true, data: parsed.data, repairs };
}
