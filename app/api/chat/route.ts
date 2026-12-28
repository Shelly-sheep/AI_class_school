import { randomUUID } from "node:crypto";

import { generateText } from "ai";

import { toModelApiError } from "@/lib/ai/errors";
import { buildChatPrompt } from "@/lib/ai/prompts/tasks/chat";
import { getModel } from "@/lib/ai/providers";
import { toTokenUsage } from "@/lib/ai/usage";
import {
  ChatRequestSchema,
  type ChatData,
  type ChatResponse,
} from "@/lib/types/chat";
import { ApiErrorSchema } from "@/lib/types/settings";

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

  const parsed = ChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        ok: false,
        error: {
          code: "INVALID_REQUEST",
          message: parsed.error.issues[0]?.message ?? "问答参数不合法",
        },
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const teacher = input.roles.find((role) => role.kind === "teacher");
  if (!teacher) {
    return Response.json(
      {
        ok: false,
        error: { code: "NO_TEACHER", message: "课堂中没有老师角色" },
      },
      { status: 400 },
    );
  }

  try {
    const { system, prompt } = buildChatPrompt({
      topic: input.topic,
      teacher,
      sectionTitle: input.sectionTitle,
      sectionSummary: input.sectionSummary,
      history: input.history,
      question: input.question,
      roleMap: new Map(input.roles.map((role) => [role.id, role])),
    });

    const { text, usage } = await generateText({
      model: getModel({ modelId: input.modelId, apiKey: input.apiKey }),
      system,
      prompt,
      temperature: 0.5,
      abortSignal: request.signal,
    });

    const content = text.trim().slice(0, 1_000);
    if (!content) {
      return Response.json(
        {
          ok: false,
          error: { code: "EMPTY_REPLY", message: "老师暂时没有生成回复" },
        },
        { status: 502 },
      );
    }

    const tokenUsage = toTokenUsage(usage);
    const data: ChatData = {
      message: {
        id: randomUUID(),
        roleId: teacher.id,
        content,
      },
      ...(tokenUsage ? { usage: tokenUsage } : {}),
    };
    const response: ChatResponse = { ok: true, data };
    return Response.json(response);
  } catch (error) {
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
}
