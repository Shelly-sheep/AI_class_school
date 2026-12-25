"use client";

import { create } from "zustand";

import type {
  PlaybackSnapshot,
  PlaybackStatus,
  SpeechState,
} from "@/lib/playback/types";

interface PlaybackState extends PlaybackSnapshot {
  setSnapshot: (snapshot: PlaybackSnapshot) => void;
  reset: () => void;
}

const initialSnapshot: PlaybackSnapshot = {
  status: "idle",
  sectionIndex: 0,
  actionIndex: 0,
  spotlightBullet: null,
  currentSpeech: null,
  whiteboardOpen: false,
  whiteboardElements: [],
};

export const usePlaybackStore = create<PlaybackState>()((set) => ({
  ...initialSnapshot,

  setSnapshot: (snapshot) => set(snapshot),

  reset: () => set(initialSnapshot),
}));

export type { PlaybackStatus, SpeechState };
