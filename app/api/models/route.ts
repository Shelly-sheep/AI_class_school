import { connection } from "next/server";

import { FALLBACK_MODEL_ID, MODELS } from "@/lib/ai/models";

export async function GET() {
  await connection();

  const defaultModelId =
    process.env.DEFAULT_MODEL_ID?.trim() || FALLBACK_MODEL_ID;

  return Response.json({
    ok: true,
    data: {
      models: MODELS,
      defaultModelId,
    },
  });
}
