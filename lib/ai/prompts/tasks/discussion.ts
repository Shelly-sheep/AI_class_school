import type { ChatMessage } from "@/lib/types/chat";
import type { Role } from "@/lib/types/classroom";

export interface DiscussionPromptInput {
  topic: string;
  sectionTitle: string;
  sectionSummary: string;
  speaker: Role;
  kind: "teacher" | "student";
  history: ChatMessage[];
  roleMap: Map<string, Role>;
}

export function buildDiscussionPrompt(input: DiscussionPromptInput): {
  system: string;
  prompt: string;
} {
  const transcript = input.history
    .slice(-8)
    .map((message) => {
      const role = input.roleMap.get(message.roleId);
      return `${role?.name ?? "同学"}：${message.content}`;
    })
    .join("\n");

  const roleInstruction =
    input.kind === "teacher"
      ? "你是讨论的主持老师。请回应上一位学生的观点，提出一个简短追问或补充，引导学生继续思考。"
      : "你是参与讨论的学生。请结合自己的角色设定，回应老师或同学的观点，表达自己的理解或疑问。";

  return {
    system: [
      `你是「${input.speaker.name}」，课堂中的${input.kind === "teacher" ? "老师" : "学生"}。`,
      `人物设定：${input.speaker.persona}`,
      `说话风格：${input.speaker.speakingStyle}`,
      roleInstruction,
      "每次只说 1–3 句，口语化，不使用 Markdown；不要重复已说过的话。",
    ].join("\n"),
    prompt: [
      `课程主题：${input.topic}`,
      `讨论章节：${input.sectionTitle}`,
      `章节摘要：${input.sectionSummary}`,
      transcript ? `已有讨论：\n${transcript}` : "讨论刚刚开始。",
      "请输出你这一轮的发言。",
    ].join("\n\n"),
  };
}
