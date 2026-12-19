import assert from "node:assert/strict";

import type { Role, Section, Scene } from "@/lib/types/classroom";
import { generateActionsForSections } from "@/lib/generation/pipeline";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const teacher: Role = {
  id: "t1",
  kind: "teacher",
  name: "李老师",
  avatarEmoji: "🧑‍🏫",
  color: "#3B82F6",
  persona: "物理老师，擅长用实验解释抽象概念。",
  speakingStyle: "句子简短，先提问再给结论。",
};

const scene: Scene = {
  type: "slide",
  title: "测试章节",
  bullets: ["要点一", "要点二", "要点三"],
  actions: [
    {
      id: "a1",
      type: "speech",
      roleId: "t1",
      text: "这是一句测试台词。",
      timeDelay: 0,
      durationMs: 1000,
    },
  ],
};

function makeSections(count: number): Section[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `s${index}`,
    index,
    title: `章节 ${index + 1}`,
    summary: `第 ${index + 1} 章摘要`,
    sceneType: "slide",
    status: "pending",
    scene: null,
  }));
}

function installFetchMock(failId?: string) {
  let active = 0;
  let maxActive = 0;
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as {
      section: { id: string };
    };
    const sectionId = body.section.id;
    active += 1;
    maxActive = Math.max(maxActive, active);
    await sleep(15);
    active -= 1;

    if (sectionId === failId) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: { code: "MOCK_FAIL", message: "模拟单章失败" },
        }),
        { status: 502, headers: { "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        data: { sectionId, scene },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  return {
    getMaxActive: () => maxActive,
    restore: () => {
      globalThis.fetch = originalFetch;
    },
  };
}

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
  const auth = { modelId: "openai/mock-model", apiKey: "test-key" };

  await test("单章失败不阻塞其他章节，且结果按 index 排序", async () => {
    const mock = installFetchMock("s2");
    try {
      const sections = makeSections(5);
      const result = await generateActionsForSections({
        topic: "测试主题",
        roles: [teacher],
        sections,
        auth,
        concurrency: 2,
      });

      assert.deepEqual(
        result.map((section) => section.id),
        ["s0", "s1", "s2", "s3", "s4"],
      );
      assert.equal(result[2].status, "failed");
      assert.equal(result[2].scene, null);
      assert.equal(
        result.filter((section) => section.status === "ready").length,
        4,
      );
      assert.ok(mock.getMaxActive() <= 2);
    } finally {
      mock.restore();
    }
  });

  await test("并发上限 3 时不会超过 3 个请求", async () => {
    const mock = installFetchMock();
    try {
      const result = await generateActionsForSections({
        topic: "测试主题",
        roles: [teacher],
        sections: makeSections(8),
        auth,
        concurrency: 3,
      });

      assert.equal(result.every((section) => section.status === "ready"), true);
      assert.ok(mock.getMaxActive() <= 3);
    } finally {
      mock.restore();
    }
  });

  console.log("[DONE] pipeline tests passed");
}

main();
