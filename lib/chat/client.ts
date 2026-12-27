import {
  ChatResponseSchema,
  DiscussionResponseSchema,
  type ChatData,
  type ChatRequest,
  type DiscussionData,
  type DiscussionRequest,
} from "@/lib/types/chat";

export class ChatClientError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "ChatClientError";
    this.code = code;
  }
}

async function fetchJson(
  url: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  return response.json();
}

export async function askTeacher(
  request: ChatRequest,
  signal?: AbortSignal,
): Promise<ChatData> {
  const parsed = ChatResponseSchema.safeParse(
    await fetchJson("/api/chat", request, signal),
  );
  if (!parsed.success) {
    throw new ChatClientError("INVALID_RESPONSE", "问答服务返回了无法识别的响应");
  }
  if (!parsed.data.ok) {
    throw new ChatClientError(parsed.data.error.code, parsed.data.error.message);
  }
  return parsed.data.data;
}

export async function requestDiscussion(
  request: DiscussionRequest,
  signal?: AbortSignal,
): Promise<DiscussionData> {
  const parsed = DiscussionResponseSchema.safeParse(
    await fetchJson("/api/discussion", request, signal),
  );
  if (!parsed.success) {
    throw new ChatClientError("INVALID_RESPONSE", "讨论服务返回了无法识别的响应");
  }
  if (!parsed.data.ok) {
    throw new ChatClientError(parsed.data.error.code, parsed.data.error.message);
  }
  return parsed.data.data;
}
