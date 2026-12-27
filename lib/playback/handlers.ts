import type { PlaybackHandlers } from "@/lib/playback/types";
import { estimateSpeechDuration } from "@/lib/playback/speech";

/**
 * 默认 Action handlers。
 * speech 通过 context.speak 播放音频；TTS 失败时 speak 自行降级为字幕节奏。
 */
export const defaultPlaybackHandlers: PlaybackHandlers = {
  speech: async (action, context) => {
    if (action.type !== "speech") return;
    context.setSpeech({ roleId: action.roleId, text: action.text });
    const playback = context.speak(
      action.text,
      action.durationMs ?? estimateSpeechDuration(action.text),
    );
    await playback.done;
    if (!context.isInterrupted()) context.setSpeech(null);
  },

  spotlight: async (action, context) => {
    if (action.type !== "spotlight") return;
    const bulletIndex = Number(action.target.split(":").at(-1));
    if (!Number.isInteger(bulletIndex)) return;
    context.setSpotlight(bulletIndex);
    await context.wait(action.durationMs);
    if (!context.isInterrupted()) context.setSpotlight(null);
  },

  wb_open: async (action, context) => {
    if (action.type !== "wb_open") return;
    context.setWhiteboardOpen(true);
    await context.wait(action.durationMs);
  },

  wb_draw_text: async (action, context) => {
    if (action.type !== "wb_draw_text") return;
    context.addWhiteboardElement({
      kind: "text",
      id: action.id,
      x: action.x,
      y: action.y,
      text: action.text,
      fontSize: action.fontSize,
      color: action.color,
    });
    await context.wait(action.durationMs);
  },

  wb_draw_shape: async (action, context) => {
    if (action.type !== "wb_draw_shape") return;
    context.addWhiteboardElement({
      kind: "shape",
      id: action.id,
      shape: action.shape,
      x: action.x,
      y: action.y,
      width: action.width,
      height: action.height,
      color: action.color,
      strokeWidth: action.strokeWidth,
    });
    await context.wait(action.durationMs);
  },

  wb_clear: async (action, context) => {
    if (action.type !== "wb_clear") return;
    context.clearWhiteboardElements();
    await context.wait(action.durationMs);
  },
};
