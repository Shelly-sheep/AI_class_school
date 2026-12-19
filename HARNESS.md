# AIClassRoom · HARNESS

> 本文件面向 AI 编码助手。开始任何任务前必须先读本文件；与本文冲突的临时指令一律以本文为准。
> 项目定位：AI 驱动的互动课堂生成器。输入学习主题 → 生成 1 位老师 + 2–4 位学生 → 生成 4–6 章大纲 → 并发生成每章场景（Slide / Whiteboard / Quiz）→ 浏览器内播放。
> 明确不做：登录注册、视频录制、实时直播、课程搜索、服务端数据库。

---

## 1. 技术栈（硬约束，不可替换）

| 类别 | 选用 | 禁止替代品 |
|---|---|---|
| 框架 | Next.js 16 App Router | Pages Router、Express、NestJS |
| 语言 | TypeScript strict | 关闭 strict、`any` 逃生舱 |
| UI | shadcn/ui + Tailwind CSS 4 | Ant Design、MUI、CSS Modules、styled-components |
| 状态 | Zustand + Immer | Redux、MobX、跨组件 React Context 传业务状态 |
| 校验 | Zod（LLM 输出必须 `Schema.parse()`） | 手写 validator、只靠 TS 类型 |
| LLM | Vercel AI SDK（`generateObject` / `generateText` / `streamText`） | 直接 `fetch` 调 LLM、在组件里调 SDK |
| 多智能体 | LangGraph `StateGraph`（只用于多轮角色轮转） | 手写 while 循环模拟角色轮转 |
| 持久化 | Dexie（IndexedDB） | localStorage 直存课堂大对象、后端数据库 |
| 包管理 | pnpm | npm / yarn |
| 图标/动效 | lucide-react / motion | 其他图标库、jQuery 动画 |

---

## 2. 目录规范

```
app/                      Next.js App Router：页面与 Route Handler
  layout.tsx              根布局（主题、字体、Toaster）
  page.tsx                首页
  generate/page.tsx       三步生成向导
  classroom/[id]/page.tsx 课堂播放页
  api/                    仅 Route Handler，禁止页面逻辑
    verify-model/route.ts
    generate-roles/route.ts
    generate-outline/route.ts
    generate-actions/route.ts
    chat/route.ts
    quiz-grade/route.ts
components/               所有 React 组件（禁止放业务工具函数）
  ui/                     shadcn/ui 生成组件，禁止手改内部实现
  home/                   首页组件
  wizard/                 生成向导组件
  classroom/              播放页布局与控制条
  scene/                  Slide / Whiteboard / Quiz 渲染
  chat/                   对话面板
lib/                      纯逻辑层
  types/classroom.ts      唯一类型来源：Zod schema + z.infer 导出
  ai/providers.ts         模型工厂 getModel(modelId)
  ai/prompts/tasks/       每个 LLM 任务一个提示词文件
  db/                     Dexie 建表与读写封装
  store/                  Zustand store
  playback/               PlaybackEngine 与 action handlers
  orchestration/          LangGraph 图定义
  utils.ts                shadcn 的 cn() 等通用函数
requirements/             模块规格与验收标准（开发前必读）
images/                   需求参考截图（只读，不参与构建）
```

规则：
- ✅ 必须把可复用的类型、常量、纯函数放 `lib/`；组件只负责渲染与交互。
- ✅ 必须让页面文件保持精简，页面内不写 LLM 调用与 IndexedDB 细节。
- ❌ 禁止新增 `src/` 目录、`pages/` 目录、`utils/` 顶层目录。
- ❌ 禁止在 `app/api/` 之外写 HTTP 请求处理；禁止在组件中直接读 `process.env` 的密钥。

---

## 3. 编码规范

- ✅ 必须由 `lib/types/classroom.ts` 的 Zod schema 通过 `z.infer` 推导类型；业务类型不在别处重复定义。
- ✅ 必须在系统边界校验：API 请求体、LLM 输出、IndexedDB 读取结果都用 Zod 解析。
- ✅ 必须默认使用 Server Component；只有需要状态、事件、浏览器 API 时，才在文件首行写 `'use client'`。
- ✅ 必须使用 Tailwind 语义 token（`bg-background`、`text-foreground`、`bg-primary` 等）保证明暗主题一致。
- ✅ 必须为交互元素提供可见 focus ring 与 `aria-label`（纯图标按钮）。
- ✅ 必须把服务端错误转成稳定的 JSON 结构：`{ ok: false, error: { code, message } }`。
- ✅ 必须保证 `pnpm typecheck` 与 `pnpm build` 0 错误后再宣告完成。
- ❌ 禁止使用 `any`、`@ts-ignore`、`@ts-expect-error` 掩盖类型问题。
- ❌ 禁止提交 `console.log`、调试代码、注释掉的旧实现。
- ❌ 禁止硬编码颜色（角色色值除外，必须来自数据模型中的 `Role.color`）。
- ❌ 禁止在客户端代码、响应体、URL 中出现 API Key。
- ❌ 禁止一次性生成整章业务代码；按需求文档逐模块实现。

---

## 4. 状态与数据边界

| 状态 | 存放位置 | 示例 |
|---|---|---|
| 跨页面共享的业务状态 | Zustand（`lib/store/`） | 当前课堂、生成进度、设置 |
| 单组件内的临时 UI 状态 | `useState` | 输入框内容、弹窗开关、当前题号 |
| 需要刷新后保留的课堂数据 | Dexie（`lib/db/`） | Classroom、Section、Scene |
| 密钥、模型选择、主题、语言 | localStorage（仅小对象） | `apiKey`、`modelId`、`theme` |

- ✅ 必须通过 `store` 的 action 修改全局状态，禁止组件直接 set 整个对象。
- ✅ 必须在 Dexie 中按 `Classroom` 聚合存取，禁止把大型 JSON 塞进 localStorage。
- ❌ 禁止用 React Context 传递课堂/生成进度等业务状态。

---

## 5. 安全与配置

- ✅ 必须把密钥放在 `.env.local`，模板写入 `.env.example`（只写变量名与说明）。
- ✅ 必须只在 Route Handler 中读取密钥并创建模型实例。
- ✅ 必须在 `.gitignore` 中保留 `.env.local`、`node_modules`、`.next`。
- ❌ 禁止提交真实密钥、`.env.local`、构建产物。
- ❌ 禁止在日志中打印密钥、完整请求头。

---

## 6. 工作流与里程碑

顺序执行，禁止并行推进多个里程碑；当前里程碑验收全绿才可进入下一个。

| 里程碑 | 范围 | 完成标准 |
|---|---|---|
| M0 脚手架 | Next.js 骨架、依赖、目录、HARNESS、核心需求文档、env/tsconfig | `pnpm dev` 打开首页、`pnpm typecheck` 0 错误、`pnpm build` 成功 |
| M1 MVP | 数据模型、设置与模型接入、三步生成、Dexie、播放引擎、Slide | 主题 → 生成 → 播放 Slide 端到端可演示 |
| M2 白板与测验 | Whiteboard 场景、Quiz 场景、混合播放 | 三种场景可混合完整播放 |
| M3 对话与 TTS | Q&A、LangGraph 讨论、TTS 同步 | 课堂有语音、可多角色讨论 |
| M4 工程化 | 错误处理、性能、standalone 部署、1 个扩展 | 可部署、可演示 |

工作循环：`READ → PLAN → CODE → VERIFY → COMMIT`。未读需求不写代码；未跑 typecheck 不宣布完成。

---

## 7. requirements 导航

| 文档 | 职责 |
|---|---|
| `requirements/00-overview.md` | 项目愿景、用户旅程、术语表、里程碑概述 |
| `requirements/01-tech-stack.md` | 选型决策、禁止替代品、目录结构、已知限制 |
| `requirements/02-architecture.md` | 分层架构、数据流、状态管理边界 |
| `requirements/03-data-model.md` | Classroom / Role / Section / Scene / Action 的 Zod schema（唯一类型来源） |
| `requirements/04-home-page.md` | 首页：主题输入、角色偏好、历史记录 |
| `requirements/05-settings-panel.md` | 设置面板：模型、API Key、音色、主题、语言 |
| `requirements/06-role-generation.md` | 角色生成接口与向导第一步 |
| `requirements/07-outline-generation.md` | 大纲生成接口与章节规则 |
| `requirements/08-action-generation.md` | 动作生成接口、并发限流、失败降级 |
| `requirements/09-classroom-playback.md` | 播放引擎状态机与课堂页 |
| `requirements/10-scene-slide.md` | Slide 场景渲染与 spotlight |
| `requirements/11-scene-whiteboard.md` | 白板场景与 SVG 虚拟坐标 |
| `requirements/12-scene-quiz.md` | 测验三阶段与评分 |
| `requirements/13-multi-agent-chat.md` | Q&A 与 LangGraph 讨论 |
| `requirements/14-non-functional.md` | 性能、安全、可访问性、响应式 |
| `requirements/15-milestones.md` | 里程碑拆分与推进原则 |

> M0 阶段已就位：00–04、06–09。其余文档随对应里程碑补齐，不得提前实现其功能。

---

## 8. 常用命令

```bash
pnpm dev        # 本地开发
pnpm build      # 生产构建
pnpm start      # 运行生产构建
pnpm typecheck  # tsc --noEmit
pnpm lint       # ESLint
```
