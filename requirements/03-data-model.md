# 03 · 核心数据模型

> 依赖 `requirements/02-architecture.md`。本文的 Zod schema 是全项目唯一类型来源。
> M1 实现时把第 3 节代码原样落到 `lib/types/classroom.ts`，其他文件只允许 `import type`。

## 1. 层级关系

```
Classroom
  ├── Role[]            1 位 teacher + 2–4 位 student
  └── Section[]         4–6 章
        ├── sceneType   slide | whiteboard | quiz
        └── scene       SlideScene | WhiteboardScene | QuizScene
              └── actions  Action[]（6 种）
```

## 2. 设计约束

- **ActionType 独立定义**：`ActionTypeSchema` 单独导出，供 UI 图标映射、播放引擎 handler 注册表、日志筛选复用；避免在多个联合类型里重复枚举字符串。
- **类型用 `z.infer` 推导**：禁止手写与 schema 重复的 `interface`。需要局部类型时用 `z.infer<typeof X>` 或 `Pick`。
- **可辨识联合**：`Action` 按 `type` 判别，`Scene` 按 `type` 判别，渲染组件与 handler 都必须 `switch` 穷尽，禁止 `as` 强转。
- **id 由服务端/客户端生成**：LLM 不生成 id；生成后用 `nanoid()` 补全，再整体 `parse()`。
- **status 只用于生成期**：`pending | generating | ready | failed`；`failed` 章节保留占位，播放时跳过。
- **时间单位统一毫秒**：`timeDelay` 为执行该 action 前的等待时间，`durationMs` 为动作持续/展示时间。

## 3. `lib/types/classroom.ts`

```ts
import { z } from "zod";

/* ---------------------------------- 基础 ---------------------------------- */

export const RoleKindSchema = z.enum(["teacher", "student"]);
export type RoleKind = z.infer<typeof RoleKindSchema>;

export const RolePreferenceSchema = z.enum(["auto", "casual", "academic"]);
export type RolePreference = z.infer<typeof RolePreferenceSchema>;

export const SceneTypeSchema = z.enum(["slide", "whiteboard", "quiz"]);
export type SceneType = z.infer<typeof SceneTypeSchema>;

export const SectionStatusSchema = z.enum([
  "pending",
  "generating",
  "ready",
  "failed",
]);
export type SectionStatus = z.infer<typeof SectionStatusSchema>;

/* ---------------------------------- 角色 ---------------------------------- */

export const RoleSchema = z.object({
  id: z.string().min(1),
  kind: RoleKindSchema,
  name: z.string().min(1).max(20),
  avatarEmoji: z.string().min(1).max(8),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  persona: z.string().min(10).max(200),
  speakingStyle: z.string().min(5).max(100),
});
export type Role = z.infer<typeof RoleSchema>;

/** LLM 只生成这些字段，id / kind / color 由服务端补全 */
export const GeneratedRoleSchema = RoleSchema.omit({
  id: true,
  kind: true,
  color: true,
});
export type GeneratedRole = z.infer<typeof GeneratedRoleSchema>;

export const GeneratedRoleListSchema = z.object({
  teacher: GeneratedRoleSchema,
  students: z.array(GeneratedRoleSchema).min(2).max(4),
});
export type GeneratedRoleList = z.infer<typeof GeneratedRoleListSchema>;

/* ---------------------------------- 动作 ---------------------------------- */

export const ActionTypeSchema = z.enum([
  "speech",
  "spotlight",
  "wb_open",
  "wb_draw_text",
  "wb_draw_shape",
  "wb_clear",
]);
export type ActionType = z.infer<typeof ActionTypeSchema>;

const ActionBaseSchema = z.object({
  id: z.string().min(1),
  /** 执行本动作前等待的毫秒数 */
  timeDelay: z.number().int().min(0).max(10_000).default(0),
});

export const SpeechActionSchema = ActionBaseSchema.extend({
  type: z.literal("speech"),
  roleId: z.string().min(1),
  text: z.string().min(1).max(300),
  /** 台词展示时长；缺省时由前端按字数估算 */
  durationMs: z.number().int().min(500).max(30_000).optional(),
});
export type SpeechAction = z.infer<typeof SpeechActionSchema>;

export const SpotlightActionSchema = ActionBaseSchema.extend({
  type: z.literal("spotlight"),
  /** 格式固定为 slide:bullet:N，N 从 0 开始 */
  target: z.string().regex(/^slide:bullet:\d+$/),
  durationMs: z.number().int().min(500).max(15_000).default(2_500),
});
export type SpotlightAction = z.infer<typeof SpotlightActionSchema>;

export const WbOpenActionSchema = ActionBaseSchema.extend({
  type: z.literal("wb_open"),
  durationMs: z.number().int().min(200).max(5_000).default(800),
});
export type WbOpenAction = z.infer<typeof WbOpenActionSchema>;

export const WbDrawTextActionSchema = ActionBaseSchema.extend({
  type: z.literal("wb_draw_text"),
  x: z.number().min(0).max(1000),
  y: z.number().min(0).max(600),
  text: z.string().min(1).max(120),
  fontSize: z.number().int().min(12).max(72).default(28),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#1E293B"),
  durationMs: z.number().int().min(200).max(5_000).default(600),
});
export type WbDrawTextAction = z.infer<typeof WbDrawTextActionSchema>;

export const WbShapeKindSchema = z.enum([
  "rect",
  "ellipse",
  "line",
  "arrow",
]);
export type WbShapeKind = z.infer<typeof WbShapeKindSchema>;

export const WbDrawShapeActionSchema = ActionBaseSchema.extend({
  type: z.literal("wb_draw_shape"),
  shape: WbShapeKindSchema,
  x: z.number().min(0).max(1000),
  y: z.number().min(0).max(600),
  width: z.number().min(1).max(1000),
  height: z.number().min(1).max(600),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#3B82F6"),
  strokeWidth: z.number().int().min(1).max(12).default(3),
  durationMs: z.number().int().min(200).max(5_000).default(600),
});
export type WbDrawShapeAction = z.infer<typeof WbDrawShapeActionSchema>;

export const WbClearActionSchema = ActionBaseSchema.extend({
  type: z.literal("wb_clear"),
  durationMs: z.number().int().min(200).max(5_000).default(600),
});
export type WbClearAction = z.infer<typeof WbClearActionSchema>;

export const ActionSchema = z.discriminatedUnion("type", [
  SpeechActionSchema,
  SpotlightActionSchema,
  WbOpenActionSchema,
  WbDrawTextActionSchema,
  WbDrawShapeActionSchema,
  WbClearActionSchema,
]);
export type Action = z.infer<typeof ActionSchema>;

/* ---------------------------------- 场景 ---------------------------------- */

export const SlideSceneSchema = z.object({
  type: z.literal("slide"),
  title: z.string().min(1).max(60),
  bullets: z.array(z.string().min(1).max(80)).min(2).max(6),
  actions: z.array(ActionSchema).min(1).max(30),
});
export type SlideScene = z.infer<typeof SlideSceneSchema>;

export const WhiteboardSceneSchema = z.object({
  type: z.literal("whiteboard"),
  title: z.string().min(1).max(60),
  actions: z.array(ActionSchema).min(1).max(30),
});
export type WhiteboardScene = z.infer<typeof WhiteboardSceneSchema>;

const QuizOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(120),
});
export type QuizOption = z.infer<typeof QuizOptionSchema>;

export const SingleChoiceQuestionSchema = z.object({
  type: z.literal("single"),
  id: z.string().min(1),
  question: z.string().min(1).max(200),
  options: z.array(QuizOptionSchema).min(2).max(4),
  correctOptionId: z.string().min(1),
  explanation: z.string().min(1).max(300),
  score: z.number().int().min(1).max(100),
});
export type SingleChoiceQuestion = z.infer<
  typeof SingleChoiceQuestionSchema
>;

export const MultipleChoiceQuestionSchema = z.object({
  type: z.literal("multiple"),
  id: z.string().min(1),
  question: z.string().min(1).max(200),
  options: z.array(QuizOptionSchema).min(2).max(4),
  correctOptionIds: z.array(z.string().min(1)).min(2).max(4),
  explanation: z.string().min(1).max(300),
  score: z.number().int().min(1).max(100),
});
export type MultipleChoiceQuestion = z.infer<
  typeof MultipleChoiceQuestionSchema
>;

export const ShortAnswerQuestionSchema = z.object({
  type: z.literal("short"),
  id: z.string().min(1),
  question: z.string().min(1).max(200),
  referenceAnswer: z.string().min(1).max(300),
  score: z.number().int().min(1).max(100),
});
export type ShortAnswerQuestion = z.infer<
  typeof ShortAnswerQuestionSchema
>;

export const QuizQuestionSchema = z.discriminatedUnion("type", [
  SingleChoiceQuestionSchema,
  MultipleChoiceQuestionSchema,
  ShortAnswerQuestionSchema,
]);
export type QuizQuestion = z.infer<typeof QuizQuestionSchema>;

export const QuizSceneSchema = z.object({
  type: z.literal("quiz"),
  title: z.string().min(1).max(60),
  questions: z.array(QuizQuestionSchema).min(2).max(4),
  /** 服务端计算：所有题目 score 之和 */
  totalScore: z.number().int().min(1),
  actions: z.array(ActionSchema).min(1).max(20),
});
export type QuizScene = z.infer<typeof QuizSceneSchema>;

export const SceneSchema = z.discriminatedUnion("type", [
  SlideSceneSchema,
  WhiteboardSceneSchema,
  QuizSceneSchema,
]);
export type Scene = z.infer<typeof SceneSchema>;

/* ---------------------------------- 章节 ---------------------------------- */

export const SectionSchema = z.object({
  id: z.string().min(1),
  index: z.number().int().min(0).max(5),
  title: z.string().min(1).max(60),
  summary: z.string().min(1).max(200),
  sceneType: SceneTypeSchema,
  status: SectionStatusSchema,
  scene: SceneSchema.nullable(),
});
export type Section = z.infer<typeof SectionSchema>;

/* ---------------------------------- 课堂 ---------------------------------- */

export const ClassroomSchema = z
  .object({
    id: z.string().min(1),
    topic: z.string().min(5).max(500),
    rolePreference: RolePreferenceSchema,
    modelId: z.string().min(1),
    language: z.enum(["zh", "en"]),
    title: z.string().min(1).max(80),
    summary: z.string().min(1).max(300),
    roles: z.array(RoleSchema).min(3).max(5),
    sections: z.array(SectionSchema).min(4).max(6),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
    version: z.literal(1),
  })
  .superRefine((classroom, ctx) => {
    const teachers = classroom.roles.filter((role) => role.kind === "teacher");
    if (teachers.length !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["roles"],
        message: "课堂必须有且只有 1 位老师",
      });
    }

    const ordered = [...classroom.sections].sort((a, b) => a.index - b.index);
    if (ordered[0]?.sceneType !== "slide") {
      ctx.addIssue({
        code: "custom",
        path: ["sections", 0, "sceneType"],
        message: "首章必须是 slide",
      });
    }
    if (ordered.at(-1)?.sceneType !== "quiz") {
      ctx.addIssue({
        code: "custom",
        path: ["sections"],
        message: "末章必须是 quiz",
      });
    }
    if (
      ordered.length >= 5 &&
      !ordered.some((section) => section.sceneType === "whiteboard")
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["sections"],
        message: "章节数 ≥5 时至少包含 1 章白板",
      });
    }
  });
export type Classroom = z.infer<typeof ClassroomSchema>;
```

## 4. LLM 生成用的局部 Schema

生成接口只让 LLM 产出「内容字段」，结构性字段由服务端补全。建议拆分：

| 任务 | LLM 输出 Schema | 服务端补全 |
|---|---|---|
| 角色 | `GeneratedRoleListSchema` | `id`、`kind`、`color`（老师固定 `#3B82F6`，学生从预设色去重选取） |
| 大纲 | `OutlineSchema`（title/summary/sections[{title,summary,sceneType}]） | `id`、`index`、`status: 'pending'`、`scene: null` |
| 动作 | `SectionSceneSchema`（scene 字段） | 每个 action 的 `id`、`timeDelay` 缺省值；quiz 的 `totalScore` |

> 服务端补全后再调用 `ClassroomSchema.parse()` 整体校验。禁止把 LLM 原始输出直接写入 Dexie。

## 5. 验收标准

- [ ] `pnpm typecheck` 0 错误，`lib/types/classroom.ts` 无手写重复 interface。
- [ ] `Action` 是 6 种联合；`Scene` 是 3 种联合；`QuizQuestion` 是 3 种联合。
- [ ] 非法数据（两个老师、首章非 slide、末章非 quiz）调用 `ClassroomSchema.safeParse()` 返回失败。
- [ ] 白板坐标全部落在 `x: 0–1000`、`y: 0–600`。
- [ ] 课堂中不存在 `any`，不存在 `as Classroom` 之类的强转。
