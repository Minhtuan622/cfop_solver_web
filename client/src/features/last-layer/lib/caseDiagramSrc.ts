import { caseDiagramSvg } from "./caseDiagram";

export type DiagramLane =
  | "pyraminx"
  | "skewb"
  | "squareOne"
  | "fourByFourParity"
  | "fiveByFiveL2E"
  | "ftoL3t"
  | "fto2LookL3t"
  | "cfop"
  | "twoByTwo"
  | "lastLayer";

/** Đổi theo nội dung thư mục hình, để máy đã cài web không giữ mãi hình vẽ cũ. */
const VERSION = typeof __DIAGRAM_VERSION__ === "string" ? __DIAGRAM_VERSION__ : "dev";

const isFacelets = (value: string) => /^[URFDLB]+$/.test(value) && (value.length === 54 || value.length === 24);

/**
 * Khối 3×3 và 2×2 vẽ thẳng từ sticker (cùng hàm sinh ra file trong public/diagrams),
 * nên luôn đúng bản mới. Puzzle khác dùng file vẽ sẵn.
 */
export function caseDiagramSrc({
  lane,
  state,
  facelets,
  caseId,
  family,
}: {
  lane?: DiagramLane;
  state: string;
  facelets?: string;
  caseId?: string;
  family?: string;
}): string | null {
  const id = state.includes(":") ? state.split(":").slice(1).join(":") : caseId;
  const stickers = [facelets, state].find(value => value !== undefined && isFacelets(value));
  if (stickers) return `data:image/svg+xml;utf8,${encodeURIComponent(caseDiagramSvg(stickers, { id: caseId ?? id, family }))}`;
  return lane && id ? `/diagrams/${lane}/${encodeURIComponent(id)}.svg?v=${VERSION}` : null;
}
