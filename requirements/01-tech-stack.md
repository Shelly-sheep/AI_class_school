# 01 · 技术选型

> 本文是技术栈的唯一决策记录。凡与本文冲突的写法一律禁止；确需替换必须先修改本文并说明理由。

## 1. 选型决策表

| 分类 | 选用库 | 禁止替代品 | 选型理由 |
|---|---|---|---|
| 框架 | Next.js 16 App Router | Pages Router、Express、NestJS | 页面与 Route Handler 同仓，前后端一体，部署简单 |
| 语言 | TypeScript（strict） | 关闭 strict、`any` 逃生舱 | 编译期发现类型错误，配合 Zod 形成双重约束 |
| UI 组件 | shadcn/ui（Base UI 底座） | Ant Design、MUI、Chakra UI | 源码可控、Tailwind 语义 token 直接支持明暗主题 |
| 样式 | Tailwind CSS 4 | CSS Modules、styled-components、Sass | 原子类 + 语义 token，避免样式文件与组件分裂 |
| 状态管理 | Zustand + Immer | Redux、MobX、跨组件 React Context | 轻量、无 Provider 嵌套，Immer 保证不可变更新 |
| Schema 校验 | Zod | Yup、Joi、手写 validator | 运行时校验 LLM 输出，`z.infer` 推导唯一类型来源 |
| LLM 调用 | Vercel AI SDK | 直接 `fetch` 调 LLM、在组件内调 SDK | 统一 `generateObject` / `streamText` 接口，切换供应商成本低 |
| 多智能体编排 | LangGraph `StateGraph` | 手写 while 循环、其他编排框架 | 节点 + 条件边表达角色轮转，轮数与终止条件显式 |
| 本地持久化 | Dexie（IndexedDB） | localStorage 直存大对象、后端数据库 | 容量大、异步 API、支持结构化查询，课堂数据可离线恢复 |
| 动画 | motion | CSS keyframes 堆叠、jQuery animate | 声明式动画，便于控制入场与播放节奏 |
| 图标 | lucide-react | Font Awesome、iconfont | 与 shadcn/ui 风格一致，按需引入 |
| 通知 | sonner | 自建 Toast、alert | shadcn/ui 推荐，API 简单 |
| 国际化 | i18next + react-i18next | 手写字典、next-intl | 运行时切换语言，文案集中管理 |
| 主题 | next-themes | 手写 localStorage 主题逻辑 | 支持系统主题、无闪烁切换 |
| 包管理 | pnpm | npm、yarn | 硬链接节省空间，lockfile 稳定 |

## 2. 版本基线

以 `package.json` 实际安装版本为准，M0 基线：

| 包 | 版本 |
|---|---|
| next | 16.5.x |
| react / react-dom | 19.3.x |
| typescript | 5.x |
| tailwindcss | 4.3.x |
| zod | 4.6.x |
| zustand | 5.1.x |
| dexie | 4.4.x |
| ai | 7.1.x |
| @ai-sdk/openai 等 | 4.0.x |
| @langchain/langgraph | 1.8.x |

> 升级主版本前必须先跑通 `pnpm typecheck` 与 `pnpm build`，并在提交信息中注明升级原因。

## 3. 目录结构（两级）

```
app/                          Next.js App Router
  (routes)/                   页面路由分组
  api/                        Route Handler（服务端）
components/                   展示与交互组件
  ui/                         shadcn/ui 基础组件
  home/ wizard/ classroom/ scene/ chat/   业务组件
lib/                          纯逻辑与类型
  types/ db/ store/ ai/ playback/ orchestration/
requirements/                 需求文档（开发前必读）
images/                       需求参考截图（只读）
public/                       静态资源
```

完整四级目录与文件职责见 `requirements/02-architecture.md`。

## 4. 环境变量

| 变量 | 对应服务 | 是否必填 |
|---|---|---|
| `OPENAI_API_KEY` | OpenAI | 否（使用 OpenAI 时必填） |
| `OPENAI_BASE_URL` | OpenAI 兼容网关地址 | 否 |
| `ANTHROPIC_API_KEY` | Anthropic Claude | 否（使用 Claude 时必填） |
| `GOOGLE_API_KEY` | Google Gemini | 否（使用 Gemini 时必填） |
| `DEEPSEEK_API_KEY` | DeepSeek | 否（使用 DeepSeek 时必填） |
| `DASHSCOPE_API_KEY` | 通义千问 DashScope | 否（使用 Qwen 时必填） |
| `DEFAULT_MODEL_ID` | 默认模型标识（`provider/model-name`） | 是 |
| `INDEXTTS_BASE_URL` | 本地 IndexTTS 服务地址（可选，提供 `POST /tts`） | 否 |

- 真实值只写 `.env.local`；`.env.example` 只保留变量名与占位符。
- 服务端读取环境变量，客户端不得读取（`NEXT_PUBLIC_` 前缀仅限非敏感配置）。

## 5. 已知限制

- IndexedDB 只存在当前浏览器，不跨设备同步；清理浏览器数据会丢失课堂。
- 无用户认证与权限系统，不能区分用户、不能多人协作。
- TTS 依赖第三方服务；失败时只降级为字幕节奏，不阻塞播放。
- 浏览器自动播放策略要求用户先产生交互，语音可能被拦截一次。
- LLM 输出存在不稳定性，必须依赖 Zod 校验与失败降级，不能假设一次成功。

## 6. 验收标准

- [ ] `package.json` 中不存在决策表「禁止替代品」列出的任何依赖。
- [ ] `pnpm typecheck` 0 错误，`pnpm build` 成功。
- [ ] 两套主题（亮/暗）均由 Tailwind 语义 token 驱动，组件内无硬编码主题色。
- [ ] `.env.example` 与本文环境变量表一致，且不含真实密钥。
