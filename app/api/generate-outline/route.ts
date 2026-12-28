import { GenerateOutlineRequestSchema, OutlineDraftSchema, type OutlineDraft } from "@/lib/types/generation";
import { generateJson } from "@/lib/ai/generate-json";
import { generationErrorResponse, jsonError, readJsonBody } from "@/lib/ai/http";
import { materializeOutline } from "@/lib/ai/normalize";
import { getModel } from "@/lib/ai/providers";
import {
  GEN_OUTLINE_SYSTEM,
  buildGenOutlinePrompt,
} from "@/lib/ai/prompts/tasks/gen-outline";

export async function POST(request: Request) {
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = GenerateOutlineRequestSchema.safeParse(body.value);
  if (!parsed.success) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      "请求字段不完整：需要 topic、roles、modelId",
    );
  }

  const { topic, roles, modelId, apiKey } = parsed.data;

  try {
    const model = getModel({ modelId, apiKey });
    const { data: draft, usage } = await generateJson<OutlineDraft>({
      model,
      schema: OutlineDraftSchema,
      schemaName: "OutlineDraft",
      schemaDescription: "4-6 章课程大纲，含标题、摘要与场景类型",
      system: GEN_OUTLINE_SYSTEM,
      prompt: buildGenOutlinePrompt({ topic, roles }),
      temperature: 0.5,
      abortSignal: AbortSignal.timeout(15_000),
    });

    const outline = materializeOutline(draft);
    return Response.json({
      ok: true,
      data: { ...outline, ...(usage ? { usage } : {}) },
    });
  } catch (error) {
    return generationErrorResponse(error);
  }
}
