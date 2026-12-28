"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckIcon,
  Loader2Icon,
  RefreshCwIcon,
  SparklesIcon,
} from "lucide-react";
import { nanoid } from "nanoid";

import { SettingsSheet } from "@/components/settings/settings-sheet";
import { GenerationProgress } from "@/components/wizard/generation-progress";
import { OutlineList } from "@/components/wizard/outline-list";
import { RoleCards } from "@/components/wizard/role-cards";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { resolveProviderId } from "@/lib/ai/models";
import { estimateCostUsd } from "@/lib/ai/pricing";
import { saveClassroom } from "@/lib/db/classrooms";
import { recordUsage } from "@/lib/db/usage";
import {
  requestOutline,
  requestRoles,
  type GenerationAuth,
} from "@/lib/generation/api-client";
import { generateActionsForSections } from "@/lib/generation/pipeline";
import { formatTokens, formatUsd } from "@/lib/usage/format";
import { useGenerationStore } from "@/lib/store/generation-store";
import { useSettingsStore } from "@/lib/store/settings-store";
import {
  RolePreferenceSchema,
  type Classroom,
  type RolePreference,
  type Section,
} from "@/lib/types/classroom";
import type { TokenUsage, UsageTask } from "@/lib/types/usage";

const STEPS = [
  { id: "roles", label: "角色" },
  { id: "outline", label: "大纲" },
  { id: "actions", label: "生成" },
] as const;

function getAuth(): GenerationAuth {
  const { modelId, apiKeys } = useSettingsStore.getState();
  const provider = resolveProviderId(modelId);
  return {
    modelId,
    apiKey: provider ? apiKeys[provider] : undefined,
  };
}

function toErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "生成失败，请稍后重试";
}

export function GenerateWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const topic = (searchParams.get("topic") ?? "").trim();
  const parsedPreference = RolePreferenceSchema.safeParse(
    searchParams.get("pref"),
  );
  const rolePreference: RolePreference = parsedPreference.success
    ? parsedPreference.data
    : "auto";

  const step = useGenerationStore((state) => state.step);
  const roles = useGenerationStore((state) => state.roles);
  const title = useGenerationStore((state) => state.title);
  const summary = useGenerationStore((state) => state.summary);
  const sections = useGenerationStore((state) => state.sections);
  const sectionErrors = useGenerationStore((state) => state.sectionErrors);
  const error = useGenerationStore((state) => state.error);
  const init = useGenerationStore((state) => state.init);
  const setStep = useGenerationStore((state) => state.setStep);
  const setRoles = useGenerationStore((state) => state.setRoles);
  const setOutline = useGenerationStore((state) => state.setOutline);
  const setSections = useGenerationStore((state) => state.setSections);
  const setSectionStatus = useGenerationStore(
    (state) => state.setSectionStatus,
  );
  const setError = useGenerationStore((state) => state.setError);
  const setClassroomId = useGenerationStore((state) => state.setClassroomId);

  const [rolesLoading, setRolesLoading] = useState(false);
  const [outlineLoading, setOutlineLoading] = useState(false);
  const [actionsLoading, setActionsLoading] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [completion, setCompletion] = useState(false);
  const [sessionUsage, setSessionUsage] = useState({
    costUsd: 0,
    totalTokens: 0,
    calls: 0,
  });
  const startedRef = useRef(false);

  const trackUsage = useCallback(
    (
      task: UsageTask,
      usage: TokenUsage | undefined,
      label?: string,
      sectionId?: string,
    ) => {
      if (!usage || usage.totalTokens <= 0) return;

      const modelId = getAuth().modelId;
      const costUsd = estimateCostUsd(modelId, usage);
      setSessionUsage((current) => ({
        costUsd: current.costUsd + costUsd,
        totalTokens: current.totalTokens + usage.totalTokens,
        calls: current.calls + usage.calls,
      }));

      void recordUsage({
        task,
        modelId,
        usage,
        ...(label ? { label } : {}),
        ...(sectionId ? { sectionId } : {}),
      }).catch(() => undefined);
    },
    [],
  );

  const runRoles = useCallback(async () => {
    setRolesLoading(true);
    setError(null);
    try {
      const result = await requestRoles({
        topic,
        rolePreference,
        auth: getAuth(),
      });
      setRoles(result.roles);
      trackUsage("roles", result.usage, `角色 · ${topic}`);
    } catch (runError) {
      setError(toErrorMessage(runError));
    } finally {
      setRolesLoading(false);
    }
  }, [
    rolePreference,
    setError,
    setRoles,
    topic,
    trackUsage,
  ]);

  useEffect(() => {
    if (topic.length < 5 || startedRef.current) return;
    startedRef.current = true;
    init(topic, rolePreference);
    void runRoles();
  }, [init, rolePreference, runRoles, topic]);

  async function runOutline() {
    setOutlineLoading(true);
    setError(null);
    try {
      const outline = await requestOutline({
        topic,
        roles,
        auth: getAuth(),
      });
      setOutline(outline);
      setStep("outline");
      trackUsage("outline", outline.usage, `大纲 · ${topic}`);
    } catch (runError) {
      setError(toErrorMessage(runError));
    } finally {
      setOutlineLoading(false);
    }
  }

  async function persistAndGo(finalSections: Section[]) {
    const state = useGenerationStore.getState();
    const language = useSettingsStore.getState().language;
    const now = new Date().toISOString();

    const classroom: Classroom = {
      id: nanoid(12),
      topic,
      rolePreference: state.rolePreference,
      modelId: getAuth().modelId,
      language,
      title: state.title,
      summary: state.summary,
      roles: state.roles,
      sections: finalSections,
      createdAt: now,
      updatedAt: now,
      version: 1,
    };

    try {
      await saveClassroom(classroom);
      setClassroomId(classroom.id);
      setStep("done");
      router.push(`/classroom/${classroom.id}`);
    } catch (saveError) {
      setError(`课堂保存失败：${toErrorMessage(saveError)}`);
    }
  }

  async function runActions() {
    setStep("actions");
    setActionsLoading(true);
    setCompletion(false);
    setError(null);

    try {
      const finalSections = await generateActionsForSections({
        topic,
        roles,
        sections,
        auth: getAuth(),
        concurrency: 3,
        onProgress: (sectionId, status, sectionError) =>
          setSectionStatus(sectionId, status, sectionError),
        onUsage: (sectionId, usage) =>
          trackUsage("actions", usage, `章节 · ${topic}`, sectionId),
      });
      setSections(finalSections);

      if (finalSections.every((section) => section.status === "ready")) {
        await persistAndGo(finalSections);
      } else {
        setCompletion(true);
      }
    } catch (runError) {
      setError(toErrorMessage(runError));
    } finally {
      setActionsLoading(false);
    }
  }

  async function retrySection(section: Section) {
    setRetryingId(section.id);
    setSectionStatus(section.id, "generating");

    try {
      const [updated] = await generateActionsForSections({
        topic,
        roles,
        sections: [section],
        auth: getAuth(),
        concurrency: 1,
        onProgress: (sectionId, status, sectionError) =>
          setSectionStatus(sectionId, status, sectionError),
        onUsage: (sectionId, usage) =>
          trackUsage("actions", usage, `章节 · ${topic}`, sectionId),
      });

      if (updated) {
        const current = useGenerationStore.getState().sections;
        const merged = current.map((item) =>
          item.id === updated.id ? updated : item,
        );
        setSections(merged);

        if (merged.every((item) => item.status === "ready")) {
          await persistAndGo(merged);
        }
      }
    } finally {
      setRetryingId(null);
    }
  }

  async function retryFailedSections() {
    const failed = useGenerationStore
      .getState()
      .sections.filter((section) => section.status === "failed");
    if (failed.length === 0) return;

    setActionsLoading(true);
    try {
      const updated = await generateActionsForSections({
        topic,
        roles,
        sections: failed,
        auth: getAuth(),
        concurrency: 3,
        onProgress: (sectionId, status, sectionError) =>
          setSectionStatus(sectionId, status, sectionError),
        onUsage: (sectionId, usage) =>
          trackUsage("actions", usage, `章节 · ${topic}`, sectionId),
      });

      const current = useGenerationStore.getState().sections;
      const merged = current.map(
        (section) =>
          updated.find((item) => item.id === section.id) ?? section,
      );
      setSections(merged);

      if (merged.every((section) => section.status === "ready")) {
        await persistAndGo(merged);
      }
    } finally {
      setActionsLoading(false);
    }
  }

  const retryCurrent = () => {
    const state = useGenerationStore.getState();
    if (state.roles.length === 0) void runRoles();
    else if (!state.title) void runOutline();
    else void retryFailedSections();
  };

  if (topic.length < 5) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <AlertCircleIcon className="size-8 text-destructive" />
        <h1 className="text-xl font-semibold">缺少学习主题</h1>
        <p className="text-sm text-muted-foreground">
          请先在首页输入 5–500 字的主题，再进入生成向导。
        </p>
        <Link
          href="/"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          返回首页
        </Link>
      </main>
    );
  }

  const currentIndex = step === "done" ? 2 : STEPS.findIndex((item) => item.id === step);
  const failedCount = sections.filter(
    (section) => section.status === "failed",
  ).length;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2 font-medium">
            <SparklesIcon className="size-4 text-primary" />
            AIClassRoom
          </Link>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => router.push("/")}
            >
              首页
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => router.push("/usage")}
            >
              用量
            </Button>
            <SettingsSheet />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-6 py-8">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            生成向导
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">{topic}</h1>
        </div>

        <ol className="flex items-center gap-2">
          {STEPS.map((item, index) => {
            const done = index < currentIndex || step === "done";
            const active = index === currentIndex && step !== "done";
            return (
              <li key={item.id} className="flex flex-1 items-center gap-2">
                <span
                  className={
                    done
                      ? "flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground"
                      : active
                        ? "flex size-7 items-center justify-center rounded-full border-2 border-primary text-xs font-medium text-primary"
                        : "flex size-7 items-center justify-center rounded-full border text-xs font-medium text-muted-foreground"
                  }
                >
                  {done ? <CheckIcon className="size-3.5" /> : index + 1}
                </span>
                <span
                  className={
                    active
                      ? "text-sm font-medium"
                      : "text-sm text-muted-foreground"
                  }
                >
                  {item.label}
                </span>
                {index < STEPS.length - 1 ? (
                  <span className="h-px flex-1 bg-border" />
                ) : null}
              </li>
            );
          })}
        </ol>

        {sessionUsage.calls > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs">
            <span className="text-muted-foreground">
              本次生成：{sessionUsage.calls} 次模型调用 ·{" "}
              {formatTokens(sessionUsage.totalTokens)} tokens
            </span>
            <span className="font-medium">
              估算费用 {formatUsd(sessionUsage.costUsd)}
            </span>
          </div>
        ) : null}

        {error ? (
          <div className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3">
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
            <p className="min-w-0 flex-1 text-sm text-destructive">{error}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={retryCurrent}
            >
              <RefreshCwIcon />
              重试
            </Button>
          </div>
        ) : null}

        {step === "roles" ? (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">1. 课堂角色</h2>
            {rolesLoading ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Skeleton className="h-32 sm:col-span-2" />
                <Skeleton className="h-32" />
                <Skeleton className="h-32" />
              </div>
            ) : roles.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  还没有生成角色，请检查模型与 API Key 后重试。
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void runRoles()}
                >
                  <RefreshCwIcon />
                  重新生成角色
                </Button>
              </div>
            ) : (
              <RoleCards roles={roles} />
            )}
            <div className="flex justify-end">
              <Button
                type="button"
                onClick={() => void runOutline()}
                disabled={roles.length === 0 || outlineLoading}
              >
                {outlineLoading ? (
                  <Loader2Icon className="animate-spin" />
                ) : null}
                {outlineLoading ? "正在生成大纲…" : "下一步：生成大纲"}
                {!outlineLoading ? <ArrowRightIcon /> : null}
              </Button>
            </div>
          </section>
        ) : null}

        {step === "outline" ? (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">2. 课程大纲</h2>
            {outlineLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-8 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : !title ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  大纲尚未生成，请重试或返回上一步。
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void runOutline()}
                  disabled={roles.length === 0}
                >
                  <RefreshCwIcon />
                  重新生成大纲
                </Button>
              </div>
            ) : (
              <OutlineList title={title} summary={summary} sections={sections} />
            )}
            <div className="flex justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep("roles")}
                disabled={outlineLoading}
              >
                上一步
              </Button>
              <Button
                type="button"
                onClick={() => void runActions()}
                disabled={!title || outlineLoading || actionsLoading}
              >
                <SparklesIcon />
                开始生成课堂
              </Button>
            </div>
          </section>
        ) : null}

        {step === "actions" ? (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">3. 生成课堂</h2>
            <GenerationProgress
              sections={sections}
              sectionErrors={sectionErrors}
              retryingId={retryingId}
              onRetry={(section) => void retrySection(section)}
            />

            {completion ? (
              <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
                <p className="text-sm">
                  生成结束：{sections.length - failedCount} 章成功，
                  {failedCount} 章失败。失败章节不会阻塞课堂进入。
                </p>
                <div className="flex flex-wrap gap-2">
                  {failedCount > 0 ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void retryFailedSections()}
                      disabled={actionsLoading}
                    >
                      {actionsLoading ? (
                        <Loader2Icon className="animate-spin" />
                      ) : (
                        <RefreshCwIcon />
                      )}
                      重试失败章节
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    onClick={() => void persistAndGo(sections)}
                  >
                    进入课堂
                    <ArrowRightIcon />
                  </Button>
                </div>
              </div>
            ) : actionsLoading ? (
              <p className="text-sm text-muted-foreground">
                正在按章节生成场景，最多 3 章并发…
              </p>
            ) : null}
          </section>
        ) : null}

        {step === "done" ? (
          <div className="flex flex-col items-center gap-3 py-16">
            <Loader2Icon className="size-6 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">正在进入课堂…</p>
          </div>
        ) : null}
      </main>
    </div>
  );
}
