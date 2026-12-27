import type {
  Action,
  ActionType,
  Classroom,
  Section,
  WbShapeKind,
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

export interface WhiteboardTextElement {
  kind: "text";
  id: string;
  x: number;
  y: number;
  text: string;
  fontSize: number;
  color: string;
}

export interface WhiteboardShapeElement {
  kind: "shape";
  id: string;
  shape: WbShapeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  strokeWidth: number;
}

export type WhiteboardElement =
  | WhiteboardTextElement
  | WhiteboardShapeElement;

export interface PlaybackSnapshot {
  status: PlaybackStatus;
  sectionIndex: number;
  actionIndex: number;
  spotlightBullet: number | null;
  currentSpeech: SpeechState | null;
  whiteboardOpen: boolean;
  whiteboardElements: WhiteboardElement[];
}

export interface SpeechPlayback {
  done: Promise<void>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

export type SpeechSynthesizer = (
  text: string,
  fallbackMs: number,
) => SpeechPlayback;

export interface PlaybackContext {
  classroom: Classroom;
  section: Section;
  wait: (ms: number) => Promise<void>;
  speak: SpeechSynthesizer;
  setSpotlight: (bulletIndex: number | null) => void;
  setSpeech: (speech: SpeechState | null) => void;
  setWhiteboardOpen: (open: boolean) => void;
  addWhiteboardElement: (element: WhiteboardElement) => void;
  clearWhiteboardElements: () => void;
  isInterrupted: () => boolean;
}

export type ActionHandler = (
  action: Action,
  context: PlaybackContext,
) => Promise<void>;

export type PlaybackHandlers = Record<ActionType, ActionHandler>;
