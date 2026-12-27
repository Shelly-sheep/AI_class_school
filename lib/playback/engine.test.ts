import assert from "node:assert/strict";

import { PlaybackEngine } from "@/lib/playback/engine";
import type { ActionHandler, PlaybackHandlers } from "@/lib/playback/types";
import type { Classroom, Section } from "@/lib/types/classroom";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(
  predicate: () => boolean,
  timeoutMs = 2_000,
): Promise<void> {
  const startedAt = Date.now();
  while (!predicate()) {
    if (Date.now() - startedAt > timeoutMs) {
      throw new Error("waitFor timeout");
    }
    await sleep(10);
  }
}

function makeSection(index: number): Section {
  return {
    id: `section-${index}`,
    index,
    title: `章节 ${index + 1}`,
    summary: "测试章节",
    sceneType: "slide",
    status: "ready",
    scene: {
      type: "slide",
      title: `章节 ${index + 1}`,
      bullets: ["要点一", "要点二"],
      actions: [
        {
          id: `action-${index}-1`,
          type: "speech",
          roleId: "teacher-1",
          text: "第一句",
          timeDelay: 0,
          durationMs: 500,
        },
        {
          id: `action-${index}-2`,
          type: "speech",
          roleId: "teacher-1",
          text: "第二句",
          timeDelay: 0,
          durationMs: 500,
        },
      ],
    },
  };
}

function makeClassroom(): Classroom {
  return {
    id: "classroom-test",
    topic: "播放引擎测试",
    rolePreference: "auto",
    modelId: "openai/mock-model",
    language: "zh",
    title: "播放引擎测试",
    summary: "用于验证播放状态机",
    roles: [
      {
        id: "teacher-1",
        kind: "teacher",
        name: "李老师",
        avatarEmoji: "🧑‍🏫",
        color: "#3B82F6",
        persona: "测试老师角色，用于播放引擎单元测试。",
        speakingStyle: "句子简短，语速平稳。",
      },
    ],
    sections: [makeSection(0), makeSection(1)],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: 1,
  };
}

interface Behavior {
  waitMs: number | ((index: number) => number);
  calls: string[];
  active: number;
  maxActive: number;
}

function makeHandlers(behavior: Behavior): PlaybackHandlers {
  const handler: ActionHandler = async (action, context) => {
    behavior.calls.push(action.id);
    behavior.active += 1;
    behavior.maxActive = Math.max(behavior.maxActive, behavior.active);
    const waitMs =
      typeof behavior.waitMs === "function"
        ? behavior.waitMs(context.section.index)
        : behavior.waitMs;
    await context.wait(waitMs);
    behavior.active -= 1;
  };

  return {
    speech: handler,
    spotlight: handler,
    wb_open: handler,
    wb_draw_text: handler,
    wb_draw_shape: handler,
    wb_clear: handler,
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
  await test("状态机 idle → ready → playing → finished → stop → ready", async () => {
    const behavior: Behavior = {
      waitMs: 10,
      calls: [],
      active: 0,
      maxActive: 0,
    };
    const engine = new PlaybackEngine({
      onUpdate: () => undefined,
      handlers: makeHandlers(behavior),
    });

    assert.equal(engine.getStatus(), "idle");
    engine.load(makeClassroom());
    assert.equal(engine.getStatus(), "ready");

    await engine.play();
    await waitFor(() => engine.getStatus() === "finished");
    assert.equal(engine.getSnapshot().sectionIndex, 1);
    assert.equal(engine.getSnapshot().actionIndex, 2);

    engine.stop();
    assert.equal(engine.getStatus(), "ready");
    assert.equal(engine.getSnapshot().actionIndex, 0);
  });

  await test("暂停后停止推进，继续后从下一句开始", async () => {
    const behavior: Behavior = {
      waitMs: 120,
      calls: [],
      active: 0,
      maxActive: 0,
    };
    const engine = new PlaybackEngine({
      onUpdate: () => undefined,
      handlers: makeHandlers(behavior),
    });

    engine.load(makeClassroom());
    await engine.play();
    await sleep(30);
    engine.pause();
    assert.equal(engine.getStatus(), "paused");

    await sleep(260);
    assert.equal(behavior.calls.length, 1);

    engine.resume();
    await waitFor(() => behavior.calls.length >= 2);
    assert.equal(engine.getStatus(), "playing");
    engine.stop();
  });

  await test("跳章会中断当前等待并重置游标", async () => {
    const behavior: Behavior = {
      waitMs: (index) => (index === 0 ? 5_000 : 10),
      calls: [],
      active: 0,
      maxActive: 0,
    };
    const engine = new PlaybackEngine({
      onUpdate: () => undefined,
      handlers: makeHandlers(behavior),
    });

    engine.load(makeClassroom());
    await engine.play();
    await sleep(30);

    const startedAt = Date.now();
    await engine.nextSection();
    const elapsed = Date.now() - startedAt;

    assert.ok(elapsed < 500, `跳章耗时过长：${elapsed}ms`);
    assert.equal(engine.getSectionIndex(), 1);
    assert.equal(engine.getStatus(), "playing");
    await waitFor(() =>
      behavior.calls.includes("action-1-1"),
    );
    engine.stop();
  });

  await test("停止会中断等待并回到本章开头", async () => {
    const behavior: Behavior = {
      waitMs: 5_000,
      calls: [],
      active: 0,
      maxActive: 0,
    };
    const engine = new PlaybackEngine({
      onUpdate: () => undefined,
      handlers: makeHandlers(behavior),
    });

    engine.load(makeClassroom());
    await engine.play();
    await sleep(30);
    engine.stop();

    await sleep(50);
    assert.equal(engine.getStatus(), "ready");
    assert.equal(engine.getSnapshot().actionIndex, 0);
    assert.equal(behavior.calls.length, 1);
    assert.equal(behavior.active, 0);
  });

  await test("重复 play 不会产生两个并行播放循环", async () => {
    const behavior: Behavior = {
      waitMs: 30,
      calls: [],
      active: 0,
      maxActive: 0,
    };
    const engine = new PlaybackEngine({
      onUpdate: () => undefined,
      handlers: makeHandlers(behavior),
    });

    engine.load(makeClassroom());
    await Promise.all([engine.play(), engine.play()]);
    await waitFor(() => engine.getStatus() === "finished");

    assert.equal(behavior.maxActive, 1);
    assert.equal(behavior.calls.length, 4);

    engine.stop();
    await Promise.all([engine.play(), engine.play()]);
    await waitFor(() => engine.getStatus() === "finished");
    assert.equal(behavior.maxActive, 1);
  });

  await test("spotlight 会按 target 高亮对应要点并在结束后清除", async () => {
    const classroom = makeClassroom();
    const slide = makeSection(0);
    if (!slide.scene || slide.scene.type !== "slide") {
      throw new Error("测试夹具必须是 slide");
    }

    classroom.sections = [
      {
        ...slide,
        scene: {
          ...slide.scene,
          actions: [
            {
              id: "spotlight-1",
              type: "spotlight",
              target: "slide:bullet:1",
              timeDelay: 0,
              durationMs: 200,
            },
          ],
        },
      },
    ];

    const engine = new PlaybackEngine({
      onUpdate: () => undefined,
    });
    engine.load(classroom);
    await engine.play();

    await waitFor(() => engine.getSnapshot().spotlightBullet === 1);
    await waitFor(() => engine.getStatus() === "finished");
    assert.equal(engine.getSnapshot().spotlightBullet, null);
  });

  await test("白板动作按顺序生成元素，wb_clear 清空画布", async () => {
    const classroom = makeClassroom();
    classroom.sections = [
      {
        id: "wb-section",
        index: 0,
        title: "白板推演",
        summary: "测试白板动作",
        sceneType: "whiteboard",
        status: "ready",
        scene: {
          type: "whiteboard",
          title: "白板推演",
          actions: [
            {
              id: "wb-open",
              type: "wb_open",
              timeDelay: 0,
              durationMs: 60,
            },
            {
              id: "wb-text",
              type: "wb_draw_text",
              x: 80,
              y: 80,
              text: "牛顿第二定律",
              fontSize: 32,
              color: "#1E293B",
              timeDelay: 0,
              durationMs: 60,
            },
            {
              id: "wb-rect",
              type: "wb_draw_shape",
              shape: "rect",
              x: 80,
              y: 180,
              width: 240,
              height: 120,
              color: "#3B82F6",
              strokeWidth: 3,
              timeDelay: 0,
              durationMs: 60,
            },
            {
              id: "wb-arrow",
              type: "wb_draw_shape",
              shape: "arrow",
              x: 340,
              y: 240,
              width: 200,
              height: 0,
              color: "#EF4444",
              strokeWidth: 3,
              timeDelay: 0,
              durationMs: 60,
            },
            {
              id: "wb-clear",
              type: "wb_clear",
              timeDelay: 0,
              durationMs: 60,
            },
          ],
        },
      },
    ];

    let opened = false;
    let maxElements = 0;
    let finalElements = -1;
    const kinds = new Set<string>();

    const engine = new PlaybackEngine({
      onUpdate: (snapshot) => {
        if (snapshot.whiteboardOpen) opened = true;
        maxElements = Math.max(maxElements, snapshot.whiteboardElements.length);
        finalElements = snapshot.whiteboardElements.length;
        for (const element of snapshot.whiteboardElements) {
          kinds.add(element.kind === "text" ? "text" : element.shape);
        }
      },
      holdOnWhiteboard: false,
    });

    engine.load(classroom);
    await engine.play();
    await waitFor(() => engine.getStatus() === "finished");

    assert.equal(opened, true);
    assert.equal(maxElements, 3);
    assert.equal(finalElements, 0);
    assert.deepEqual([...kinds].sort(), ["arrow", "rect", "text"]);
  });

  await test("测验章节动作播完后停留，等待用户作答", async () => {
    const classroom = makeClassroom();
    classroom.sections = [
      {
        id: "quiz-section",
        index: 0,
        title: "随堂测验",
        summary: "测试测验停留",
        sceneType: "quiz",
        status: "ready",
        scene: {
          type: "quiz",
          title: "随堂测验",
          totalScore: 20,
          actions: [
            {
              id: "quiz-speech",
              type: "speech",
              roleId: "teacher-1",
              text: "请完成测验",
              timeDelay: 0,
              durationMs: 20,
            },
          ],
          questions: [
            {
              type: "single",
              id: "q1",
              question: "1 + 1 = ?",
              options: [
                { id: "q1_a", text: "1" },
                { id: "q1_b", text: "2" },
              ],
              correctOptionId: "q1_b",
              explanation: "1 + 1 = 2",
              score: 10,
            },
            {
              type: "single",
              id: "q2",
              question: "2 + 2 = ?",
              options: [
                { id: "q2_a", text: "3" },
                { id: "q2_b", text: "4" },
              ],
              correctOptionId: "q2_b",
              explanation: "2 + 2 = 4",
              score: 10,
            },
          ],
        },
      },
    ];

    const engine = new PlaybackEngine({
      onUpdate: () => undefined,
    });

    engine.load(classroom);
    await engine.play();
    await waitFor(() => engine.getStatus() === "paused");

    assert.equal(engine.getStatus(), "paused");
    assert.equal(engine.getSectionIndex(), 0);

    await engine.nextSection();
    assert.equal(engine.getStatus(), "finished");
  });

  await test("语音播放会随暂停/继续/停止同步控制", async () => {
    let resolveSpeech: (() => void) | undefined;
    const calls: string[] = [];

    const engine = new PlaybackEngine({
      onUpdate: () => undefined,
      holdOnWhiteboard: false,
      holdOnQuiz: false,
      speak: () => {
        calls.push("speak");
        return {
          done: new Promise<void>((resolve) => {
            resolveSpeech = resolve;
          }),
          pause: () => calls.push("pause"),
          resume: () => calls.push("resume"),
          stop: () => {
            calls.push("stop");
            resolveSpeech?.();
          },
        };
      },
    });

    engine.load(makeClassroom());
    void engine.play();
    await waitFor(() => calls.includes("speak"));

    engine.pause();
    assert.equal(calls.includes("pause"), true);

    engine.resume();
    assert.equal(calls.includes("resume"), true);

    engine.stop();
    assert.equal(calls.includes("stop"), true);
    assert.equal(engine.getStatus(), "ready");
  });

  console.log("[DONE] playback engine tests passed");
}

main();
