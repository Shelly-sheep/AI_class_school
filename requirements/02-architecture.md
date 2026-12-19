# 02 · 系统架构

> 依赖 `requirements/00-overview.md` 与 `requirements/01-tech-stack.md`。
> 本文定义分层、目录与数据流；具体字段见 `03-data-model.md`，接口细节见各功能模块文档。

## 1. 整体架构

```
┌──────────────────────────── 浏览器 ────────────────────────────┐
│  Server Components（静态布局、首屏）                            │
│  Client Components（输入、向导、播放、对话）                     │
│    ├── Zustand：课堂/生成进度/设置                              │
│    ├── useState：局部 UI 状态                                   │
│    └── Dexie：Classroom 持久化（IndexedDB）                     │
└───────────────┬───────────────────────────────┬────────────────┘
                │ fetch（JSON，Zod 校验）         │ 直接读写
                ▼                               ▼
┌──────────────────────── Next.js Route Handler ────────────────┐
│  /api/verify-model  /api/generate-roles                        │
│  /api/generate-outline  /api/generate-actions                  │
│  /api/chat  /api/quiz-grade  /api/tts                          │
│    ├── lib/ai/providers.ts（getModel）                         │
│    ├── lib/ai/prompts/tasks/*（提示词）                         │
│    ├── lib/orchestration/*（LangGraph）                        │
│    └── Zod 校验请求与 LLM 输出                                  │
└───────────────┬───────────────────────────────────────────────┘
                ▼
        LLM Provider（OpenAI / Anthropic / Google / OpenAI 兼容）
```

约束：
- 浏览器不直接调用 LLM，所有模型请求经 Route Handler。
- Route Handler 不读写 IndexedDB，持久化只发生在浏览器。
- LangGraph 只在服务端运行，输出经 Zod 后返回。

## 2. 目录结构（四级）

```
app/
  layout.tsx                        根布局：字体、主题 Provider、Toaster
  page.tsx                          首页（Server Component 外壳）
  globals.css                       Tailwind 入口与主题 token
  generate/
    page.tsx                        三步生成向导（Client）
  classroom/
    [id]/
      page.tsx                      课堂播放页（Client，按 id 从 Dexie 读取）
  api/
    verify-model/route.ts           测试模型连通性
    generate-roles/route.ts         生成角色
    generate-outline/route.ts       生成大纲
    generate-actions/route.ts       生成单章场景与动作
    chat/route.ts                   Q&A 流式回复
    quiz-grade/route.ts             简答题评分
    tts/route.ts                    文本转语音

components/
  ui/                               shadcn/ui 组件（button、card、sheet 等）
  home/
    topic-form.tsx                  主题输入与角色偏好
    history-list.tsx                最近课堂列表
  wizard/
    role-cards.tsx                  角色卡片墙
    outline-list.tsx                大纲列表
    generation-progress.tsx         分章生成进度
  classroom/
    classroom-shell.tsx             课堂页三栏布局
    playback-controls.tsx           播放控制条
    section-sidebar.tsx             章节导航
  scene/
    scene-renderer.tsx              按 sceneType 分发
    slide-scene.tsx                 Slide 渲染
    whiteboard-canvas.tsx           白板 SVG 画布
    quiz/
      quiz-cover.tsx                测验封面
      quiz-answering.tsx            答题
      quiz-result.tsx               结果与解析
  chat/
    chat-panel.tsx                  对话面板
    message-bubble.tsx              单条消息

lib/
  types/classroom.ts                Zod schema 与推导类型（唯一来源）
  ai/
    providers.ts                    getModel(modelId)
    prompts/
      system.ts                     通用 system prompt
      tasks/
        gen-roles.ts                角色生成提示词
        gen-outline.ts              大纲生成提示词
        gen-actions.ts              动作生成提示词
  db/
    database.ts                     Dexie 实例与表定义
    classrooms.ts                   Classroom 读写封装
  store/
    classroom-store.ts              当前课堂与播放状态
    generation-store.ts             生成进度
    settings-store.ts               API Key、模型、主题、语言
  playback/
    engine.ts                       PlaybackEngine 状态机
    handlers.ts                     ActionHandler 实现
    semaphore.ts                    并发限流工具
  orchestration/
    classroom-graph.ts              LangGraph 状态图
  utils.ts                          cn() 等通用函数

requirements/                       需求文档（本目录）
images/                             参考截图（只读）
public/                             静态资源
```

## 3. 三条数据流

### 3.1 生成阶段

```
首页表单
  → POST /api/generate-roles（topic, rolePreference, modelId）
  → Route Handler：Zod 校验请求 → getModel → generateObject(RoleListSchema)
  → 服务端补全 id/kind → Zod.parse → JSON 响应
  → 前端写入 Zustand（生成中课堂）
  → POST /api/generate-outline（topic, roles, modelId）
  → POST /api/generate-actions × N 章（并发 ≤3，Semaphore）
  → 全部完成后组装 Classroom → Dexie.classrooms.put()
  → router.push(`/classroom/${id}`)
```

### 3.2 播放阶段

```
/classroom/[id] 挂载
  → Dexie.classrooms.get(id) → Zod.parse
  → Zustand 初始化当前课堂与当前章节
  → PlaybackEngine.play()
      → 遍历 Section.scene.actions
      → 每种 action 调用对应 handler（async，await 完成后继续）
      → handler 更新 Zustand（当前台词、高亮 bullet、白板元素）
  → React 订阅 Zustand 增量渲染
```

### 3.3 对话阶段

```
用户发送消息
  → 播放引擎 pause()
  → POST /api/chat（streamText，X-Speaker-Id 标记发言角色）
  → 客户端 buffer 增量渲染消息
  → 用户点击「继续播放」→ engine.resume()
```

白板章节结束后触发讨论：`POST /api/discussion` → LangGraph 多轮轮转 → 返回消息数组 → 面板逐条播放，播放引擎保持暂停。

## 4. 状态管理边界

| 存放位置 | 放什么 | 例子 |
|---|---|---|
| Zustand | 跨组件/跨页面业务状态 | `currentClassroom`、`playbackStatus`、`generationStep`、`apiKey`、`modelId` |
| React `useState` | 单组件临时 UI 状态 | 首页输入框内容、设置面板开关、当前题号、是否揭示答案 |
| Dexie | 需要刷新/重开仍存在的课堂数据 | `Classroom` 聚合（角色、章节、场景、动作） |
| localStorage | 小体积、需持久化的偏好 | `apiKey`、`modelId`、`theme`、`language` |

规则：
- ✅ 必须通过 store action 更新 Zustand；组件禁止整体替换 store 对象。
- ✅ 必须在写入 Dexie 前 `ClassroomSchema.parse()`，读取后再次 parse。
- ❌ 禁止把 `Classroom` 大对象写入 localStorage。
- ❌ 禁止用 React Context 传递课堂、生成进度、播放状态。

## 5. 错误处理边界

- Route Handler：捕获异常，返回 `{ ok: false, error: { code, message } }`，不泄露堆栈与密钥。
- 生成管线：单章失败写入 `status: 'failed'` 的占位章节，其他章节继续。
- 播放引擎：`failed` 章节直接跳过，不中断整堂课。
- 客户端：请求失败展示可读提示与重试按钮，禁止静默失败。

## 6. 验收标准

- [ ] `pnpm dev` 可启动，首页返回 200。
- [ ] 目录结构与本文一致（M0 允许空目录，但不得出现禁用目录）。
- [ ] `pnpm typecheck` 0 错误。
- [ ] 浏览器 Network 中看不到任何 LLM 直连请求，模型请求均走 `/api/*`。
- [ ] 组件中不存在 `localStorage.setItem('classroom', ...)` 之类的大对象直存。
