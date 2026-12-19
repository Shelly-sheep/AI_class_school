import type {
  Action,
  ActionType,
  Classroom,
  Section,
} from "@/lib/types/classroom";

export type PlaybackStatus =
  | "idle"
  | "ready"
  | "playing"
  | "paused"
  | "finished";

export interface SpeechState {
  roleId: string;
  text: string;
}

export interface PlaybackSnapshot {
  status: PlaybackStatus;
  sectionIndex: number;
  actionIndex: number;
  spotlightBullet: number | null;
  currentSpeech: SpeechState | null;
}

export interface PlaybackContext {
  classroom: Classroom;
  section: Section;
  wait: (ms: number) => Promise<void>;
  setSpotlight: (bulletIndex: number | null) => void;
  setSpeech: (speech: SpeechState | null) => void;
  isInterrupted: () => boolean;
}

export type ActionHandler = (
  action: Action,
  context: PlaybackContext,
) => Promise<void>;

export type PlaybackHandlers = Record<ActionType, ActionHandler>;
