import { nanoid } from "nanoid";

import {
  ActionSchema,
  RoleSchema,
  SceneSchema,
  SectionSchema,
  SpotlightActionSchema,
  WbDrawShapeActionSchema,
  type Action,
  type GeneratedRoleList,
  type Role,
  type Scene,
  type Section,
} from "@/lib/types/classroom";
import type { OutlineDraft } from "@/lib/types/generation";

const TEACHER_COLOR = "#3B82F6";
const STUDENT_COLORS = ["#10B981", "#F59E0B", "#EC4899", "#8B5CF6"];
const FALLBACK_EMOJIS = ["👩‍🎓", "👨‍🎓", "🧑‍🔬", "🧑‍💻", "📘", "🔭", "🧠"];

export class GenerationError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 502) {
    super(message);
    this.name = "GenerationError";
    this.code = code;
    this.status = status;
  }
}

export function materializeRoles(draft: GeneratedRoleList): Role[] {
  const usedNames = new Set<string>();
  const usedEmojis = new Set<string>();
  let emojiCursor = 0;

  function uniqueName(rawName: string, index: number): string {
    let name = rawName.trim().slice(0, 20);
    if (!name) name = `角色 ${index + 1}`;
    if (usedNames.has(name)) {
      const suffix = ` ${index + 1}`;
      name = `${name.slice(0, 20 - suffix.length)}${suffix}`;
    }
    usedNames.add(name);
    return name;
  }

  function uniqueEmoji(rawEmoji: string): string {
    let emoji = rawEmoji.trim();
    if (!emoji || usedEmojis.has(emoji)) {
      emoji = FALLBACK_EMOJIS[emojiCursor % FALLBACK_EMOJIS.length] ?? "🙂";
      emojiCursor += 1;
    }
    usedEmojis.add(emoji);
    return emoji;
  }

  const teacher = RoleSchema.parse({
    id: nanoid(10),
    kind: "teacher",
    name: uniqueName(draft.teacher.name, 0),
    avatarEmoji: uniqueEmoji(draft.teacher.avatarEmoji),
    color: TEACHER_COLOR,
    persona: draft.teacher.persona,
    speakingStyle: draft.teacher.speakingStyle,
  });

  const students = draft.students.map((student, index) =>
    RoleSchema.parse({
      id: nanoid(10),
      kind: "student",
      name: uniqueName(student.name, index + 1),
      avatarEmoji: uniqueEmoji(student.avatarEmoji),
      color: STUDENT_COLORS[index % STUDENT_COLORS.length],
      persona: student.persona,
      speakingStyle: student.speakingStyle,
    }),
  );

  return [teacher, ...students];
}

export function materializeOutline(draft: OutlineDraft): {
  title: string;
  summary: string;
  sections: Section[];
} {
  if (draft.sections.length < 4) {
    throw new GenerationError(
      "OUTLINE_TOO_SHORT",
      "模型生成的章节少于 4 章，请重试",
    );
  }

  const drafts = draft.sections.slice(0, 6).map((section) => ({
    ...section,
  }));

  drafts[0].sceneType = "slide";
  drafts[drafts.length - 1].sceneType = "quiz";
  if (
    drafts.length >= 5 &&
    !drafts.some((section) => section.sceneType === "whiteboard")
  ) {
    drafts[drafts.length - 2].sceneType = "whiteboard";
  }

  const sections = drafts.map((section, index) =>
    SectionSchema.parse({
      id: nanoid(10),
      index,
      title: section.title,
      summary: section.summary,
      sceneType: section.sceneType,
      status: "pending" as const,
      scene: null,
    }),
  );

  return {
    title: draft.title,
    summary: draft.summary,
    sections,
  };
}

function normalizeActions(
  actions: Action[],
  roles: Role[],
  bullets?: string[],
): Action[] {
  const roleIds = new Set(roles.map((role) => role.id));
  const teacherId = roles.find((role) => role.kind === "teacher")?.id;
  if (!teacherId) {
    throw new GenerationError("MISSING_TEACHER", "课堂缺少老师角色", 500);
  }

  const normalized: Action[] = [];

  actions.forEach((action, index) => {
    const base = {
      ...action,
      id: `a${index + 1}_${nanoid(4)}`,
      timeDelay: action.timeDelay ?? 0,
    };

    if (action.type === "speech") {
      normalized.push(
        ActionSchema.parse({
          ...base,
          roleId: roleIds.has(action.roleId) ? action.roleId : teacherId,
        }),
      );
      return;
    }

    if (action.type === "spotlight") {
      if (!bullets || bullets.length === 0) return;
      const rawIndex = Number(action.target.split(":").at(-1));
      const targetIndex = Number.isFinite(rawIndex)
        ? Math.min(Math.max(rawIndex, 0), bullets.length - 1)
        : 0;
      normalized.push(
        SpotlightActionSchema.parse({
          ...base,
          target: `slide:bullet:${targetIndex}`,
        }),
      );
      return;
    }

    if (action.type === "wb_draw_shape") {
      const x = Math.min(Math.max(action.x, 0), 999);
      const y = Math.min(Math.max(action.y, 0), 599);
      normalized.push(
        WbDrawShapeActionSchema.parse({
          ...base,
          x,
          y,
          width: Math.max(1, Math.min(action.width, 1000 - x)),
          height: Math.max(1, Math.min(action.height, 600 - y)),
        }),
      );
      return;
    }

    normalized.push(ActionSchema.parse(base));
  });

  return normalized;
}

export function normalizeScene(scene: Scene, roles: Role[]): Scene {
  if (scene.type === "slide") {
    return SceneSchema.parse({
      ...scene,
      actions: normalizeActions(scene.actions, roles, scene.bullets),
    });
  }

  if (scene.type === "whiteboard") {
    return SceneSchema.parse({
      ...scene,
      actions: normalizeActions(scene.actions, roles),
    });
  }

  const questions = scene.questions.map((question, questionIndex) => {
    const id = `q${questionIndex + 1}_${nanoid(4)}`;

    if (question.type === "single") {
      const options = question.options.map((option, optionIndex) => ({
        id: `o${questionIndex + 1}_${optionIndex + 1}`,
        text: option.text,
      }));
      const correctIndex = question.options.findIndex(
        (option) => option.id === question.correctOptionId,
      );
      if (correctIndex < 0) {
        throw new GenerationError(
          "QUIZ_ANSWER_INVALID",
          "单选题正确答案不在选项中",
        );
      }
      return {
        ...question,
        id,
        options,
        correctOptionId: options[correctIndex].id,
      };
    }

    if (question.type === "multiple") {
      const options = question.options.map((option, optionIndex) => ({
        id: `o${questionIndex + 1}_${optionIndex + 1}`,
        text: option.text,
      }));
      const correctIndexes = question.correctOptionIds.map((optionId) =>
        question.options.findIndex((option) => option.id === optionId),
      );
      if (
        correctIndexes.some((correctIndex) => correctIndex < 0) ||
        new Set(correctIndexes).size < 2
      ) {
        throw new GenerationError(
          "QUIZ_ANSWER_INVALID",
          "多选题正确答案不在选项中或少于 2 个",
        );
      }
      return {
        ...question,
        id,
        options,
        correctOptionIds: correctIndexes.map(
          (correctIndex) => options[correctIndex].id,
        ),
      };
    }

    return { ...question, id };
  });

  return SceneSchema.parse({
    ...scene,
    questions,
    totalScore: questions.reduce((total, question) => total + question.score, 0),
    actions: normalizeActions(scene.actions, roles),
  });
}
