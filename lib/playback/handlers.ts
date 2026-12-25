import type { PlaybackHandlers } from "@/lib/playback/types";

function estimateSpeechDuration(text: string): number {
  return Math.min(9_000, Math.max(1_500, 1_200 + text.length * 120));
}

/**
 * 默认 Action handlers。
 * M1-3 只渲染 Slide；白板/测验动作保留时间节奏，视觉在 M2 接入。
 */
export const defaultPlaybackHandlers: PlaybackHandlers = {
  speech: async (action, context) => {
    if (action.type !== "speech") return;
    context.setSpeech({ roleId: action.roleId, text: action.text });
    await context.wait(action.durationMs ?? estimateSpeechDuration(action.text));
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
