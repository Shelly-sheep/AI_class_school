import assert from "node:assert/strict";

import { runDiscussion } from "@/lib/orchestration/classroom-graph";
import type { DiscussionRequest } from "@/lib/types/chat";
import type { Role } from "@/lib/types/classroom";

const roles: Role[] = [
  {
    id: "t1",
    kind: "teacher",
    name: "李老师",
    avatarEmoji: "🧑‍🏫",
    color: "#3B82F6",
    persona: "擅长用生活例子讲解物理。",
    speakingStyle: "语气温和，喜欢追问。",
  },
  {
    id: "s1",
    kind: "student",
    name: "小明",
    avatarEmoji: "🧑‍🎓",
    color: "#10B981",
    persona: "喜欢举手提问，关注实验结果。",
    speakingStyle: "表达直接，语速较快。",
  },
  {
    id: "s2",
    kind: "student",
    name: "小红",
    avatarEmoji: "👩‍🎓",
    color: "#F59E0B",
    persona: "善于总结，喜欢联系生活。",
    speakingStyle: "表达清晰，喜欢举例。",
  },
];

const request: DiscussionRequest = {
  topic: "牛顿第二定律",
  modelId: "openai/mock",
  roles,
  sectionId: "section-3",
  sectionTitle: "公式推演",
  sectionSummary: "通过白板推导 F=ma。",
  maxRounds: 5,
};

function test(name: string, run: () => Promise<void>) {
  return run().then(
    () => console.log(`[OK] ${name}`),
    (error) => {
      console.error(`[FAIL] ${name}`);
      throw error;
    },
  );
}

async function main() {
  await test("5 轮产生 10 条消息，老师与学生交替且轮换学生", async () => {
    const speakers: string[] = [];
    const result = await runDiscussion(request, {
      generateReply: async (input) => {
        speakers.push(input.speaker.id);
        return `${input.speaker.name}的第 ${speakers.length} 次发言`;
      },
    });

    assert.equal(result.messages.length, 10);
    assert.equal(result.degraded, false);
    assert.equal(result.stopReason, "max_rounds");
    assert.deepEqual(speakers, [
      "t1",
      "s1",
      "t1",
      "s2",
      "t1",
      "s1",
      "t1",
      "s2",
      "t1",
      "s1",
    ]);
    assert.equal(
      result.messages.every((message) => message.content.length > 0),
      true,
    );
  });

  await test("maxRounds=1 只产生一次师生往返", async () => {
    const result = await runDiscussion(
      { ...request, maxRounds: 1 },
      {
        generateReply: async (input) => `${input.speaker.name}发言`,
      },
    );

    assert.equal(result.messages.length, 2);
    assert.equal(result.messages[0].roleId, "t1");
    assert.equal(result.messages[1].roleId, "s1");
  });

  await test("供应商异常时保留已完成消息并标记 degraded", async () => {
    let calls = 0;
    const result = await runDiscussion(request, {
      generateReply: async (input) => {
        calls += 1;
        if (calls === 3) {
          throw new Error("429 rate limited");
        }
        return `${input.speaker.name}发言`;
      },
    });

    assert.equal(result.messages.length, 2);
    assert.equal(result.degraded, true);
    assert.equal(result.stopReason, "provider_error");
  });

  await test("空回复会提前终止，不追加空消息", async () => {
    const result = await runDiscussion(request, {
      generateReply: async () => "   ",
    });

    assert.equal(result.messages.length, 0);
    assert.equal(result.degraded, true);
    assert.equal(result.stopReason, "empty_reply");
  });

  console.log("[DONE] discussion graph tests passed");
}

main();
