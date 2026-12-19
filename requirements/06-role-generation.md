# 06 · 角色生成需求

> 依赖 `requirements/03-data-model.md` 的 `RoleSchema` / `GeneratedRoleListSchema`。参考截图：`images/02-生成课堂角色.png`、`images/02-课堂角色.png`。

## 1. 目标

生成向导第一步：根据主题与角色偏好，生成 1 位老师 + 2–4 位学生。角色是后续大纲与动作生成的输入。

## 2. 接口规范

`POST /api/generate-roles`

请求体：

```ts
const GenerateRolesRequestSchema = z.object({
  topic: z.string().min(5).max(500),
  rolePreference: z.enum(["auto", "casual", "academic"]),
  modelId: z.string().min(1),
});
```

响应体：

```ts
type GenerateRolesResponse =
  | { ok: true; data: { roles: Role[] } }
  | { ok: false; error: { code: string; message: string } };
```

规则：
- 老师 1 位，`kind: 'teacher'`，`color` 固定 `#3B82F6`。
- 学生 2–4 位，`kind: 'student'`，`color` 从 `#10B981`、`#F59E0B`、`#EC4899`、`#8B5CF6` 中不重复选取。
- 每个角色的 `avatarEmoji` 不重复；`name` 不重复。
- `id` 由服务端用 `nanoid()` 生成；LLM 不生成 `id` / `kind` / `color`。
- 生成后必须 `RoleSchema.array().parse()` 校验，失败返回 `code: 'ROLE_SCHEMA_INVALID'`。
- 响应体不得包含 API Key、请求头、供应商原始响应。

## 3. 提示词约束

文件：`lib/ai/prompts/tasks/gen-roles.ts`。

- 必须声明 `rolePreference` 的语义：`auto` 混合风格、`casual` 轻松口语化、`academic` 严谨学术化。
- 必须要求老师人设包含学科背景与教学风格，学生人设彼此差异明显（至少覆盖「提问者 / 质疑者」两种倾向）。
- 必须要求 `speakingStyle` 描述句长、语气、口头禅，禁止空泛形容词（如「友好」）。
- 必须限制 `persona` 10–200 字、`speakingStyle` 5–100 字、`name` ≤20 字。
- 禁止让 LLM 输出 id、颜色、emoji 数组；emoji 只输出单个字符。

## 4. 向导 UI 规范

- 第一步展示角色卡片墙：老师卡片置顶并标注「老师」，学生卡片两列网格。
- 卡片包含：emoji 头像、名字、角色徽标、persona 摘要、speakingStyle。
- 卡片颜色使用 `Role.color` 作为左侧描边或头像底色，不硬编码。
- 生成中显示骨架屏（shadcn `Skeleton`），禁止空白等待。
- 失败时显示错误信息与「重试」按钮，保留主题输入。
- 成功后自动进入第二步，也允许用户点击「下一步」。

## 5. 验收标准

- [ ] `curl` 调用接口，返回角色数量为 3–5，且老师恰好 1 位。
- [ ] 所有 `avatarEmoji` 互不重复；学生颜色互不重复。
- [ ] 响应中的每个角色都能通过 `RoleSchema.safeParse()`。
- [ ] 响应体与前端 Network 中不出现 `sk-` 开头的密钥。
- [ ] 生成超过 10 秒时前端显示超时提示，可重试。
- [ ] 故意返回缺少 `persona` 的 JSON 时，接口返回 `ROLE_SCHEMA_INVALID` 而不是 500 堆栈。
