"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  BarChart3Icon,
  RefreshCwIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";

import { SettingsSheet } from "@/components/settings/settings-sheet";
import { UsageTrendChart } from "@/components/usage/usage-trend-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isPricingKnown } from "@/lib/ai/pricing";
import { clearUsage, listUsage } from "@/lib/db/usage";
import {
  formatDateTime,
  formatTokens,
  formatUsd,
} from "@/lib/usage/format";
import { summarizeUsage } from "@/lib/usage/summary";
import {
  USAGE_TASK_LABELS,
  type UsageRecord,
  type UsageTask,
} from "@/lib/types/usage";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; records: UsageRecord[] }
  | { status: "error"; message: string };

export function UsageDashboard() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [metric, setMetric] = useState<"cost" | "tokens">("cost");
  const [clearing, setClearing] = useState(false);

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const records = await listUsage();
      setState({ status: "ready", records });
    } catch (error) {
      setState({
        status: "error",
        message: error instanceof Error ? error.message : "用量读取失败",
      });
    }
  }, []);

  useEffect(() => {
    let active = true;

    listUsage()
      .then((records) => {
        if (active) setState({ status: "ready", records });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState({
          status: "error",
          message: error instanceof Error ? error.message : "用量读取失败",
        });
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleClear() {
    if (!window.confirm("确认清空所有用量记录？该操作不可撤销。")) return;
    setClearing(true);
    try {
      await clearUsage();
      await load();
    } finally {
      setClearing(false);
    }
  }

  const summary =
    state.status === "ready" ? summarizeUsage(state.records) : null;
  const taskRows =
    summary === null
      ? []
      : (Object.keys(USAGE_TASK_LABELS) as UsageTask[]).map((task) => ({
          task,
          label: USAGE_TASK_LABELS[task],
          ...summary.byTask[task],
        }));
  const taskMax = Math.max(...taskRows.map((row) => row.tokens), 1);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-6 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              aria-label="返回首页"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeftIcon className="size-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="flex items-center gap-2 text-sm font-semibold">
                <BarChart3Icon className="size-4 text-primary" />
                用量与成本
              </h1>
              <p className="truncate text-xs text-muted-foreground">
                Token 统计与按公开价格估算的费用
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              render={<Link href="/" />}
            >
              新建课堂
            </Button>
            <SettingsSheet />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-8">
        {state.status === "loading" ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-24 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-72 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        ) : state.status === "error" ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-10 text-center">
            <p className="font-medium">用量记录读取失败</p>
            <p className="max-w-md text-sm text-muted-foreground">
              {state.message}
            </p>
            <Button type="button" variant="outline" onClick={() => void load()}>
              <RefreshCwIcon />
              重试
            </Button>
          </div>
        ) : state.records.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-12 text-center">
            <SparklesIcon className="size-7 text-muted-foreground" />
            <p className="font-medium">还没有用量记录</p>
            <p className="max-w-md text-sm text-muted-foreground">
              完成一次角色、大纲或章节生成后，这里会自动记录 token 与估算费用。
            </p>
            <Button
              type="button"
              render={<Link href="/" />}
            >
              去生成第一堂课
            </Button>
          </div>
        ) : summary ? (
          <>
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryCard
                label="累计费用"
                value={formatUsd(summary.costUsd)}
                hint="按公开价格估算"
              />
              <SummaryCard
                label="今日费用"
                value={formatUsd(summary.todayCostUsd)}
                hint={`${summary.calls} 次模型调用`}
              />
              <SummaryCard
                label="累计 Tokens"
                value={formatTokens(summary.tokens)}
                hint={`输入 ${formatTokens(summary.inputTokens)} · 输出 ${formatTokens(summary.outputTokens)}`}
              />
              <SummaryCard
                label="调用次数"
                value={String(summary.calls)}
                hint="含生成、问答与讨论"
              />
            </section>

            <section className="rounded-xl border bg-card p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">最近 7 天趋势</h2>
                  <p className="text-xs text-muted-foreground">
                    悬停柱形可查看当天数值
                  </p>
                </div>
                <div className="flex items-center gap-1 rounded-lg border p-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={metric === "cost" ? "default" : "ghost"}
                    onClick={() => setMetric("cost")}
                  >
                    费用
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={metric === "tokens" ? "default" : "ghost"}
                    onClick={() => setMetric("tokens")}
                  >
                    Tokens
                  </Button>
                </div>
              </div>
              <UsageTrendChart data={summary.daily} metric={metric} />
            </section>

            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-xl border bg-card p-5">
                <h2 className="mb-4 font-semibold">按场景拆分</h2>
                <ul className="space-y-3">
                  {taskRows.map((row) => (
                    <li key={row.task} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span>{row.label}</span>
                        <span className="text-xs text-muted-foreground">
                          {formatTokens(row.tokens)} tokens ·{" "}
                          {formatUsd(row.costUsd)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{
                            width: `${Math.round((row.tokens / taskMax) * 100)}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-xl border bg-card p-5">
                <h2 className="mb-4 font-semibold">按模型拆分</h2>
                <ul className="space-y-2">
                  {summary.byModel.map((row) => (
                    <li
                      key={row.modelId}
                      className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{row.modelId}</p>
                        <p className="text-xs text-muted-foreground">
                          {row.calls} 次调用 · {formatTokens(row.tokens)} tokens
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {!isPricingKnown(row.modelId) ? (
                          <Badge variant="secondary">未定价</Badge>
                        ) : null}
                        <span className="text-sm font-medium">
                          {formatUsd(row.costUsd)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <section className="rounded-xl border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
                <div>
                  <h2 className="font-semibold">最近记录</h2>
                  <p className="text-xs text-muted-foreground">
                    共 {state.records.length} 条（最多展示 50 条）
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={clearing}
                  onClick={() => void handleClear()}
                >
                  <Trash2Icon />
                  {clearing ? "清空中…" : "清空记录"}
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="px-4 py-2 font-medium">时间</th>
                      <th className="px-4 py-2 font-medium">场景</th>
                      <th className="px-4 py-2 font-medium">模型</th>
                      <th className="px-4 py-2 text-right font-medium">
                        Tokens
                      </th>
                      <th className="px-4 py-2 text-right font-medium">费用</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.records.slice(0, 50).map((record) => (
                      <tr key={record.id} className="border-b last:border-0">
                        <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">
                          {formatDateTime(record.createdAt)}
                        </td>
                        <td className="px-4 py-2">
                          <p>{USAGE_TASK_LABELS[record.task]}</p>
                          {record.label ? (
                            <p className="max-w-[220px] truncate text-xs text-muted-foreground">
                              {record.label}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-2 text-xs text-muted-foreground">
                          {record.modelId}
                        </td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          {formatTokens(record.totalTokens)}
                          <span className="ml-1 text-xs text-muted-foreground">
                            ({formatTokens(record.inputTokens)} /{" "}
                            {formatTokens(record.outputTokens)})
                          </span>
                        </td>
                        <td className="px-4 py-2 text-right whitespace-nowrap font-medium">
                          {formatUsd(record.costUsd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <p className="text-xs text-muted-foreground">
              费用为按供应商公开价格估算，实际账单以供应商为准；未知模型按 $0
              展示。记录保存在当前浏览器的 IndexedDB。
            </p>
          </>
        ) : null}
      </main>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
