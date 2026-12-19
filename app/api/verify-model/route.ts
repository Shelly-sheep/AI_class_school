import { generateObject } from "ai";
import { z } from "zod";

import { toModelApiError } from "@/lib/ai/errors";
import { getModel } from "@/lib/ai/providers";
import { VerifyModelRequestSchema } from "@/lib/types/settings";

const ProbeSchema = z.object({
  ok: z.boolean(),
  message: z.string().min(1).max(100),
});

function jsonError(status: number, code: string, message: string) {
  return Response.json({ ok: false, error: { code, message } }, { status });
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "请求体必须是合法 JSON");
  }

  const parsedBody = VerifyModelRequestSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return jsonError(400, "VALIDATION_ERROR", "缺少 modelId 或字段格式不正确");
  }

  const { modelId, apiKey } = parsedBody.data;
  const startedAt = Date.now();

  try {
    const model = getModel({ modelId, apiKey });
    const { object } = await generateObject({
      model,
      schema: ProbeSchema,
      schemaName: "ConnectivityProbe",
      schemaDescription: "A minimal structured-output connectivity probe",
      prompt:
        'Connectivity probe. Return a JSON object with exactly two fields: ok (boolean, must be true) and message (string, must be "pong"). Do not add other fields.',
      temperature: 0,
      abortSignal: AbortSignal.timeout(20_000),
    });

    return Response.json({
      ok: true,
      data: {
        modelId,
        message: object.message,
        latencyMs: Date.now() - startedAt,
      },
    });
  } catch (error) {
    const mapped = toModelApiError(error);
    return jsonError(mapped.status, mapped.code, mapped.message);
  }
}
