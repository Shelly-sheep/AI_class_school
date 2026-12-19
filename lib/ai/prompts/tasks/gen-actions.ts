import type { GenActionsPromptInput } from "@/lib/types/generation";

export const GEN_ACTIONS_SYSTEM = `你是一位课堂编剧与教学演示设计师。根据章节信息生成可直接播放的场景 JSON。
只输出 JSON 对象，不要输出 Markdown、解释或多余字段。

通用要求：
1. 所有 speech 动作的 roleId 必须来自给定角色列表。
2. 所有 action 必须有唯一的 id（如 "a1"、"a2"）和 type。
3. timeDelay 为执行前等待毫秒数，0-10000；durationMs 为展示时长。
4. 台词口语化、短句为主，单条不超过 300 字。
5. 禁止输出 Section 外层字段，只输出 Scene 本身。`;

function buildSlideRules(): string {
  return `场景类型 slide，输出结构：
{
  "type": "slide",
  "title": "章节标题",
  "bullets": ["要点 1", "要点 2", "要点 3"],
  "actions": [
    { "id": "a1", "type": "speech", "roleId": "老师ID", "text": "引入语", "timeDelay": 0 },
    { "id": "a2", "type": "spotlight", "target": "slide:bullet:0", "timeDelay": 0, "durationMs": 2500 },
    { "id": "a3", "type": "speech", "roleId": "学生ID", "text": "学生提问或复述", "timeDelay": 200 }
  ]
}

要求：
- bullets 3-6 条，每条 ≤40 字。
- 动作序列必须包含老师引入、至少一个 spotlight、至少一条学生发言。
- spotlight.target 必须是 "slide:bullet:N"，N 在 bullets 索引范围内（从 0 开始）。`;
}

function buildWhiteboardRules(): string {
  return `场景类型 whiteboard，输出结构：
{
  "type": "whiteboard",
  "title": "章节标题",
  "actions": [
    { "id": "a1", "type": "wb_open", "timeDelay": 0 },
    { "id": "a2", "type": "wb_draw_text", "x": 80, "y": 80, "text": "标题", "fontSize": 32, "color": "#1E293B", "timeDelay": 100 },
    { "id": "a3", "type": "wb_draw_shape", "shape": "rect", "x": 120, "y": 180, "width": 300, "height": 120, "color": "#3B82F6", "strokeWidth": 3, "timeDelay": 100 },
    { "id": "a4", "type": "speech", "roleId": "老师ID", "text": "讲解", "timeDelay": 100 },
    { "id": "a5", "type": "wb_clear", "timeDelay": 200 }
  ]
}

要求：
- 顺序：wb_open → wb_draw_text / wb_draw_shape（合计 ≤6 个）→ speech → wb_clear。
- 至少 1 个 wb_draw_text 和 1 个 wb_draw_shape。
- 坐标范围 x: 0-1000，y: 0-600；x + width ≤1000，y + height ≤600。
- shape 只能是 rect / ellipse / line / arrow。
- 颜色只能使用 #3B82F6、#10B981、#F59E0B、#EF4444、#1E293B。`;
}

function buildQuizRules(): string {
  return `场景类型 quiz，输出结构：
{
  "type": "quiz",
  "title": "章节标题",
  "questions": [
    {
      "type": "single",
      "id": "q1",
      "question": "题干",
      "options": [
        { "id": "o1", "text": "选项 A" },
        { "id": "o2", "text": "选项 B" },
        { "id": "o3", "text": "选项 C" },
        { "id": "o4", "text": "选项 D" }
      ],
      "correctOptionId": "o1",
      "explanation": "解析",
      "score": 30
    },
    {
      "type": "short",
      "id": "q2",
      "question": "简答题干",
      "referenceAnswer": "参考答案",
      "score": 40
    }
  ],
  "totalScore": 70,
  "actions": [
    { "id": "a1", "type": "speech", "roleId": "老师ID", "text": "请完成随堂测验", "timeDelay": 0 }
  ]
}

要求：
- 题目 2-4 道，至少 1 道 single、至少 1 道 short。
- 单选题必须恰好 4 个选项，correctOptionId 必须在 options 中。
- totalScore 必须等于所有题目 score 之和。
- 题目必须围绕本章内容。`;
}

const SCENE_RULES = {
  slide: buildSlideRules,
  whiteboard: buildWhiteboardRules,
  quiz: buildQuizRules,
} as const;

export function buildGenActionsPrompt(input: GenActionsPromptInput): string {
  const roleLines = input.roles
    .map(
      (role) =>
        `- id: ${role.id} | ${role.name}（${role.kind === "teacher" ? "老师" : "学生"}）| 风格：${role.speakingStyle}`,
    )
    .join("\n");

  return `学习主题：${input.topic}

章节信息：
- 标题：${input.section.title}
- 摘要：${input.section.summary}
- 场景类型：${input.section.sceneType}

可使用的角色：
${roleLines}

${SCENE_RULES[input.section.sceneType]()}

请生成该章节的场景 JSON。`;
}
