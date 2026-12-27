import { connection } from "next/server";

export async function GET() {
  await connection();

  return Response.json(
    {
      ok: true,
      data: {
        status: "ok",
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
