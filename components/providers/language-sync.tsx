"use client";

import { useEffect } from "react";

import { useSettingsStore } from "@/lib/store/settings-store";

export function LanguageSync() {
  const language = useSettingsStore((state) => state.language);

  useEffect(() => {
    document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
  }, [language]);

  return null;
}
