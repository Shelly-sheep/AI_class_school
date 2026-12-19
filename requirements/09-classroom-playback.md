# 09 · 课堂播放引擎需求

> 依赖 `requirements/03-data-model.md` 的 `Scene` / `Action` 类型。参考截图：`images/05-课堂主界面.png`、`images/06-课堂左侧PPT页面.png`、`images/07-课堂老师介绍.png`、`images/08-课堂学生介绍.png`。

## 1. 目标

播放引擎消费当前章节的 Action 序列，按顺序驱动 Slide / Whiteboard / Quiz 三类场景。M1 只做顺序播放与章节切换，不做快进、倍速、倒退。

## 2. 状态机

```
idle ──load()──▶ ready ──play()──▶ playing ──最后动作完成──▶ finished
                                   │  ▲
                            pause()│  │resume()
                                   ▼  │
                                  paused
任意状态 ──stop()──▶ ready
```

| 状态 | 含义 | 允许的转换 |
|---|---|---|
| `idle` | 未加载课堂 | `load()` → `ready` |
| `ready` | 已加载，停在章节开头 | `play()` → `playing`，`nextSection()/prevSection()` 停留 `ready` |
| `playing` | 正在执行 action | `pause()` → `paused`，`stop()` → `ready`，动作耗尽 → `finished` |
| `paused` | 已暂停，保留当前进度 | `resume()` → `playing`，`stop()` → `ready` |
| `finished` | 全部章节播放完成 | `stop()` → `ready` |

禁止出现 `idle` 直接 `paused`、`finished` 直接 `playing` 等非法转换；状态变更必须经过 Zustand action。

## 3. 接口定义

`lib/playback/engine.ts`：

```ts
export type PlaybackStatus =
  | "idle"
  | "ready"
  | "playing"
  | "paused"
  | "finished";

export interface ActionHandler {
  /** 必须 async；引擎 await 完成后才执行下一个 action */
  (action: Action, context: PlaybackContext): Promise<void>;
}

export interface PlaybackEngine {
  load(classroom: Classroom): void;
  play(): Promise<void>;
  pause(): void;
  resume(): Promise<void>;
  stop(): void;
  nextSection(): Promise<void>;
  prevSection(): Promise<void>;
  getStatus(): PlaybackStatus;
  getCurrentSectionIndex(): number;
}
```

`ActionHandler` 设计原则：
- 每个 handler 必须返回 `Promise`，引擎串行 `await`；禁止 fire-and-forget。
- handler 内所有等待必须可被 `stop()` 唤醒（可中断 sleep + `AbortSignal`）。
- handler 只更新播放相关状态（当前台词、高亮、白板元素），不直接改课堂数据。

## 4. 暂停 / 继续 / 停止行为

1. **暂停不截断**：`pause()` 在当前 action 完成后生效；若当前是 `speech`，必须等该句字幕展示时长结束；不得在台词中途冻结。
2. **继续不从头**：`resume()` 从下一个未执行的 action 接续；当前章节索引与 action 游标保持不变。
3. **停止要唤醒**：`stop()` 必须唤醒所有挂起的 `await`（包括 sleep 与网络等待），让 `play()` 干净返回并把状态置为 `ready`；禁止遗留后台循环。
4. **单循环约束**：同一时刻只允许一个 `play()` 循环；重复调用 `play()` 必须直接返回，禁止两个循环并行推进。
5. **失败章节跳过**：`status === 'failed'` 或 `scene === null` 的章节直接跳到下一章，不报错、不阻塞。

## 5. 课堂页结构

```
┌──────────────────────────────────────────────────────────────┐
│ 顶栏：课程主题 · 当前章节 · 角色头像组 · 设置                  │
├──────────────┬────────────────────────────────┬──────────────┤
│ 章节侧边栏    │ 场景区                          │ 对话/笔记面板 │
│ 01 Slide  ●  │  Slide：标题 + bullets           │ 消息列表      │
│ 02 白板      │  Whiteboard：SVG 画布            │ 输入框        │
│ 03 测验      │  Quiz：封面/答题/结果            │               │
├──────────────┴────────────────────────────────┴──────────────┤
│ 控制条：上一节 · 播放/暂停 · 停止 · 下一节 · 进度              │
└──────────────────────────────────────────────────────────────┘
```

- 章节侧边栏高亮当前章节；`failed` 章节置灰且不可进入。
- 场景区由 `SceneRenderer` 按 `scene.type` 分发，禁止所有场景塞进一个组件。
- 控制条按钮必须带 `aria-label`；播放/暂停图标随状态切换。
- 页面加载时从 Dexie 按路由 `id` 读取课堂；不存在时展示「课堂不存在」空态。

## 6. 验收标准

- [ ] `/classroom/[id]` 刷新后能从 IndexedDB 恢复课堂与当前章节。
- [ ] 播放中点击暂停，当前台词完整播完才停下，不出现半句冻结。
- [ ] 暂停后点击继续，从下一句台词开始，不重复已播内容。
- [ ] 播放中点击停止，状态变为 `ready`，无残留定时器或后台循环。
- [ ] 快速连点播放按钮不会出现两条并行播放循环（Network/Console 无线程错乱）。
- [ ] 点击下一节 / 上一节能正确切换场景并重置 action 游标。
- [ ] `failed` 章节被自动跳过，课堂其余部分正常播放。
- [ ] 全部章节结束后状态为 `finished`，控制条显示「重新播放」。
- [ ] 课堂页 1280px 与 1920px 宽度下三栏布局不重叠、不溢出。
