import { GenerationError } from "@/lib/ai/normalize";
import { toModelApiError } from "@/lib/ai/errors";

export function jsonError(status: number, code: string, message: string) {
  return Response.json({ ok: false, error: { code, message } }, { status });
}

export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; value: unknown } | { ok: false; response: Response }> {
  try {
    return { ok: true, value: await request.json() };
  } catch {
    return {
      ok: false,
      response: jsonError(
        400,
        "INVALID_JSON",
        "请求体必须是合法 JSON",
      ),
    };
  }
}

export function generationErrorResponse(error: unknown): Response {
  if (error instanceof GenerationError) {
    return jsonError(error.status, error.code, error.message);
  }

  const mapped = toModelApiError(error);
  return jsonError(mapped.status, mapped.code, mapped.message);
}
