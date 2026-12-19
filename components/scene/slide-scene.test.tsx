import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";

import { SlideScene } from "@/components/scene/slide-scene";
import type { SlideScene as SlideSceneType } from "@/lib/types/classroom";

const scene: SlideSceneType = {
  type: "slide",
  title: "测试 Slide",
  bullets: ["第一条要点", "第二条要点", "第三条要点"],
  actions: [
    {
      id: "a1",
      type: "speech",
      roleId: "t1",
      text: "测试台词",
      timeDelay: 0,
      durationMs: 1000,
    },
  ],
};

function test(name: string, run: () => void) {
  try {
    run();
    console.log(`[OK] ${name}`);
  } catch (error) {
    console.error(`[FAIL] ${name}`);
    throw error;
  }
}

test("spotlightBullet 为 1 时只有第二条要点高亮", () => {
  const html = renderToStaticMarkup(
    <SlideScene scene={scene} spotlightBullet={1} />,
  );

  const highlighted = html.match(
    /<li class="([^"]*border-primary[^"]*)">([\s\S]*?)<\/li>/,
  );
  assert.ok(highlighted, "未找到高亮要点");
  assert.ok(highlighted[2].includes("第二条要点"));
  assert.equal((html.match(/border-primary/g) ?? []).length, 1);
});

test("spotlightBullet 为 null 时没有高亮要点", () => {
  const html = renderToStaticMarkup(
    <SlideScene scene={scene} spotlightBullet={null} />,
  );
  assert.equal(html.includes("border-primary"), false);
  assert.equal((html.match(/border-transparent/g) ?? []).length, 3);
});

console.log("[DONE] slide scene tests passed");
