import assert from "node:assert/strict";

import { estimateCostUsd, getModelPricing } from "@/lib/ai/pricing";
import { summarizeUsage } from "@/lib/usage/summary";
import type { UsageRecord } from "@/lib/types/usage";

function test(name: string, run: () => void) {
  try {
    run();
    console.log(`[OK] ${name}`);
  } catch (error) {
    console.error(`[FAIL] ${name}`);
    throw error;
  }
}

function record(
  overrides: Partial<UsageRecord> & Pick<UsageRecord, "id" | "task">,
): UsageRecord {
  const { id, task, ...rest } = overrides;
  return {
    createdAt: "2026-12-28T02:00:00.000Z",
    modelId: "deepseek/deepseek-chat",
    inputTokens: 1000,
    outputTokens: 500,
    totalTokens: 1500,
    calls: 1,
    costUsd: 0.001,
    ...rest,
    id,
    task,
  };
}

test("已知模型按输入/输出价格计算费用", () => {
  const cost = estimateCostUsd("deepseek/deepseek-chat", {
    inputTokens: 1_000_000,
    outputTokens: 1_000_000,
    totalTokens: 2_000_000,
    calls: 1,
  });
  assert.equal(cost, 1.37);
});

test("未知模型不虚构价格", () => {
  assert.equal(getModelPricing("unknown/model"), null);
  assert.equal(
    estimateCostUsd("unknown/model", {
      inputTokens: 1000,
      outputTokens: 1000,
      totalTokens: 2000,
      calls: 1,
    }),
    0,
  );
});

test("汇总总量、按场景、按模型与 7 天趋势", () => {
  const records: UsageRecord[] = [
    record({ id: "a", task: "roles", costUsd: 0.001 }),
    record({
      id: "b",
      task: "actions",
      costUsd: 0.002,
      modelId: "openai/gpt-4o-mini",
    }),
    record({
      id: "c",
      task: "chat",
      createdAt: "2026-12-27T02:00:00.000Z",
      costUsd: 0.003,
    }),
  ];

  const summary = summarizeUsage(records, 7, new Date("2026-12-28T12:00:00"));

  assert.equal(summary.costUsd, 0.006);
  assert.equal(summary.tokens, 4500);
  assert.equal(summary.calls, 3);
  assert.equal(summary.todayCostUsd, 0.003);
  assert.equal(summary.byTask.roles.costUsd, 0.001);
  assert.equal(summary.byTask.chat.tokens, 1500);
  assert.equal(summary.byModel[0].modelId, "deepseek/deepseek-chat");
  assert.equal(summary.byModel[0].calls, 2);
  assert.equal(summary.daily.length, 7);
  assert.equal(summary.daily.at(-1)?.costUsd, 0.003);
  assert.equal(summary.daily.at(-2)?.costUsd, 0.003);
});

console.log("[DONE] usage summary tests passed");
