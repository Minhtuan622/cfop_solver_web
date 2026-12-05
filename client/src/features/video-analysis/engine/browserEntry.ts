import { reconstructVideo, type ReconstructResult } from "./reconstructVideo";

/** Điểm vào của bundle chạy trong Chromium (scripts/video-analysis/recon.mts): đọc video từ base64, tua từng khung và dựng lại move. */
async function reconstructFromBase64(input: { base64: string; scramble: string; inspection: string; fps: number; durationMs: number }): Promise<ReconstructResult> {
  const blob = new Blob([Uint8Array.from(atob(input.base64), char => char.charCodeAt(0))], { type: "video/webm" });
  const video = document.createElement("video");
  video.muted = true;
  video.src = URL.createObjectURL(blob);
  await new Promise(resolve => (video.onloadeddata = resolve));
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  return reconstructVideo({
    scramble: input.scramble,
    inspection: input.inspection,
    fps: input.fps,
    frameCount: Math.round((input.durationMs * input.fps) / 1000),
    readFrame: async index => {
      // Tua vào giữa khung: tua đúng biên giữa hai khung có thể trả về khung trước do làm tròn timestamp.
      const time = index / input.fps;
      if (Math.abs(video.currentTime - time) > 1e-4) {
        video.currentTime = time;
        await new Promise(resolve => (video.onseeked = resolve));
      }
      context.drawImage(video, 0, 0);
      return { width: canvas.width, height: canvas.height, data: context.getImageData(0, 0, canvas.width, canvas.height).data };
    },
  });
}

declare global {
  interface Window {
    reconstructFromBase64?: typeof reconstructFromBase64;
  }
}

window.reconstructFromBase64 = reconstructFromBase64;
