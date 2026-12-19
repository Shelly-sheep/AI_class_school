# 07 · 大纲生成需求

> 依赖 `requirements/03-data-model.md` 的 `SectionSchema`。参考截图：`images/03-生成课程大纲.png`。

## 1. 目标

生成向导第二步：根据主题与已生成角色，产出课程标题、摘要与 4–6 个章节，每章声明 `sceneType`。本章节不生成具体动作。

## 2. 接口规范

`POST /api/generate-outline`

请求体：

```ts
const GenerateOutlineRequestSchema = z.object({
  topic: z.string().min(5).max(500),
  roles: z.array(RoleSchema).min(3).max(5),
  modelId: z.string().min(1),
});
```

响应体：

```ts
type GenerateOutlineResponse =
  | {
      ok: true;
      data: {
        title: string;
        summary: string;
        sections: Section[]; // scene 为 null，status 为 'pending'
      };
    }
  | { ok: false; error: { code: string; message: string } };
```

规则：
- `id` 由服务端 `nanoid()` 生成，`index` 按 0 起连续编号。
- 章节初始 `status: 'pending'`、`scene: null`。
- 返回前对 `title`、`summary`、每个 section 执行 Zod 校验。

## 3. 章节结构规则（服务端强制执行）

| 规则 | 服务端执行方式 |
|---|---|
| 章节数 4–6 | 少于 4 时用「补充章节」提示重试一次；多于 6 时截断前 6 章并重排 `index` |
| 首章 `sceneType = 'slide'` | 若不符，把首章强制改为 `slide`，必要时重试一次 |
| 末章 `sceneType = 'quiz'` | 若不符，把末章强制改为 `quiz`，必要时重试一次 |
| 章节数 ≥5 时至少 1 章白板 | 若无白板，把倒数第二章改为 `whiteboard` |
| 每章有标题与摘要 | 缺失或超长视为 schema 失败，返回 `OUTLINE_SCHEMA_INVALID` |

> 所有修正必须发生在服务端并记录 `error.code`；禁止把不符合规则的原始输出直接返回前端。

## 4. 提示词约束

文件：`lib/ai/prompts/tasks/gen-outline.ts`。

- 必须要求章节按「概念 → 原理 → 应用 → 总结」递进，标题 ≤60 字、摘要 ≤200 字。
- 必须要求首章为 slide、末章为 quiz；章节数 ≥5 时至少包含 1 章 whiteboard。
- 必须传入选定的角色名单，要求大纲难度与学生水平匹配。
- 禁止输出动作、台词、题目正文；这些由动作生成阶段完成。

## 5. 向导 UI 规范

- 第二步展示课程标题、摘要与章节列表。
- 每章显示序号、标题、摘要、`sceneType` 徽标（Slide / 白板 / 测验）。
- 白板与测验徽标使用不同语义色，颜色来自 Tailwind token。
- 生成中显示 skeleton；失败显示错误与重试。
- 「开始生成课堂」按钮在成功后可用，点击进入第三步。

## 6. 验收标准

- [ ] 返回章节数为 4–6，`index` 从 0 连续递增。
- [ ] 首章 `sceneType === 'slide'`，末章 `sceneType === 'quiz'`。
- [ ] 章节数 ≥5 时至少存在 1 章 `whiteboard`。
- [ ] 所有 section 的 `scene` 为 `null`、`status` 为 `pending`。
- [ ] 故意让模型返回 8 章时，接口返回 6 章且顺序正确。
- [ ] 章节标题、摘要为空时接口返回 `OUTLINE_SCHEMA_INVALID`，不出现 500 堆栈。
