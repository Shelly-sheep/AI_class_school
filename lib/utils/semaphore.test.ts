import assert from "node:assert/strict";

import { Semaphore } from "./semaphore";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
  await test("limit=1 时严格串行", async () => {
    const semaphore = new Semaphore(1);
    let active = 0;
    let maxActive = 0;

    await Promise.all(
      Array.from({ length: 5 }, (_, index) =>
        semaphore.run(async () => {
          active += 1;
          maxActive = Math.max(maxActive, active);
          await sleep(20);
          active -= 1;
          return index;
        }),
      ),
    );

    assert.equal(maxActive, 1);
  });

  await test("limit=3 时并发不超过 3", async () => {
    const semaphore = new Semaphore(3);
    let active = 0;
    let maxActive = 0;

    await Promise.all(
      Array.from({ length: 10 }, () =>
        semaphore.run(async () => {
          active += 1;
          maxActive = Math.max(maxActive, active);
          await sleep(20);
          active -= 1;
        }),
      ),
    );

    assert.equal(maxActive, 3);
  });

  await test("任务抛出异常后仍释放槽位", async () => {
    const semaphore = new Semaphore(1);
    await assert.rejects(
      semaphore.run(async () => {
        throw new Error("boom");
      }),
    );

    const result = await semaphore.run(async () => "ok");
    assert.equal(result, "ok");
  });

  console.log("[DONE] semaphore tests passed");
}

main();
