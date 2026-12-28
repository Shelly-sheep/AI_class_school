import {
  USAGE_TASK_LABELS,
  type UsageRecord,
  type UsageTask,
} from "@/lib/types/usage";

export interface UsageBucket {
  costUsd: number;
  tokens: number;
  calls: number;
}

export interface DailyUsage extends UsageBucket {
  date: string;
  label: string;
}

export interface ModelUsage extends UsageBucket {
  modelId: string;
}

export interface UsageSummary extends UsageBucket {
  inputTokens: number;
  outputTokens: number;
  todayCostUsd: number;
  byTask: Record<UsageTask, UsageBucket>;
  byModel: ModelUsage[];
  daily: DailyUsage[];
}

function emptyBucket(): UsageBucket {
  return { costUsd: 0, tokens: 0, calls: 0 };
}

function addToBucket(bucket: UsageBucket, record: UsageRecord): void {
  bucket.costUsd += record.costUsd;
  bucket.tokens += record.totalTokens;
  bucket.calls += record.calls;
}

function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function dayLabel(date: Date): string {
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

/** 汇总用量记录：总量、今日、按任务、按模型、最近 N 天趋势 */
export function summarizeUsage(
  records: UsageRecord[],
  days = 7,
  now = new Date(),
): UsageSummary {
  const byTask = Object.fromEntries(
    (Object.keys(USAGE_TASK_LABELS) as UsageTask[]).map((task) => [
      task,
      emptyBucket(),
    ]),
  ) as Record<UsageTask, UsageBucket>;

  const modelMap = new Map<string, ModelUsage>();
  const dailyMap = new Map<string, DailyUsage>();
  const safeDays = Math.max(1, Math.min(30, Math.floor(days)));

  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - offset,
    );
    dailyMap.set(dayKey(date), {
      ...emptyBucket(),
      date: dayKey(date),
      label: dayLabel(date),
    });
  }

  const summary: UsageSummary = {
    ...emptyBucket(),
    inputTokens: 0,
    outputTokens: 0,
    todayCostUsd: 0,
    byTask,
    byModel: [],
    daily: [],
  };

  const today = dayKey(now);

  for (const record of records) {
    summary.costUsd += record.costUsd;
    summary.tokens += record.totalTokens;
    summary.calls += record.calls;
    summary.inputTokens += record.inputTokens;
    summary.outputTokens += record.outputTokens;
    addToBucket(byTask[record.task], record);

    const model = modelMap.get(record.modelId) ?? {
      ...emptyBucket(),
      modelId: record.modelId,
    };
    addToBucket(model, record);
    modelMap.set(record.modelId, model);

    const created = new Date(record.createdAt);
    if (Number.isNaN(created.getTime())) continue;

    const key = dayKey(created);
    if (key === today) summary.todayCostUsd += record.costUsd;

    const daily = dailyMap.get(key);
    if (daily) addToBucket(daily, record);
  }

  summary.byModel = [...modelMap.values()].sort(
    (left, right) =>
      right.costUsd - left.costUsd || right.tokens - left.tokens,
  );
  summary.daily = [...dailyMap.values()];

  return summary;
}
