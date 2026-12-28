import { z } from "zod";

import {
  RolePreferenceSchema,
  RoleSchema,
  SceneSchema,
  SceneTypeSchema,
  SectionSchema,
  type Role,
} from "@/lib/types/classroom";
import { ApiErrorSchema } from "@/lib/types/settings";
import { TokenUsageSchema } from "@/lib/types/usage";

const AuthFieldsSchema = z.object({
  modelId: z.string().min(3).max(150),
  apiKey: z.string().max(500).optional(),
});

/* --------------------------------- 角色 --------------------------------- */

export const GenerateRolesRequestSchema = AuthFieldsSchema.extend({
  topic: z.string().min(5).max(500),
  rolePreference: RolePreferenceSchema,
});
export type GenerateRolesRequest = z.infer<typeof GenerateRolesRequestSchema>;

export const GenerateRolesDataSchema = z.object({
  roles: z.array(RoleSchema).min(3).max(5),
  usage: TokenUsageSchema.optional(),
});
export type GenerateRolesData = z.infer<typeof GenerateRolesDataSchema>;

export const GenerateRolesResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), data: GenerateRolesDataSchema }),
  z.object({ ok: z.literal(false), error: ApiErrorSchema }),
]);
export type GenerateRolesResponse = z.infer<
  typeof GenerateRolesResponseSchema
>;

/* --------------------------------- 大纲 --------------------------------- */

export const OutlineSectionDraftSchema = z.object({
  title: z.string().min(1).max(60),
  summary: z.string().min(1).max(200),
  sceneType: SceneTypeSchema,
});
export type OutlineSectionDraft = z.infer<typeof OutlineSectionDraftSchema>;

export const OutlineDraftSchema = z.object({
  title: z.string().min(1).max(80),
  summary: z.string().min(1).max(300),
  sections: z.array(OutlineSectionDraftSchema).min(4).max(6),
});
export type OutlineDraft = z.infer<typeof OutlineDraftSchema>;

export const GenerateOutlineRequestSchema = AuthFieldsSchema.extend({
  topic: z.string().min(5).max(500),
  roles: z.array(RoleSchema).min(3).max(5),
});
export type GenerateOutlineRequest = z.infer<
  typeof GenerateOutlineRequestSchema
>;

export const GenerateOutlineDataSchema = z.object({
  title: z.string().min(1).max(80),
  summary: z.string().min(1).max(300),
  sections: z.array(SectionSchema).min(4).max(6),
  usage: TokenUsageSchema.optional(),
});
export type GenerateOutlineData = z.infer<typeof GenerateOutlineDataSchema>;

export const GenerateOutlineResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), data: GenerateOutlineDataSchema }),
  z.object({ ok: z.literal(false), error: ApiErrorSchema }),
]);
export type GenerateOutlineResponse = z.infer<
  typeof GenerateOutlineResponseSchema
>;

/* --------------------------------- 动作 --------------------------------- */

export const GenerateActionsRequestSchema = AuthFieldsSchema.extend({
  topic: z.string().min(5).max(500),
  roles: z.array(RoleSchema).min(3).max(5),
  section: SectionSchema,
});
export type GenerateActionsRequest = z.infer<
  typeof GenerateActionsRequestSchema
>;

export const GenerateActionsDataSchema = z.object({
  sectionId: z.string().min(1),
  scene: SceneSchema,
  usage: TokenUsageSchema.optional(),
});
export type GenerateActionsData = z.infer<typeof GenerateActionsDataSchema>;

export const GenerateActionsResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), data: GenerateActionsDataSchema }),
  z.object({ ok: z.literal(false), error: ApiErrorSchema }),
]);
export type GenerateActionsResponse = z.infer<
  typeof GenerateActionsResponseSchema
>;

/* -------------------------------- Prompt 输入 ------------------------------- */

export interface GenRolesPromptInput {
  topic: string;
  rolePreference: z.infer<typeof RolePreferenceSchema>;
}

export interface GenOutlinePromptInput {
  topic: string;
  roles: Role[];
}

export interface GenActionsPromptInput {
  topic: string;
  roles: Role[];
  section: z.infer<typeof SectionSchema>;
}
