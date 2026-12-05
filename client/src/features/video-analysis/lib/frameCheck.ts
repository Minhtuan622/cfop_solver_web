export type FrameProblem = "dark" | "bright" | "lowResolution" | "lowFps" | "noSignal";

export type CameraSettings = { width?: number; height?: number; frameRate?: number };

/** Độ sáng trung bình (0–255) của dữ liệu RGBA, theo công thức Rec.601; lấy mẫu cách quãng cho nhẹ. */
export function meanLuma(rgba: ArrayLike<number>, stride = 4): number {
  let sum = 0;
  let count = 0;
  for (let i = 0; i + 2 < rgba.length; i += 4 * stride) {
    sum += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
    count += 1;
  }
  return count ? sum / count : 0;
}

/** Các vấn đề của khung hình xem trước: tối/chói quá, độ phân giải hoặc fps thấp (lượt giải nhanh cần 60 fps). */
export function frameProblems(settings: CameraSettings, luma: number | null): FrameProblem[] {
  const problems: FrameProblem[] = [];
  if (luma === null) problems.push("noSignal");
  else if (luma < 45) problems.push("dark");
  else if (luma > 215) problems.push("bright");
  if (Math.min(settings.width ?? Infinity, settings.height ?? Infinity) < 720) problems.push("lowResolution");
  if ((settings.frameRate ?? Infinity) < 29) problems.push("lowFps");
  return problems;
}

/** Chọn mime cho MediaRecorder: ưu tiên WebM VP9/VP8, sau đó MP4, cuối cùng để trình duyệt tự chọn. */
export function pickRecorderMime(isSupported: (mime: string) => boolean): string | undefined {
  return ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"].find(isSupported);
}
