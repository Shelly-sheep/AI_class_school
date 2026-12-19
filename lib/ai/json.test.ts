import assert from "node:assert/strict";
import { z } from "zod";

import { parseJsonWithRepair, repairJsonText } from "./json";

const ProbeSchema = z.object({
  ok: z.boolean(),
  message: z.string().min(1),
});

function test(name: string, run: () => void) {
  try {
    run();
    console.log(`[OK] ${name}`);
  } catch (error) {
    console.error(`[FAIL] ${name}`);
    throw error;
  }
}

test("合法 JSON 直接通过", () => {
  const result = parseJsonWithRepair('{"ok":true,"message":"pong"}', ProbeSchema);
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.message, "pong");
    assert.deepEqual(result.repairs, []);
  }
});

test("Markdown 代码围栏被移除", () => {
  const result = parseJsonWithRepair(
    '```json\n{"ok":true,"message":"pong"}\n```',
    ProbeSchema,
  );
  assert.equal(result.success, true);
  if (result.success) {
    assert.ok(result.repairs.includes("strip-code-fence"));
  }
});

test("尾逗号被修复", () => {
  const result = parseJsonWithRepair(
    '{"ok":true,"message":"pong",}',
    ProbeSchema,
  );
  assert.equal(result.success, true);
  if (result.success) {
    assert.ok(result.repairs.includes("remove-trailing-comma"));
  }
});

test("中文引号被修复", () => {
  const result = parseJsonWithRepair(
    "{“ok”:true,“message”:“pong”}",
    ProbeSchema,
  );
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.ok, true);
    assert.ok(result.repairs.includes("normalize-quotes"));
  }
});

test("前后解释文字被裁剪", () => {
  const result = parseJsonWithRepair(
    '这里是结果：\n{"ok":true,"message":"pong"}\n希望有帮助。',
    ProbeSchema,
  );
  assert.equal(result.success, true);
  if (result.success) {
    assert.ok(result.repairs.includes("trim-preamble"));
    assert.ok(result.repairs.includes("trim-trailing-text"));
  }
});

test("缺少字段时 Zod 校验失败", () => {
  const result = parseJsonWithRepair('{"ok":true}', ProbeSchema);
  assert.equal(result.success, false);
  if (!result.success) {
    assert.equal(result.stage, "schema");
    assert.ok((result.issues?.length ?? 0) > 0);
  }
});

test("截断 JSON 在语法阶段失败", () => {
  const result = parseJsonWithRepair('{"ok":true,"message":"po', ProbeSchema);
  assert.equal(result.success, false);
  if (!result.success) {
    assert.equal(result.stage, "syntax");
  }
});

test("非 JSON 文本失败", () => {
  const result = parseJsonWithRepair("抱歉，我无法完成该请求。", ProbeSchema);
  assert.equal(result.success, false);
});

test("repairJsonText 不伪造缺失内容", () => {
  const repaired = repairJsonText('prefix {"ok":true} suffix');
  assert.equal(repaired.text, '{"ok":true}');
});

console.log("[DONE] json repair tests passed");
