# 08 · 动作生成需求

> 依赖 `requirements/03-data-model.md` 的 `Scene` / `Action` 类型，以及 HARNESS 的并发与降级约束。参考截图：`images/04-生成教学动作.png`。

## 1. 目标

生成向导第三步：为每个章节生成对应场景（Scene + Actions）。前端按章节并发请求，最多 3 个并发；单章失败降级为 `status: 'failed'` 的占位，不阻塞整堂课。

## 2. 接口规范

`POST /api/generate-actions`

请求体：

```ts
const GenerateActionsRequestSchema = z.object({
  topic: z.string().min(5).max(500),
  roles: z.array(RoleSchema).min(3).max(5),
  section: SectionSchema, // 只用 id/title/summary/sceneType
  modelId: z.string().min(1),
});
```

响应体：

```ts
type GenerateActionsResponse =
  | { ok: true; data: { sectionId: string; scene: Scene } }
  | {
      ok: false;
      error: { code: string; message: string };
    };
```

规则：
- 服务端必须校验 `scene.type === section.sceneType`。
- 所有 `speech.roleId` 必须存在于 `roles`。
- 所有 action 的 `id` 由服务端 `nanoid()` 补全；`timeDelay` 缺省补 0。
- `QuizScene.totalScore` 必须由服务端按题目 `score` 求和后覆盖，不信任 LLM 计算。
- 返回前对 `SceneSchema.parse()`；失败返回 `ACTION_SCHEMA_INVALID`。

## 3. 三种场景生成规则

### 3.1 Slide

- `bullets` 3–6 条，每条 ≤40 字，禁止整段复制摘要。
- 动作序列必须包含：老师 `speech` 引入 → `spotlight` 指向 `slide:bullet:N` → 至少 1 条学生 `speech` 提问或复述。
- `spotlight.target` 的 N 必须落在 bullets 索引范围内。

### 3.2 Whiteboard

- 动作顺序：`wb_open` → `wb_draw_text` / `wb_draw_shape`（合计 ≤6 个）→ `speech` 讲解 → `wb_clear`。
- 坐标 `x: 0–1000`、`y: 0–600`；图形宽高不得使元素超出画布。
- 至少 1 个 `wb_draw_text` 和 1 个 `wb_draw_shape`。
- 颜色使用语义色（蓝 `#3B82F6`、绿 `#10B981`、橙 `#F59E0B`、红 `#EF4444`），禁止随机色。

### 3.3 Quiz

- 题目 2–4 道；至少 1 道 `single`、至少 1 道 `short`。
- 每题 `score` 1–100，`totalScore` 等于各题之和。
- 单选题必须恰好 4 个选项（数据模型允许 2–4，生成时固定 4），`correctOptionId` 必须存在于选项中。
- 简答题必须有 `referenceAnswer`，且不能与题干重复。
- 题目必须围绕本章内容，禁止跨章。

## 4. 并发与降级

- 使用 `Semaphore(3)`（`lib/utils/semaphore.ts` 或 `lib/playback/semaphore.ts`，实现一次即可）控制同时进行的请求。
- 章节按 `index` 顺序发起，完成顺序不限；结果必须按 `index` 写回 `Classroom.sections`，禁止依赖完成顺序。
- 单章请求失败或超时（15s）时：
  - 该 section 保持 `status: 'failed'`、`scene: null`；
  - 其他章节继续；
  - 前端进度条显示该章「失败，可重试」。
- 全部章节结束（无论成功失败）后写入 Dexie 并跳转课堂页；`failed` 章节播放时跳过。

## 5. 前端进度 UI

- 每章一行：章节标题、状态图标（等待 / 生成中 / 完成 / 失败）、重试按钮（仅失败）。
- 顶部显示总进度 `已完成/总数`。
- 生成中禁止重复提交同一章节。
- 「跳过并进入课堂」仅在所有章节进入终态后可用。

## 6. 验收标准

- [ ] 6 章课堂的请求并发数最多为 3（Network 面板可观察）。
- [ ] 章节顺序与 `index` 一致，不因完成顺序错乱。
- [ ] 人为让 1 章返回 500，其余章节仍生成完成，课堂可进入。
- [ ] 失败章节 `status === 'failed'` 且 `scene === null`，播放时被跳过。
- [ ] Slide 的 `spotlight.target` 索引均小于 `bullets.length`。
- [ ] 白板所有坐标在 0–1000 / 0–600 内，元素不越界。
- [ ] Quiz 的 `totalScore` 等于各题 `score` 之和，且至少包含 1 道单选和 1 道简答。
- [ ] 所有 `scene.type` 与对应 `section.sceneType` 一致。
