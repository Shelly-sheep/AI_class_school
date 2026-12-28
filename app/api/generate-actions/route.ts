import type { LanguageModel } from "ai";

import type { TokenUsage } from "@/lib/types/usage";
import {
  QuizSceneSchema,
  SlideSceneSchema,
  WhiteboardSceneSchema,
  type Role,
  type Scene,
  type Section,
} from "@/lib/types/classroom";
import { GenerateActionsRequestSchema } from "@/lib/types/generation";
import { generateJson } from "@/lib/ai/generate-json";
import { generationErrorResponse, jsonError, readJsonBody } from "@/lib/ai/http";
import { GenerationError, normalizeScene } from "@/lib/ai/normalize";
import { getModel } from "@/lib/ai/providers";
import {
  GEN_ACTIONS_SYSTEM,
  buildGenActionsPrompt,
} from "@/lib/ai/prompts/tasks/gen-actions";

async function generateScene(params: {
  model: LanguageModel;
  topic: string;
  roles: Role[];
  section: Section;
}): Promise<{ scene: Scene; usage?: TokenUsage }> {
  const common = {
    model: params.model,
    system: GEN_ACTIONS_SYSTEM,
    prompt: buildGenActionsPrompt({
      topic: params.topic,
      roles: params.roles,
      section: params.section,
    }),
    temperature: 0.4,
    abortSignal: AbortSignal.timeout(25_000),
  };

  switch (params.section.sceneType) {
    case "slide": {
      const result = await generateJson({
        ...common,
        schema: SlideSceneSchema,
        schemaName: "SlideSceneDraft",
        schemaDescription: "PPT 场景：标题、要点与动作序列",
      });
      return { scene: result.data, usage: result.usage };
    }
    case "whiteboard": {
      const result = await generateJson({
        ...common,
        schema: WhiteboardSceneSchema,
        schemaName: "WhiteboardSceneDraft",
        schemaDescription: "白板场景：SVG 动作序列",
      });
      return { scene: result.data, usage: result.usage };
    }
    case "quiz": {
      const result = await generateJson({
        ...common,
        schema: QuizSceneSchema,
        schemaName: "QuizSceneDraft",
        schemaDescription: "随堂测验场景：题目、总分与动作序列",
      });
      return { scene: result.data, usage: result.usage };
    }
  }
}

export async function POST(request: Request) {
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = GenerateActionsRequestSchema.safeParse(body.value);
  if (!parsed.success) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      "请求字段不完整：需要 topic、roles、section、modelId",
    );
  }

  const { topic, roles, section, modelId, apiKey } = parsed.data;

  try {
    const model = getModel({ modelId, apiKey });
    const { scene, usage } = await generateScene({
      model,
      topic,
      roles,
      section,
    });

    if (scene.type !== section.sceneType) {
      throw new GenerationError(
        "SCENE_TYPE_MISMATCH",
        "模型生成的场景类型与章节声明不一致",
      );
    }

    return Response.json({
      ok: true,
      data: {
        sectionId: section.id,
        scene: normalizeScene(scene, roles),
        ...(usage ? { usage } : {}),
      },
    });
  } catch (error) {
    return generationErrorResponse(error);
  }
}
