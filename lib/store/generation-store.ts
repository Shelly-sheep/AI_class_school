"use client";

import { create } from "zustand";

import type {
  Role,
  RolePreference,
  Section,
  SectionStatus,
} from "@/lib/types/classroom";

export type WizardStep = "roles" | "outline" | "actions" | "done";

interface GenerationState {
  topic: string;
  rolePreference: RolePreference;
  step: WizardStep;
  roles: Role[];
  title: string;
  summary: string;
  sections: Section[];
  sectionErrors: Record<string, string>;
  error: string | null;
  classroomId: string | null;

  init: (topic: string, rolePreference: RolePreference) => void;
  setStep: (step: WizardStep) => void;
  setRoles: (roles: Role[]) => void;
  setOutline: (outline: {
    title: string;
    summary: string;
    sections: Section[];
  }) => void;
  setSections: (sections: Section[]) => void;
  setSectionStatus: (
    sectionId: string,
    status: SectionStatus,
    error?: string,
  ) => void;
  setError: (error: string | null) => void;
  setClassroomId: (classroomId: string) => void;
  reset: () => void;
}

const initialState = {
  topic: "",
  rolePreference: "auto" as RolePreference,
  step: "roles" as WizardStep,
  roles: [] as Role[],
  title: "",
  summary: "",
  sections: [] as Section[],
  sectionErrors: {} as Record<string, string>,
  error: null as string | null,
  classroomId: null as string | null,
};

export const useGenerationStore = create<GenerationState>()((set) => ({
  ...initialState,

  init: (topic, rolePreference) =>
    set({ ...initialState, topic, rolePreference }),

  setStep: (step) => set({ step }),

  setRoles: (roles) => set({ roles }),

  setOutline: ({ title, summary, sections }) =>
    set({ title, summary, sections, error: null }),

  setSections: (sections) => set({ sections }),

  setSectionStatus: (sectionId, status, error) =>
    set((state) => {
      const sectionErrors = { ...state.sectionErrors };
      if (status === "failed") {
        sectionErrors[sectionId] = error ?? "生成失败";
      } else {
        delete sectionErrors[sectionId];
      }

      return {
        sectionErrors,
        sections: state.sections.map((section) =>
          section.id === sectionId
            ? {
                ...section,
                status,
                scene: status === "failed" ? null : section.scene,
              }
            : section,
        ),
      };
    }),

  setError: (error) => set({ error }),

  setClassroomId: (classroomId) => set({ classroomId }),

  reset: () => set({ ...initialState }),
}));
