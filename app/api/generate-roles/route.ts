import {
  GeneratedRoleListSchema,
  type GeneratedRoleList,
  type Role,
} from "@/lib/types/classroom";
import { GenerateRolesRequestSchema } from "@/lib/types/generation";
import { generateJson } from "@/lib/ai/generate-json";
import { generationErrorResponse, jsonError, readJsonBody } from "@/lib/ai/http";
import { getModel } from "@/lib/ai/providers";
import { materializeRoles } from "@/lib/ai/normalize";
import {
  GEN_ROLES_SYSTEM,
  buildGenRolesPrompt,
} from "@/lib/ai/prompts/tasks/gen-roles";

export async function POST(request: Request) {
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = GenerateRolesRequestSchema.safeParse(body.value);
  if (!parsed.success) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      "请求字段不完整：需要 topic、rolePreference、modelId",
    );
  }

  const { topic, rolePreference, modelId, apiKey } = parsed.data;

  try {
    const model = getModel({ modelId, apiKey });
    const { data: draft, usage } = await generateJson<GeneratedRoleList>({
      model,
      schema: GeneratedRoleListSchema,
      schemaName: "RoleDraftList",
      schemaDescription: "1 位老师与 2-4 位学生的角色设定",
      system: GEN_ROLES_SYSTEM,
      prompt: buildGenRolesPrompt({ topic, rolePreference }),
      temperature: 0.7,
      abortSignal: AbortSignal.timeout(15_000),
    });

    const roles: Role[] = materializeRoles(draft);
    return Response.json({
      ok: true,
      data: { roles, ...(usage ? { usage } : {}) },
    });
  } catch (error) {
    return generationErrorResponse(error);
  }
}
