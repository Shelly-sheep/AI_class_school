# 04 · 首页需求

> 依赖 `requirements/03-data-model.md`。参考截图：`images/01-首页.png`、`images/01-首页-角色选择.png`、`images/01-首页-设置.png`。
> 首页是生成入口，不做登录注册、课程搜索、分享。

## 1. 页面目标

用户输入学习主题、选择角色偏好，点击进入三步生成向导。首页同时提供设置入口与最近课堂入口。

## 2. 布局

```
┌──────────────────────────────────────────────────────────────┐
│  AIClassRoom                              [语言] [主题] [设置] │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│            把任何主题，变成一堂会说话的课                      │
│                                                              │
│      ┌────────────────────────────────────────────────┐      │
│      │ 输入学习主题（5–500 字）                        │      │
│      │                                                │      │
│      └────────────────────────────────────────────────┘      │
│      12/500                                 [生成课堂 →]      │
│                                                              │
│      试试这些： [光合作用] [牛顿第二定律] [TCP 三次握手]       │
│                                                              │
│      角色偏好：  (●) 自动   ( ) 轻松   ( ) 学术               │
│                                                              │
│      最近课堂                                                  │
│      ┌────────────┐ ┌────────────┐ ┌────────────┐            │
│      │ 主题 / 章节数│ │ ...        │ │ ...        │            │
│      └────────────┘ └────────────┘ └────────────┘            │
└──────────────────────────────────────────────────────────────┘
```

约束：
- 桌面端主内容最大宽度 `max-w-3xl` 居中；最小支持 768px 宽度。
- 移动端（<768px）单列，历史卡片横向滚动。

## 3. 组件清单

| 组件 | 路径 | 职责 |
|---|---|---|
| `HomePage` | `app/page.tsx` | Server Component 外壳，渲染标题与表单 |
| `TopicForm` | `components/home/topic-form.tsx` | 主题输入、字数统计、角色偏好、提交 |
| `ExampleTopics` | `components/home/example-topics.tsx` | 示例主题快捷填充 |
| `HistoryList` | `components/home/history-list.tsx` | 读取 Dexie 最近 5 条课堂 |
| `SettingsSheet` | `components/home/settings-sheet.tsx` | 右侧滑出设置面板（见 05） |
| `ThemeToggle` | `components/home/theme-toggle.tsx` | 亮/暗主题切换 |
| `LanguageToggle` | `components/home/language-toggle.tsx` | 中/英切换 |

## 4. 交互规则

1. **主题输入**
   - 长度按 `trim().length` 计算；<5 字或 >500 字时「生成课堂」按钮 `disabled`。
   - 字数提示实时显示 `N/500`；超限时提示文字变红。
   - 输入框支持 `Cmd/Ctrl + Enter` 提交。
2. **角色偏好**
   - 三选一：`auto`（默认）/ `casual` / `academic`，用 shadcn `RadioGroup` 或等价可访问控件。
   - 选择结果写入生成请求，写入 `Classroom.rolePreference`。
3. **示例主题**
   - 至少 3 个；点击后把文本填入输入框，并把光标移到文本末尾（`selectionStart = value.length`），输入框获得焦点。
4. **最近课堂**
   - 从 Dexie 读取，按 `updatedAt` 倒序取 5 条。
   - 卡片显示主题、章节数、更新时间；点击跳到 `/classroom/[id]`。
   - 无记录时显示空态文案，不显示空卡片。
   - 刷新页面后记录仍存在。
5. **进入向导**
   - 点击后按钮进入 loading（`disabled` + spinner），路由跳转 `/generate?topic=...&pref=...`。
   - 跳转参数必须 `encodeURIComponent`；禁止把主题写进 localStorage 传递。
6. **设置入口**
   - 点击右上角设置按钮，Sheet 从右侧滑入（见 `05-settings-panel.md`）。

## 5. i18n key 清单

| key | 中文 | 英文 |
|---|---|---|
| `home.title` | 把任何主题，变成一堂会说话的课 | Turn any topic into a talking classroom |
| `home.topic.label` | 学习主题 | Learning topic |
| `home.topic.placeholder` | 例如：为什么天空是蓝色的 | e.g. Why is the sky blue |
| `home.topic.counter` | {{count}}/500 | {{count}}/500 |
| `home.topic.tooShort` | 至少输入 5 个字 | At least 5 characters |
| `home.example.title` | 试试这些 | Try these |
| `home.preference.label` | 角色偏好 | Role preference |
| `home.preference.auto` | 自动 | Auto |
| `home.preference.casual` | 轻松 | Casual |
| `home.preference.academic` | 学术 | Academic |
| `home.submit` | 生成课堂 | Generate classroom |
| `home.submit.loading` | 正在进入… | Entering… |
| `home.history.title` | 最近课堂 | Recent classrooms |
| `home.history.empty` | 还没有生成过课堂 | No classrooms yet |
| `home.history.meta` | {{sections}} 章 · {{time}} | {{sections}} sections · {{time}} |

## 6. 验收标准

- [ ] 输入 4 个字时生成按钮为 `disabled`；输入 5 个字后按钮可用。
- [ ] 输入超过 500 字时按钮禁用且显示错误提示。
- [ ] 点击示例主题后输入框值为该主题，且光标位于末尾。
- [ ] 角色偏好切换后，提交请求体中的 `rolePreference` 与选择一致。
- [ ] 生成课堂后刷新首页，「最近课堂」仍显示该课堂（IndexedDB 持久化）。
- [ ] 最近课堂最多显示 5 条，按 `updatedAt` 倒序。
- [ ] 点击生成按钮后出现 loading 且无法重复提交，最终 URL 为 `/generate?topic=...`。
- [ ] 暗色模式下文字、边框、按钮对比度正常，无硬编码浅色背景。
- [ ] 768px 宽度下无横向滚动，主表单不溢出。
