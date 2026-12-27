import { createOpenAI } from "@ai-sdk/openai";
import { generateSpeech } from "ai";

import { ModelConfigError, toModelApiError } from "@/lib/ai/errors";
import { ApiErrorSchema } from "@/lib/types/settings";
import { TtsRequestSchema, type TtsRequest } from "@/lib/types/tts";

function errorResponse(error: unknown): Response {
  const mapped = toModelApiError(error);
  return Response.json(
    {
      ok: false,
      error: ApiErrorSchema.parse({
        code: mapped.code,
        message: mapped.message,
      }),
    },
    { status: mapped.status },
  );
}

function resolveOpenAiKey(apiKey?: string): string {
  const provided = apiKey?.trim();
  if (provided) return provided;
  const envKey = process.env.OPENAI_API_KEY?.trim();
  if (envKey) return envKey;
  throw new ModelConfigError(
    "MISSING_API_KEY",
    "未配置 OpenAI TTS 的 API Key，请在设置面板填写或写入 .env.local",
  );
}

async function synthesizeOpenAi(request: TtsRequest): Promise<Response> {
  const apiKey = resolveOpenAiKey(request.apiKey);
  const baseURL = process.env.OPENAI_BASE_URL?.trim();
  const openai = createOpenAI({
    apiKey,
    ...(baseURL ? { baseURL } : {}),
  });

  const result = await generateSpeech({
    model: openai.speech("gpt-4o-mini-tts"),
    text: request.text,
    voice: request.voice,
    outputFormat: "mp3",
    abortSignal: AbortSignal.timeout(30_000),
  });

  const audioBytes = new Uint8Array(result.audio.uint8Array);
  return new Response(audioBytes.buffer, {
    headers: {
      "Content-Type": result.audio.mediaType || "audio/mpeg",
      "Cache-Control": "no-store",
    },
  });
}

async function synthesizeIndexTts(request: TtsRequest): Promise<Response> {
  const baseUrl = process.env.INDEXTTS_BASE_URL?.trim();
  if (!baseUrl) {
    throw new ModelConfigError(
      "MISSING_API_KEY",
      "未配置 INDEXTTS_BASE_URL，无法使用本地 IndexTTS",
    );
  }

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: request.text, voice: request.voice }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    throw new ModelConfigError(
      response.status === 402
        ? "INSUFFICIENT_QUOTA"
        : response.status === 429
          ? "RATE_LIMITED"
          : "PROVIDER_ERROR",
      `IndexTTS 返回错误（HTTP ${response.status}）`,
    );
  }

  return new Response(await response.arrayBuffer(), {
    headers: {
      "Content-Type":
        response.headers.get("Content-Type")?.split(";")[0] ?? "audio/wav",
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      {
        ok: false,
        error: { code: "INVALID_REQUEST", message: "请求体必须是 JSON" },
      },
      { status: 400 },
    );
  }

  const parsed = TtsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        ok: false,
        error: {
          code: "INVALID_REQUEST",
          message: parsed.error.issues[0]?.message ?? "TTS 请求参数不合法",
        },
      },
      { status: 400 },
    );
  }

  try {
    return parsed.data.provider === "indextts"
      ? await synthesizeIndexTts(parsed.data)
      : await synthesizeOpenAi(parsed.data);
  } catch (error) {
    return errorResponse(error);
  }
}
