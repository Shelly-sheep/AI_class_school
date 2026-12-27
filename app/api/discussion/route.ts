import { runDiscussion } from "@/lib/orchestration/classroom-graph";
import {
  DiscussionRequestSchema,
  type DiscussionResponse,
} from "@/lib/types/chat";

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

  const parsed = DiscussionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        ok: false,
        error: {
          code: "INVALID_REQUEST",
          message: parsed.error.issues[0]?.message ?? "讨论参数不合法",
        },
      },
      { status: 400 },
    );
  }

  const data = await runDiscussion(parsed.data, undefined, request.signal);
  const response: DiscussionResponse = { ok: true, data };
  return Response.json(response, {
    headers: { "Cache-Control": "no-store" },
  });
}
