import type { ChatMessage } from "@/lib/types/chat";
import type { Role } from "@/lib/types/classroom";

export interface ChatPromptInput {
  topic: string;
  teacher: Role;
  sectionTitle?: string;
  sectionSummary?: string;
  history: ChatMessage[];
  question: string;
  roleMap: Map<string, Role>;
}

export function buildChatPrompt(input: ChatPromptInput): {
  system: string;
  prompt: string;
} {
  const transcript = input.history
    .slice(-10)
    .map((message) => {
      const role = input.roleMap.get(message.roleId);
      const name =
        message.roleId === "user"
          ? "学生（用户）"
          : (role?.name ?? "课堂角色");
      return `${name}：${message.content}`;
    })
    .join("\n");

  return {
    system: [
      `你是「${input.teacher.name}」，一位课堂老师。`,
      `人物设定：${input.teacher.persona}`,
      `说话风格：${input.teacher.speakingStyle}`,
      "你正在给一名学生答疑，回答要准确、简洁、口语化，2–4 句话，不使用 Markdown 标题或列表。",
      "只回答与本节课相关的问题；不确定时明确说明，不要编造。",
    ].join("\n"),
    prompt: [
      `课程主题：${input.topic}`,
      input.sectionTitle ? `当前章节：${input.sectionTitle}` : "",
      input.sectionSummary ? `章节摘要：${input.sectionSummary}` : "",
      transcript ? `近期对话：\n${transcript}` : "",
      `学生提问：${input.question}`,
      "请直接给出老师口吻的回答。",
    ]
      .filter(Boolean)
      .join("\n\n"),
  };
}
