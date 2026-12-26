import { reconstructBlind, type BlindResult } from "./blindReconstruct";
import { reconstructVideo, type ReconstructResult } from "./reconstructVideo";

type BrowserInput = { base64: string; fps: number; durationMs: number } & ({ blind: true } | { blind?: false; scramble: string; inspection: string });

/** Điểm vào của bundle chạy trong Chromium (scripts/video-analysis/recon.mts): đọc video từ base64, tua từng khung và dựng lại move. */
async function reconstructFromBase64(input: BrowserInput): Promise<ReconstructResult | BlindResult> {
  const blob = new Blob([Uint8Array.from(atob(input.base64), char => char.charCodeAt(0))], { type: "video/webm" });
  const video = document.createElement("video");
  video.muted = true;
  const objectUrl = URL.createObjectURL(blob);
  // Video hỏng không được chờ loadeddata/seeked vô hạn; ghi rõ lỗi vào benchmark.
  const waitForVideo = (event: "loadeddata" | "seeked", action: () => void) => new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timeout);
      video.removeEventListener(event, ready);
      video.removeEventListener("error", failed);
    };
    const ready = () => { cleanup(); resolve(); };
    const failed = () => { cleanup(); reject(new Error(`Cannot decode video (${event})`)); };
    const timeout = setTimeout(failed, 15_000);
    video.addEventListener(event, ready, { once: true });
    video.addEventListener("error", failed, { once: true });
    action();
  });
  try {
    await waitForVideo("loadeddata", () => { video.src = objectUrl; });
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const common = {
      fps: input.fps,
      frameCount: Math.round((input.durationMs * input.fps) / 1000),
      readFrame: async (index: number) => {
        const time = index / input.fps;
        if (Math.abs(video.currentTime - time) > 1e-4) {
          await waitForVideo("seeked", () => { video.currentTime = time; });
        }
        context.drawImage(video, 0, 0);
        return { width: canvas.width, height: canvas.height, data: context.getImageData(0, 0, canvas.width, canvas.height).data };
      },
    };
    return await (input.blind ? reconstructBlind(common) : reconstructVideo({ ...common, scramble: input.scramble, inspection: input.inspection }));
  } finally {
    URL.revokeObjectURL(objectUrl);
    video.removeAttribute("src");
    video.load();
  }
}

declare global {
  interface Window {
    reconstructFromBase64?: typeof reconstructFromBase64;
  }
}

window.reconstructFromBase64 = reconstructFromBase64;
