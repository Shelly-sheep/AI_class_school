import { Semaphore } from "@/lib/utils/semaphore";
import type { Role, Section, SectionStatus } from "@/lib/types/classroom";
import type { TokenUsage } from "@/lib/types/usage";
import {
  GenerationRequestError,
  requestActions,
  type GenerationAuth,
} from "@/lib/generation/api-client";

export const GENERATION_CONCURRENCY = 3;

export type SectionProgressHandler = (
  sectionId: string,
  status: SectionStatus,
  error?: string,
) => void;

export type SectionUsageHandler = (
  sectionId: string,
  usage: TokenUsage | undefined,
) => void;

function toErrorMessage(error: unknown): string {
  if (error instanceof GenerationRequestError) return error.message;
  if (error instanceof Error) return error.message;
  return "生成失败，请重试";
}

/**
 * 生成各章节场景。默认 3 并发（Semaphore 限流），
 * 结果按传入的 section 顺序返回；单章失败仅标记该章 failed。
 * concurrency=1 即为串行基线。
 */
export async function generateActionsForSections(params: {
  topic: string;
  roles: Role[];
  sections: Section[];
  auth: GenerationAuth;
  concurrency?: number;
  onProgress?: SectionProgressHandler;
  onUsage?: SectionUsageHandler;
}): Promise<Section[]> {
  const {
    topic,
    roles,
    sections,
    auth,
    concurrency = GENERATION_CONCURRENCY,
    onProgress,
    onUsage,
  } = params;

  const semaphore = new Semaphore(concurrency);
  const scenes = new Map<string, Section>();

  await Promise.all(
    sections.map((section) =>
      semaphore.run(async () => {
        onProgress?.(section.id, "generating");
        try {
          const data = await requestActions({ topic, roles, section, auth });
          scenes.set(section.id, {
            ...section,
            status: "ready",
            scene: data.scene,
          });
          onUsage?.(section.id, data.usage);
          onProgress?.(section.id, "ready");
        } catch (error) {
          onProgress?.(section.id, "failed", toErrorMessage(error));
        }
      }),
    ),
  );

  return sections.map(
    (section) =>
      scenes.get(section.id) ?? {
        ...section,
        status: "failed" as const,
        scene: null,
      },
  );
}
