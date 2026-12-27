import { cp, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const standalone = path.join(root, ".next", "standalone");

if (!existsSync(standalone)) {
  console.error(
    "[prepare-standalone] 未找到 .next/standalone，请确认 next.config.ts 中 output: 'standalone'",
  );
  process.exit(1);
}

async function copy(from, to) {
  if (!existsSync(from)) return;
  await rm(to, { recursive: true, force: true });
  await cp(from, to, { recursive: true });
}

await copy(path.join(root, "public"), path.join(standalone, "public"));
await copy(
  path.join(root, ".next", "static"),
  path.join(standalone, ".next", "static"),
);

console.log("[prepare-standalone] public 与 .next/static 已复制到 .next/standalone");
