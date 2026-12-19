"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  Loader2Icon,
  SettingsIcon,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  PROVIDER_LABELS,
  getDefaultModelForProvider,
  getModelsByProvider,
} from "@/lib/ai/models";
import { useSettingsStore } from "@/lib/store/settings-store";
import {
  ProviderIdSchema,
  VerifyModelResponseSchema,
  type Language,
  type ProviderId,
  type Theme,
} from "@/lib/types/settings";

const COPY = {
  zh: {
    title: "设置",
    description: "配置模型、API Key、主题与语言。",
    trigger: "打开设置",
    modelTab: "模型",
    appearanceTab: "外观",
    provider: "供应商",
    model: "模型",
    apiKey: "API Key",
    apiKeyPlaceholder: "sk-...",
    apiKeyHint:
      "仅保存在本机浏览器，不写入服务端；留空则使用服务端 .env.local 中对应供应商的 Key。",
    test: "测试连接",
    testing: "测试中…",
    save: "保存模型设置",
    saved: "模型设置已保存",
    testSuccess: "连接成功",
    testFailed: "连接失败",
    networkError: "网络错误，请稍后重试",
    theme: "主题",
    language: "语言",
    themes: {
      light: "亮色",
      dark: "暗色",
      system: "跟随系统",
    },
    languages: {
      zh: "中文",
      en: "English",
    },
  },
  en: {
    title: "Settings",
    description: "Configure model, API key, theme and language.",
    trigger: "Open settings",
    modelTab: "Model",
    appearanceTab: "Appearance",
    provider: "Provider",
    model: "Model",
    apiKey: "API Key",
    apiKeyPlaceholder: "sk-...",
    apiKeyHint:
      "Stored only in this browser, never written to the server. Leave empty to use the provider key from .env.local.",
    test: "Test connection",
    testing: "Testing…",
    save: "Save model settings",
    saved: "Model settings saved",
    testSuccess: "Connected",
    testFailed: "Connection failed",
    networkError: "Network error, please try again",
    theme: "Theme",
    language: "Language",
    themes: {
      light: "Light",
      dark: "Dark",
      system: "System",
    },
    languages: {
      zh: "中文",
      en: "English",
    },
  },
} as const;

type TestStatus =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "success"; message: string }
  | { kind: "error"; message: string };

function resolveProvider(modelId: string): ProviderId {
  const parsed = ProviderIdSchema.safeParse(modelId.split("/")[0]);
  return parsed.success ? parsed.data : "deepseek";
}

export function SettingsSheet() {
  const storedModelId = useSettingsStore((state) => state.modelId);
  const storedApiKeys = useSettingsStore((state) => state.apiKeys);
  const language = useSettingsStore((state) => state.language);
  const setApiKey = useSettingsStore((state) => state.setApiKey);
  const setModelId = useSettingsStore((state) => state.setModelId);
  const setLanguage = useSettingsStore((state) => state.setLanguage);

  const { theme, setTheme } = useTheme();
  const copy = COPY[language];

  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState<ProviderId>(() =>
    resolveProvider(storedModelId),
  );
  const [modelId, setLocalModelId] = useState(storedModelId);
  const [apiKey, setLocalApiKey] = useState("");
  const [status, setStatus] = useState<TestStatus>({ kind: "idle" });

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      const nextProvider = resolveProvider(storedModelId);
      setProvider(nextProvider);
      setLocalModelId(storedModelId);
      setLocalApiKey(storedApiKeys[nextProvider] ?? "");
      setStatus({ kind: "idle" });
    }
    setOpen(nextOpen);
  }

  const providerModels = getModelsByProvider(provider);
  const modelLabels = Object.fromEntries(
    providerModels.map((model) => [model.id, model.label]),
  );

  function handleProviderChange(nextProvider: ProviderId) {
    setProvider(nextProvider);
    setLocalModelId(getDefaultModelForProvider(nextProvider));
    setLocalApiKey(storedApiKeys[nextProvider] ?? "");
    setStatus({ kind: "idle" });
  }

  function handleSave() {
    setApiKey(provider, apiKey);
    setModelId(modelId);
    setStatus({ kind: "idle" });
    toast.success(copy.saved);
  }

  async function handleTest() {
    setStatus({ kind: "loading" });
    try {
      const response = await fetch("/api/verify-model", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modelId,
          apiKey: apiKey.trim() || undefined,
        }),
      });
      const parsed = VerifyModelResponseSchema.safeParse(
        await response.json(),
      );
      if (!parsed.success) {
        setStatus({ kind: "error", message: copy.testFailed });
        return;
      }
      if (parsed.data.ok) {
        setStatus({
          kind: "success",
          message: `${copy.testSuccess} · ${parsed.data.data.latencyMs} ms`,
        });
      } else {
        setStatus({ kind: "error", message: parsed.data.error.message });
      }
    } catch {
      setStatus({ kind: "error", message: copy.networkError });
    }
  }

  const themeOptions: Theme[] = ["light", "dark", "system"];
  const languageOptions: Language[] = ["zh", "en"];

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label={copy.trigger}
            title={copy.trigger}
          />
        }
      >
        <SettingsIcon />
      </SheetTrigger>

      <SheetContent className="w-full data-[side=right]:w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{copy.title}</SheetTitle>
          <SheetDescription>{copy.description}</SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4">
          <Tabs defaultValue="model">
            <TabsList className="w-full">
              <TabsTrigger value="model">{copy.modelTab}</TabsTrigger>
              <TabsTrigger value="appearance">
                {copy.appearanceTab}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="model">
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="settings-provider">{copy.provider}</Label>
                  <Select
                    items={PROVIDER_LABELS}
                    value={provider}
                    onValueChange={(value) => {
                      if (value) handleProviderChange(value as ProviderId);
                    }}
                  >
                    <SelectTrigger id="settings-provider" className="w-full">
                      <SelectValue>{PROVIDER_LABELS[provider]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(PROVIDER_LABELS).map(
                        ([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="settings-model">{copy.model}</Label>
                  <Select
                    items={modelLabels}
                    value={modelId}
                    onValueChange={(value) => {
                      if (value) {
                        setLocalModelId(value);
                        setStatus({ kind: "idle" });
                      }
                    }}
                  >
                    <SelectTrigger id="settings-model" className="w-full">
                      <SelectValue>
                        {modelLabels[modelId] ?? modelId}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {providerModels.map((model) => (
                        <SelectItem key={model.id} value={model.id}>
                          {model.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {modelId}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="settings-api-key">{copy.apiKey}</Label>
                  <Input
                    id="settings-api-key"
                    type="password"
                    value={apiKey}
                    placeholder={copy.apiKeyPlaceholder}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(event) => {
                      setLocalApiKey(event.target.value);
                      setStatus({ kind: "idle" });
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    {copy.apiKeyHint}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleTest}
                    disabled={status.kind === "loading"}
                  >
                    {status.kind === "loading" ? (
                      <Loader2Icon className="animate-spin" />
                    ) : null}
                    {status.kind === "loading" ? copy.testing : copy.test}
                  </Button>
                </div>

                {status.kind === "success" || status.kind === "error" ? (
                  <p
                    className={cn(
                      "flex items-center gap-1.5 text-xs",
                      status.kind === "success"
                        ? "text-primary"
                        : "text-destructive",
                    )}
                  >
                    {status.kind === "success" ? (
                      <CheckCircle2Icon className="size-3.5 shrink-0" />
                    ) : (
                      <AlertCircleIcon className="size-3.5 shrink-0" />
                    )}
                    {status.message}
                  </p>
                ) : null}

                <Button type="button" className="w-full" onClick={handleSave}>
                  {copy.save}
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="appearance">
              <div className="space-y-6 py-4">
                <div className="space-y-2">
                  <Label>{copy.theme}</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {themeOptions.map((option) => (
                      <Button
                        key={option}
                        type="button"
                        variant={theme === option ? "default" : "outline"}
                        onClick={() => setTheme(option)}
                      >
                        {copy.themes[option]}
                      </Button>
                    ))}
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <Label>{copy.language}</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {languageOptions.map((option) => (
                      <Button
                        key={option}
                        type="button"
                        variant={language === option ? "default" : "outline"}
                        onClick={() => setLanguage(option)}
                      >
                        {copy.languages[option]}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </SheetContent>
    </Sheet>
  );
}
