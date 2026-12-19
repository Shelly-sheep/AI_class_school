# AIClassRoom

AI 驱动的互动课堂生成器：输入一个学习主题，AI 生成 1 位老师 + 2–4 位学生，生成 4–6 章大纲，并发生成每章场景与台词，最后在浏览器内播放 PPT、白板与随堂测验。

![首页](images/01-首页.png)
![生成角色](images/02-生成课堂角色.png)
![课堂主界面](images/05-课堂主界面.png)
![互动白板](images/10-课堂互动白板.png)

## 技术栈

- Next.js 16 App Router + TypeScript strict
- Tailwind CSS 4 + shadcn/ui
- Zustand + Immer
- Zod
- Vercel AI SDK
- LangGraph
- Dexie（IndexedDB）

## 快速开始

```bash
git clone <repo-url> && cd AI_class_school
pnpm install
cp .env.example .env.local   # 填入至少一个 LLM API Key
pnpm dev
```

打开 <http://localhost:3000>。

## 环境变量

| 变量 | 对应服务 | 是否必填 |
|---|---|---|
| `OPENAI_API_KEY` | OpenAI | 使用 OpenAI 时必填 |
| `ANTHROPIC_API_KEY` | Anthropic Claude | 使用 Claude 时必填 |
| `GOOGLE_API_KEY` | Google Gemini | 使用 Gemini 时必填 |
| `DEFAULT_MODEL_ID` | 默认模型 `provider/model-name` | 是 |

## 当前进度

M0 脚手架完成：可运行 Next.js 骨架、核心依赖、目录规范、HARNESS 与核心需求文档。业务功能从 M1 开始实现，详见 `requirements/`。
