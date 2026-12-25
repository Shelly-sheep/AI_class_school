import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";

import { WhiteboardCanvas } from "@/components/scene/whiteboard-canvas";
import type { WhiteboardElement } from "@/lib/playback/types";

const elements: WhiteboardElement[] = [
  {
    kind: "text",
    id: "t1",
    x: 80,
    y: 80,
    text: "F = m · a",
    fontSize: 36,
    color: "#1E293B",
  },
  {
    kind: "shape",
    id: "s1",
    shape: "rect",
    x: 900,
    y: 520,
    width: 100,
    height: 80,
    color: "#3B82F6",
    strokeWidth: 3,
  },
  {
    kind: "shape",
    id: "s2",
    shape: "ellipse",
    x: 200,
    y: 200,
    width: 160,
    height: 100,
    color: "#10B981",
    strokeWidth: 3,
  },
  {
    kind: "shape",
    id: "s3",
    shape: "arrow",
    x: 300,
    y: 300,
    width: 200,
    height: 100,
    color: "#EF4444",
    strokeWidth: 3,
  },
];

function test(name: string, run: () => void) {
  try {
    run();
    console.log(`[OK] ${name}`);
  } catch (error) {
    console.error(`[FAIL] ${name}`);
    throw error;
  }
}

test("白板 SVG 使用 1000×600 虚拟坐标系并等比缩放", () => {
  const html = renderToStaticMarkup(
    <WhiteboardCanvas open elements={elements} label="测试白板" />,
  );

  assert.ok(html.includes('viewBox="0 0 1000 600"'));
  assert.ok(html.includes('preserveAspectRatio="xMidYMid meet"'));
  assert.ok(html.includes("aspect-[5/3]"));
});

test("文字与三种图形按坐标渲染", () => {
  const html = renderToStaticMarkup(
    <WhiteboardCanvas open elements={elements} label="测试白板" />,
  );

  assert.ok(html.includes("F = m · a"));
  assert.ok(html.includes('x="80"'));
  assert.ok(html.includes('y="80"'));
  assert.ok(html.includes('font-size="36"'));
  assert.ok(html.includes('x="900"'));
  assert.ok(html.includes('y="520"'));
  assert.ok(html.includes('width="100"'));
  assert.ok(html.includes('height="80"'));
  assert.ok(html.includes("<ellipse"));
  assert.ok(html.includes('cx="280"'));
  assert.ok(html.includes('cy="250"'));
  assert.ok(html.includes("<polygon"));
  assert.ok(html.includes('stroke="#EF4444"'));
});

test("未打开白板时显示准备中占位", () => {
  const html = renderToStaticMarkup(
    <WhiteboardCanvas open={false} elements={[]} label="测试白板" />,
  );
  assert.ok(html.includes("白板准备中"));
  assert.equal(html.includes("<svg"), false);
});

console.log("[DONE] whiteboard canvas tests passed");
