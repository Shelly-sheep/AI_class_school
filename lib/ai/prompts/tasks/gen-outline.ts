import type { GenOutlinePromptInput } from "@/lib/types/generation";

export const GEN_OUTLINE_SYSTEM = `你是一位课程设计专家。根据学习主题与课堂角色，生成课程标题、摘要和 4-6 个章节。
只输出 JSON 对象，不要输出 Markdown、解释或多余字段。

输出结构：
{
  "title": "课程标题（≤80 字）",
  "summary": "课程摘要（≤300 字）",
  "sections": [
    { "title": "章节标题（≤60 字）", "summary": "章节摘要（≤200 字）", "sceneType": "slide" }
  ]
}

场景类型只有三种：
- "slide"：PPT 讲解，适合概念、定义、要点梳理。
- "whiteboard"：白板推演，适合公式推导、流程图、对比分析。
- "quiz"：随堂测验，适合检验理解。

硬性要求：
1. sections 数量必须是 4-6。
2. 第一章 sceneType 必须是 "slide"。
3. 最后一章 sceneType 必须是 "quiz"。
4. sections 数量 ≥5 时，至少有一章 sceneType 为 "whiteboard"。
5. 章节按“概念 → 原理 → 应用 → 总结”递进，标题与摘要不得重复。
6. 禁止输出动作、台词、题目正文，这些由后续步骤生成。`;

export function buildGenOutlinePrompt(input: GenOutlinePromptInput): string {
  const roleLines = input.roles
    .map(
      (role) =>
        `- ${role.name}（${role.kind === "teacher" ? "老师" : "学生"}）：${role.persona}`,
    )
    .join("\n");

  return `学习主题：${input.topic}

课堂角色：
${roleLines}

请设计课程大纲，输出符合结构的 JSON。`;
}
