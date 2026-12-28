import type { z } from "zod";

import type { Role, Scene, Section } from "@/lib/types/classroom";
import type { RolePreference } from "@/lib/types/classroom";
import {
  GenerateActionsResponseSchema,
  GenerateOutlineResponseSchema,
  GenerateRolesResponseSchema,
  type GenerateOutlineData,
} from "@/lib/types/generation";
import type { TokenUsage } from "@/lib/types/usage";

export interface GenerationAuth {
  modelId: string;
  apiKey?: string;
}

interface BaseRequest {
  topic: string;
  auth: GenerationAuth;
}

export class GenerationRequestError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "GenerationRequestError";
    this.code = code;
  }
}

async function postApi<T extends { ok: boolean }>(
  url: string,
  body: unknown,
  schema: z.ZodType<T>,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new GenerationRequestError(
      "NETWORK_ERROR",
      "网络错误，请检查连接后重试",
    );
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new GenerationRequestError(
      "INVALID_RESPONSE",
      "服务端返回的不是合法 JSON",
    );
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new GenerationRequestError(
      "INVALID_RESPONSE",
      "服务端响应未通过 Schema 校验",
    );
  }

  return parsed.data;
}

export async function requestRoles(input: {
  topic: string;
  rolePreference: RolePreference;
  auth: GenerationAuth;
}): Promise<{ roles: Role[]; usage?: TokenUsage }> {
  const result = await postApi(
    "/api/generate-roles",
    {
      topic: input.topic,
      rolePreference: input.rolePreference,
      ...input.auth,
    },
    GenerateRolesResponseSchema,
  );
  if (!result.ok) {
    throw new GenerationRequestError(result.error.code, result.error.message);
  }
  return result.data;
}

export async function requestOutline(
  input: BaseRequest & { roles: Role[] },
): Promise<GenerateOutlineData> {
  const result = await postApi(
    "/api/generate-outline",
    {
      topic: input.topic,
      roles: input.roles,
      ...input.auth,
    },
    GenerateOutlineResponseSchema,
  );
  if (!result.ok) {
    throw new GenerationRequestError(result.error.code, result.error.message);
  }
  return result.data;
}

export async function requestActions(
  input: BaseRequest & {
    roles: Role[];
    section: Section;
  },
): Promise<{ sectionId: string; scene: Scene; usage?: TokenUsage }> {
  const result = await postApi(
    "/api/generate-actions",
    {
      topic: input.topic,
      roles: input.roles,
      section: input.section,
      ...input.auth,
    },
    GenerateActionsResponseSchema,
  );
  if (!result.ok) {
    throw new GenerationRequestError(result.error.code, result.error.message);
  }
  return result.data;
}
