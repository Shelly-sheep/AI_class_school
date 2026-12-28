# AIClassRoom · AI 互动课堂生成器

输入一个学习主题，AI 生成 **1 位老师 + 2–4 位学生**、**4–6 章课程大纲**，并发生成每章的 PPT / 白板 / 随堂测验，最后在浏览器里播放一堂**有语音、可提问、可多角色讨论**的课。

> 不依赖服务端数据库：课堂数据与用量记录保存在浏览器 IndexedDB（Dexie），刷新与重开浏览器仍可继续。

---

## 功能

- **三步生成**：角色 → 大纲 → 分章场景，单章失败不影响其他章节。
- **三种场景混合播放**：Slide 逐条 spotlight、Whiteboard 按动作绘制 SVG、Quiz 答题 / 揭示 / 解析 / 重做。
- **播放引擎**：`idle → ready → playing ⇄ paused → finished`，暂停/继续/停止与音频同步。
- **Q&A**：课堂中向老师提问，自动暂停播放，回复后可继续。
- **多角色讨论**：白板结束后由 LangGraph 触发老师 + 学生轮转，默认最多 5 轮。
- **TTS**：OpenAI TTS 或本地 IndexTTS；失败时静默降级为字幕节奏，不阻断课堂。
- **用量与成本监控**：每次角色/大纲/章节/问答/讨论生成后记录 token 与按公开价格估算的费用，`/usage` 提供汇总卡片、7 天趋势图与分场景/分模型明细。
- **工程化**：Zod 校验、错误边界、加载/空态/重试、暗色模式、移动端对话面板、standalone 部署。

---

## 5 分钟快速开始

前置：Node.js 20+、pnpm 10+。

```bash
git clone <repo-url> && cd AI_class_school
pnpm install
cp .env.example .env.local    # 至少填写一个 LLM API Key
pnpm dev
```

打开 <http://localhost:3000>，输入主题（≥5 字）→ 生成课堂。

最小可用配置（DeepSeek 示例）：

```dotenv
DEEPSEEK_API_KEY=sk-xxxx
DEFAULT_MODEL_ID=deepseek/deepseek-chat
```

也可以在页面右上角 **设置** 中临时填写 API Key 并「测试连接」；Key 只保存在当前浏览器。

---

## 环境变量

| 变量 | 说明 | 必填 |
|---|---|---|
| `DEFAULT_MODEL_ID` | 默认模型，格式 `provider/model-name` | 是 |
| `DEEPSEEK_API_KEY` | DeepSeek（OpenAI 兼容） | 使用 DeepSeek 时 |
| `DASHSCOPE_API_KEY` | 通义千问 DashScope（OpenAI 兼容） | 使用 Qwen 时 |
| `OPENAI_API_KEY` | OpenAI，同时用于 OpenAI TTS | 使用 OpenAI 时 |
| `OPENAI_BASE_URL` | OpenAI 兼容网关地址 | 可选 |
| `ANTHROPIC_API_KEY` | Anthropic Claude | 使用 Claude 时 |
| `GOOGLE_API_KEY` | Google Gemini | 使用 Gemini 时 |
| `INDEXTTS_BASE_URL` | 本地 IndexTTS 服务地址（提供 `POST /tts`） | 可选 |

模板见 [.env.example](.env.example)。生产环境请使用系统环境变量注入，不要把密钥写进 `.env` / `.env.production`。

---

## 架构

```mermaid
flowchart TB
  subgraph Browser["浏览器"]
    UI["Server / Client Components<br/>首页 · 向导 · 课堂播放器"]
    Store["Zustand<br/>课堂 / 播放 / 设置"]
    DB[("Dexie<br/>IndexedDB 课堂数据")]
    TTS["TTS 播放器<br/>缓存 · 暂停 · 降级"]
    UI <--> Store
    UI <--> DB
    UI <--> TTS
  end

  subgraph Server["Next.js Route Handlers"]
    API["/api/generate-roles<br/>/api/generate-outline<br/>/api/generate-actions<br/>/api/chat · /api/discussion<br/>/api/tts · /api/health"]
    Zod["Zod 校验"]
    LG["LangGraph StateGraph<br/>teacher / student 轮转"]
    API --> Zod
    API --> LG
  end

  subgraph External["外部服务"]
    LLM["LLM Provider<br/>OpenAI / Claude / Gemini / DeepSeek / Qwen"]
    Voice["TTS Provider<br/>OpenAI / IndexTTS"]
  end

  UI -- "fetch JSON" --> API
  API --> LLM
  API --> Voice
```

生成数据流：

```
首页主题
  → /generate 向导
  → /api/generate-roles → 角色
  → /api/generate-outline → 大纲
  → /api/generate-actions × N（并发 ≤ 3）→ 场景
  → Dexie 保存 Classroom
  → /classroom/[id] 播放
```

播放数据流：

```
Classroom → PlaybackEngine → Action handlers
  → Zustand 快照 → React 增量渲染
  → 台词同时交给 TTS 播放器（失败降级字幕节奏）
```

---

## 常用命令

| 命令 | 说明 |
|---|---|
| `pnpm dev` | 本地开发 |
| `pnpm build` | 生产构建（自动生成 standalone 并复制静态资源） |
| `pnpm start` | 运行 standalone 产物（`node .next/standalone/server.js`） |
| `pnpm typecheck` | TypeScript 检查 |
| `pnpm lint` | ESLint |
| `pnpm test:unit` | 40 项纯逻辑 / 渲染 / 用量统计单元测试 |

生产构建与部署：

```bash
pnpm build
PORT=3000 HOSTNAME=0.0.0.0 pnpm start
curl http://127.0.0.1:3000/api/health
```

完整方案（nginx + systemd + TLS + 回滚）见 **[部署文档](docs/DEPLOYMENT.md)**。

---

## 目录

```
app/                    页面与 Route Handlers
  error.tsx             路由级错误边界（重试）
  global-error.tsx      根布局错误兜底
  classroom/[id]/       课堂播放页
  usage/                用量与成本看板
  api/health            部署健康检查
components/
  classroom/            播放器、控制条、侧栏
  scene/                Slide / Whiteboard / Quiz
  wizard/               三步生成向导
  chat/                 Q&A 与讨论
  usage/                用量卡片、SVG 趋势图
lib/
  types/                Zod schema 与类型（唯一来源）
  ai/                   模型工厂、提示词、错误映射、价格表
  playback/             播放引擎、Action handlers、语音节奏
  orchestration/        LangGraph 讨论图
  db/                   Dexie 读写（课堂 + 用量）
  usage/                用量汇总与格式化
  store/                Zustand
deploy/                 nginx / systemd / 发布脚本
docs/                   部署文档与演示脚本
requirements/           模块规格
```

---

## 演示

- 全功能页面预览：[docs/preview/index.html](docs/preview/index.html)
- 5 分钟演示脚本与镜头表：[docs/DEMO.md](docs/DEMO.md)
- 建议演示顺序：首页生成 → Slide → Whiteboard（自动讨论）→ Q&A → Quiz → 用量看板 → 暗色模式 / 移动端 → 健康检查。

---

## 边界与已知限制

- 不做登录、实时直播、服务端数据库；课堂数据与用量记录只属于当前浏览器。
- 用量费用按供应商公开价格估算，实际账单以供应商为准；未知模型按 $0 展示。
- 生成质量依赖所选模型；结构化输出不合法时会返回可读错误并支持重试。
- TTS 需要可用供应商；未配置或额度不足时自动降级为字幕节奏并提示一次。
- 浏览器首次播放需要用户手势，自动播放被拦截时会回退字幕节奏。

---

## License

仅用于课程项目演示。
