"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

import { FALLBACK_MODEL_ID } from "@/lib/ai/models";
import {
  SettingsSchema,
  type Language,
  type ProviderId,
  type Settings,
} from "@/lib/types/settings";

export interface SettingsStore extends Settings {
  setApiKey: (provider: ProviderId, apiKey: string) => void;
  setModelId: (modelId: string) => void;
  setLanguage: (language: Language) => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      apiKeys: {},
      modelId: FALLBACK_MODEL_ID,
      language: "zh",
      ttsEnabled: true,
      ttsProvider: "openai",
      ttsVoice: "alloy",

      setApiKey: (provider, apiKey) =>
        set((state) => {
          const nextApiKeys = { ...state.apiKeys };
          const trimmed = apiKey.trim();
          if (trimmed) {
            nextApiKeys[provider] = trimmed;
          } else {
            delete nextApiKeys[provider];
          }
          return { apiKeys: nextApiKeys };
        }),

      setModelId: (modelId) => set({ modelId }),

      setLanguage: (language) => set({ language }),
    }),
    {
      name: "aiclassroom-settings",
      version: 1,
      partialize: (state) => ({
        apiKeys: state.apiKeys,
        modelId: state.modelId,
        language: state.language,
        ttsEnabled: state.ttsEnabled,
        ttsProvider: state.ttsProvider,
        ttsVoice: state.ttsVoice,
      }),
      merge: (persistedState, currentState) => {
        const parsed = SettingsSchema.partial().safeParse(persistedState);
        return parsed.success
          ? { ...currentState, ...parsed.data }
          : currentState;
      },
    },
  ),
);
