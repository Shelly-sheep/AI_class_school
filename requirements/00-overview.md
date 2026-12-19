# 00 · 项目总览与术语表

> 读者：AI 编码助手与项目开发者。开始任何模块前先读本文，再读对应模块文档。
> 本文只定义「是什么」和「边界」，不写技术选型细节（见 01）和接口细节（见各模块文档）。

## 1. 项目愿景

AIClassRoom 是 AI 驱动的互动课堂生成器：用户输入一个学习主题，系统自动生成 1 位老师与 2–4 位学生，生成 4–6 章课程大纲，并为每章并发生成场景与台词，最后在浏览器内播放 PPT、白板、随堂测验，并支持语音讲解与多角色讨论。

**是什么**
- 一个从「一句主题」到「一堂可播放的课」的生成器。
- 一个浏览器内运行的课堂播放器，数据落在本地 IndexedDB。
- 一个可演示、可部署的全栈 Next.js 应用。

**不是什么**
- 不是登录注册产品，没有用户体系。
- 不是视频录制、实时直播、课程搜索平台。
- 不是服务端课程库，课堂默认只存在用户浏览器。

## 2. 用户旅程

1. 用户打开首页，输入学习主题（5–500 字），选择角色偏好（自动 / 轻松 / 学术）。
2. 点击「生成课堂」进入生成向导。
3. 向导第一步：展示 AI 生成的角色卡片墙（1 位老师 + 2–4 位学生）。
4. 向导第二步：展示课程标题、摘要与 4–6 章大纲，每章标注场景类型。
5. 向导第三步：按章节并发生成场景与台词，显示分章进度；单章失败降级为占位，不阻塞整体。
6. 生成完成，课堂写入 IndexedDB，跳转课堂播放页。
7. 播放页按章节顺序播放 Slide / Whiteboard / Quiz；支持暂停、继续、停止、上下章。
8. 白板场景结束后可自动触发多角色讨论；用户也可随时提问，播放暂停，回答后可继续。
9. 测验场景中作答、揭示答案、查看解析与总分。

## 3. 核心术语

| 术语 | 一句话定义 | 对应代码位置 |
|---|---|---|
| Classroom | 一堂完整课堂的聚合根，含角色、章节、元信息与创建时间 | `lib/types/classroom.ts` · `ClassroomSchema`；`lib/db/` |
| Role | 课堂中的说话角色，分 `teacher` / `student`，含名字、表情头像、颜色、人设、说话风格 | `lib/types/classroom.ts` · `RoleSchema` |
| Section | 课程大纲中的一章，含标题、摘要、场景类型与场景数据 | `lib/types/classroom.ts` · `SectionSchema` |
| Scene | 一章的具体内容载体，是 Slide / Whiteboard / Quiz 三种之一的可辨识联合 | `lib/types/classroom.ts` · `SceneSchema` |
| Action | 播放引擎可执行的最小动作，共 6 种：`speech` / `spotlight` / `wb_open` / `wb_draw_text` / `wb_draw_shape` / `wb_clear` | `lib/types/classroom.ts` · `ActionSchema` |
| Pipeline | 三步内容生成管线：角色 → 大纲 → 分章动作，含并发限流与失败降级 | `lib/ai/prompts/tasks/`、`app/api/generate-*/route.ts` |
| PlaybackEngine | 消费 Action 序列、驱动场景播放的有限状态机 | `lib/playback/` |
| Generation Wizard | 三步生成向导页面，负责进度展示与错误提示 | `app/generate/page.tsx`、`components/wizard/` |

## 4. 里程碑概述

| 里程碑 | 包含模块编号 | 目标 |
|---|---|---|
| M0 脚手架 | 无功能模块 | Next.js 骨架、依赖、目录、HARNESS、核心需求文档、env/tsconfig 就位 |
| M1 MVP | 03 数据模型、05 设置面板、06 角色生成、07 大纲生成、08 动作生成、09 播放引擎、10 Slide 场景 | 主题 → 生成 → 播放 Slide 端到端跑通 |
| M2 白板与测验 | 11 白板场景、12 测验场景 | 三种场景可混合完整播放 |
| M3 对话与 TTS | 13 多智能体对话、TTS 接入 | 课堂有语音、可 Q&A、可多角色讨论 |
| M4 工程化与扩展 | 14 非功能需求、1 个扩展功能 | 可部署、可演示、有亮点 |

> 推进原则：里程碑顺序执行，当前里程碑验收全绿才可进入下一个；禁止并行推进多个里程碑。

## 5. 全局约束

- 所有业务类型来自 `lib/types/classroom.ts` 的 Zod schema，通过 `z.infer` 推导。
- LLM 输出必须经 Zod 校验；校验失败走降级路径，不允许把未校验数据写入 Dexie。
- 课堂数据只存浏览器 IndexedDB；API Key 只存 `.env.local` 或浏览器 localStorage，不进代码库。
- 页面默认 Server Component；涉及状态、事件、浏览器 API 的组件才加 `'use client'`。

## 6. 验收标准

- [ ] 新人读完本文能说清「用户从首页到完成测验」的完整路径。
- [ ] 7 个术语均能在代码目录中找到对应位置。
- [ ] 每个里程碑能对应到明确的 requirements 文档编号。
