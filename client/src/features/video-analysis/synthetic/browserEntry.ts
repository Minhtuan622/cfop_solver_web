import { renderSyntheticVideo, type SyntheticRenderInput } from "./syntheticRenderer";

/** Điểm vào của bundle chạy trong Chromium (scripts/video-analysis/synth.mts); trả WebM dạng base64 cho Node. */
async function renderToBase64(input: SyntheticRenderInput) {
  const { webm, codec, frames } = await renderSyntheticVideo(input);
  let binary = "";
  for (let offset = 0; offset < webm.length; offset += 0x8000)
    binary += String.fromCharCode(...webm.subarray(offset, offset + 0x8000));
  return { base64: btoa(binary), codec, frames };
}

declare global {
  interface Window {
    renderSyntheticVideo?: typeof renderToBase64;
  }
}

window.renderSyntheticVideo = renderToBase64;
