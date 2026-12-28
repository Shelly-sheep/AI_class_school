import { randomUUID } from "node:crypto";

import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { generateText } from "ai";

import { toModelApiError } from "@/lib/ai/errors";
import { getModel } from "@/lib/ai/providers";
import { addTokenUsage, toTokenUsage } from "@/lib/ai/usage";
import { buildDiscussionPrompt } from "@/lib/ai/prompts/tasks/discussion";
import {
  DiscussionDataSchema,
  type ChatMessage,
  type DiscussionData,
  type DiscussionRequest,
} from "@/lib/types/chat";
import type { Role } from "@/lib/types/classroom";
import type { TokenUsage } from "@/lib/types/usage";

const DiscussionState = Annotation.Root({
  topic: Annotation<string>(),
  sectionTitle: Annotation<string>(),
  sectionSummary: Annotation<string>(),
  roles: Annotation<Role[]>(),
  messages: Annotation<ChatMessage[]>({
    reducer: (left, right) => left.concat(right),
    default: () => [],
  }),
  round: Annotation<number>({
    reducer: (_left, right) => right,
    default: () => 0,
  }),
  studentCursor: Annotation<number>({
    reducer: (_left, right) => right,
    default: () => 0,
  }),
  maxRounds: Annotation<number>({
    reducer: (_left, right) => right,
    default: () => 5,
  }),
  degraded: Annotation<boolean>({
    reducer: (_left, right) => right,
    default: () => false,
  }),
  stopReason: Annotation<DiscussionData["stopReason"]>({
    reducer: (_left, right) => right,
    default: () => "max_rounds",
  }),
  errorCode: Annotation<string | undefined>({
    reducer: (_left, right) => right,
    default: () => undefined,
  }),
});

type DiscussionGraphState = typeof DiscussionState.State;

export interface DiscussionTurnInput {
  topic: string;
  sectionTitle: string;
  sectionSummary: string;
  roles: Role[];
  speaker: Role;
  kind: "teacher" | "student";
  history: ChatMessage[];
  signal?: AbortSignal;
}

export interface DiscussionDeps {
  generateReply: (input: DiscussionTurnInput) => Promise<string>;
}

function normalizeReply(text: string): string {
  return text.trim().replace(/\s+/g, " ").slice(0, 300);
}

function roleMapOf(roles: Role[]): Map<string, Role> {
  return new Map(roles.map((role) => [role.id, role]));
}

function createDefaultDeps(
  modelId: string,
  apiKey: string | undefined,
  signal: AbortSignal | undefined,
  onUsage: (usage: TokenUsage) => void,
): DiscussionDeps {
  return {
    generateReply: async (input) => {
      const { system, prompt } = buildDiscussionPrompt({
        topic: input.topic,
        sectionTitle: input.sectionTitle,
        sectionSummary: input.sectionSummary,
        speaker: input.speaker,
        kind: input.kind,
        history: input.history,
        roleMap: roleMapOf(input.roles),
      });

      const { text, usage } = await generateText({
        model: getModel({ modelId, apiKey }),
        system,
        prompt,
        temperature: 0.7,
        abortSignal: signal,
      });
      const tokenUsage = toTokenUsage(usage);
      if (tokenUsage) onUsage(tokenUsage);
      return text;
    },
  };
}

function failureUpdate(error: unknown): Partial<DiscussionGraphState> {
  const mapped = toModelApiError(error);
  return {
    degraded: true,
    stopReason: "provider_error",
    errorCode: mapped.code,
  };
}

function buildGraph(deps: DiscussionDeps) {
  const teacherNode = async (
    state: DiscussionGraphState,
  ): Promise<Partial<DiscussionGraphState>> => {
    const teacher = state.roles.find((role) => role.kind === "teacher");
    if (!teacher) {
      return { degraded: true, stopReason: "empty_reply" };
    }

    try {
      const content = normalizeReply(
        await deps.generateReply({
          topic: state.topic,
          sectionTitle: state.sectionTitle,
          sectionSummary: state.sectionSummary,
          roles: state.roles,
          speaker: teacher,
          kind: "teacher",
          history: state.messages,
        }),
      );
      if (!content) {
        return { degraded: true, stopReason: "empty_reply" };
      }
      return {
        messages: [
          { id: randomUUID(), roleId: teacher.id, content },
        ],
      };
    } catch (error) {
      return failureUpdate(error);
    }
  };

  const studentNode = async (
    state: DiscussionGraphState,
  ): Promise<Partial<DiscussionGraphState>> => {
    const students = state.roles.filter((role) => role.kind === "student");
    if (students.length === 0) {
      return { degraded: true, stopReason: "empty_reply" };
    }

    const student = students[state.studentCursor % students.length];
    try {
      const content = normalizeReply(
        await deps.generateReply({
          topic: state.topic,
          sectionTitle: state.sectionTitle,
          sectionSummary: state.sectionSummary,
          roles: state.roles,
          speaker: student,
          kind: "student",
          history: state.messages,
        }),
      );
      if (!content) {
        return { degraded: true, stopReason: "empty_reply" };
      }
      return {
        messages: [{ id: randomUUID(), roleId: student.id, content }],
        round: state.round + 1,
        studentCursor: state.studentCursor + 1,
      };
    } catch (error) {
      return failureUpdate(error);
    }
  };

  const afterTeacher = (
    state: DiscussionGraphState,
  ): "student" | typeof END => (state.degraded ? END : "student");

  const afterStudent = (
    state: DiscussionGraphState,
  ): "teacher" | typeof END =>
    state.degraded || state.round >= state.maxRounds ? END : "teacher";

  return new StateGraph(DiscussionState)
    .addNode("teacher", teacherNode)
    .addNode("student", studentNode)
    .addEdge(START, "teacher")
    .addConditionalEdges("teacher", afterTeacher, ["student", END])
    .addConditionalEdges("student", afterStudent, ["teacher", END])
    .compile();
}

export async function runDiscussion(
  request: DiscussionRequest,
  deps?: DiscussionDeps,
  signal?: AbortSignal,
): Promise<DiscussionData> {
  const usages: TokenUsage[] = [];
  const graph = buildGraph(
    deps ??
      createDefaultDeps(request.modelId, request.apiKey, signal, (usage) =>
        usages.push(usage),
      ),
  );

  try {
    const result = await graph.invoke({
      topic: request.topic,
      sectionTitle: request.sectionTitle,
      sectionSummary: request.sectionSummary,
      roles: request.roles,
      messages: [],
      round: 0,
      studentCursor: 0,
      maxRounds: request.maxRounds,
      degraded: false,
      stopReason: "max_rounds",
      errorCode: undefined,
    });

    const usage = addTokenUsage(...usages);
    return DiscussionDataSchema.parse({
      messages: result.messages,
      degraded: result.degraded,
      stopReason: result.stopReason,
      ...(result.errorCode ? { errorCode: result.errorCode } : {}),
      ...(usage ? { usage } : {}),
    });
  } catch {
    return {
      messages: [],
      degraded: true,
      stopReason: "provider_error",
    };
  }
}
