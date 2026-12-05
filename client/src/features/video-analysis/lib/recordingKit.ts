import { parseFastMoves, stateFromScramble } from "@/lib/fastCube";
import { findLabelProblems, type VideoLabel } from "./reconstruction";

/** Một lượt trong bộ kịch bản quay: scramble, hướng cầm và lời giải chia phase lấy từ bộ giải. */
export type KitItem = {
  id: string;
  scramble: string;
  inspection: string;
  /** `moves` viết cách nhau bằng dấu cách, đúng như bộ giải trả về cho phase đó. */
  phases: { name: string; moves: string; caseId?: string | null }[];
};

/** Đáp án cho video tự quay: không có thời điểm từng move, chỉ có thứ tự move và phase. */
export function createRecordedLabel(item: KitItem): VideoLabel {
  const moves: VideoLabel["moves"] = [];
  const phases: VideoLabel["phases"] = [];
  for (const phase of item.phases) {
    const tokens = parseFastMoves(phase.moves);
    if (!tokens.length) continue;
    phases.push({ name: phase.name, from: moves.length, to: moves.length + tokens.length });
    moves.push(...tokens.map(move => ({ move })));
  }
  const label: VideoLabel = {
    version: 1,
    id: item.id,
    source: "recorded",
    scramble: item.scramble,
    inspection: item.inspection,
    moves,
    phases,
  };
  const problems = findLabelProblems(label);
  if (problems.length) throw new Error(`Invalid kit item ${item.id}: ${JSON.stringify(problems)}`);
  return label;
}

const PRINT_COLORS: Record<string, string> = {
  U: "#ffffff",
  R: "#d0141e",
  F: "#00a046",
  D: "#ffd500",
  L: "#ff6d00",
  B: "#0046ad",
};

/** Vị trí (theo ô) của từng mặt trên lưới trải phẳng: U trên F; L, F, R, B một hàng; D dưới F. */
const NET_LAYOUT: Record<string, [number, number]> = { U: [3, 0], L: [0, 3], F: [3, 3], R: [6, 3], B: [9, 3], D: [3, 6] };
const FACE_ORDER = ["U", "R", "F", "D", "L", "B"];

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
}

/** Lưới màu sau khi scramble, cầm trắng trên xanh lá trước, để tự kiểm đã đảo đúng chưa. */
export function scrambleNetSvg(scramble: string, cell = 14): string {
  const state = stateFromScramble(scramble);
  const rects = FACE_ORDER.flatMap((face, faceIndex) => {
    const [column, row] = NET_LAYOUT[face];
    return Array.from({ length: 9 }, (_, index) => {
      const x = (column + (index % 3)) * cell;
      const y = (row + Math.floor(index / 3)) * cell;
      const fill = PRINT_COLORS[state[faceIndex * 9 + index]];
      return `<rect x="${x + 1}" y="${y + 1}" width="${cell - 2}" height="${cell - 2}" rx="2" fill="${fill}" stroke="#222" stroke-width="1"/>`;
    });
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${12 * cell} ${9 * cell}" width="${12 * cell}" height="${9 * cell}" role="img" aria-label="${escapeHtml(scramble)}">${rects.join("")}</svg>`;
}

function phaseTitle(name: string, caseId?: string | null): string {
  const slot = /^f2l_(\w+)$/.exec(name);
  if (slot) return `F2L ${slot[1]}`;
  const title = name === "cross" ? "Cross" : name.toUpperCase();
  return caseId ? `${title} (${caseId})` : title;
}

const INSPECTION_HINT: Record<string, string> = {
  "": "Giữ nguyên hướng: trắng trên, xanh lá trước.",
  z2: "Xoay z2: trắng xuống dưới, xanh lá vẫn ở trước.",
  x2: "Xoay x2: trắng xuống dưới, xanh dương ra trước.",
};

const STYLE = `
*{box-sizing:border-box}
body{font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1b1f2a;background:#f4f5f8;margin:0;padding:24px}
main{max-width:860px;margin:0 auto}
h1{font-size:24px;margin:0 0 8px}
h2{font-size:18px;margin:0}
.lead{color:#4a5263;margin:0 0 16px}
.card{background:#fff;border-radius:12px;padding:16px 20px;margin:0 0 16px;break-inside:avoid;page-break-inside:avoid}
.guide li{margin:0 0 4px}
.head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;margin:0 0 8px}
.scramble{font:600 17px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;margin:0 0 10px;word-spacing:4px}
.grid{display:flex;gap:20px;flex-wrap:wrap;align-items:flex-start}
table{border-collapse:collapse;flex:1;min-width:280px}
td{padding:3px 8px;vertical-align:top}
td:first-child{white-space:nowrap;color:#4a5263;font-weight:600}
td:last-child{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;word-spacing:3px}
tr:nth-child(odd){background:#f4f5f8}
.meta{color:#4a5263;font-size:13px}
label{font-size:14px;color:#4a5263}
@media print{body{background:#fff;padding:0}.card{padding:8px 0;margin:0 0 12px}}
`;

export type RecordingKitOptions = { title: string; version: string };

/** Trang HTML tự chứa (in được) để quay video test theo kịch bản. */
export function renderRecordingKit(items: readonly KitItem[], { title, version }: RecordingKitOptions): string {
  const cards = items.map(item => {
    const label = createRecordedLabel(item);
    const rows = item.phases
      .filter(phase => phase.moves.trim())
      .map(phase => `<tr><td>${escapeHtml(phaseTitle(phase.name, phase.caseId))}</td><td>${escapeHtml(phase.moves)}</td></tr>`)
      .join("");
    const hint = INSPECTION_HINT[item.inspection] ?? `Xoay ${escapeHtml(item.inspection)} trước khi giải.`;
    return `<section class="card" id="${escapeHtml(item.id)}">
<div class="head"><h2>${escapeHtml(item.id)}</h2><span class="meta">${label.moves.length} move · tên file: ${escapeHtml(item.id)}</span></div>
<p class="scramble">${escapeHtml(item.scramble)}</p>
<div class="grid">${scrambleNetSvg(item.scramble)}<table>${rows}</table></div>
<p class="meta">${hint}</p>
<label><input type="checkbox"> Đã quay</label>
</section>`;
  });
  return `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><style>${STYLE}</style></head>
<body><main>
<h1>${escapeHtml(title)}</h1>
<p class="lead">Bộ ${escapeHtml(version)} · ${items.length} lượt. Mỗi lượt quay thành một video, làm đúng từng move theo bảng, không cần nhanh.</p>
<section class="card guide"><h2>Cách quay</h2><ol>
<li>Đặt điện thoại cố định trên giá, hơi cao hơn khối, thấy rõ mặt trên, mặt trước và mặt phải.</li>
<li>Nền trơn khác màu sticker, đủ sáng, không ngược sáng. Quay 1080p hoặc 720p, ưu tiên 60fps.</li>
<li>iPhone: Cài đặt › Camera › Định dạng › Tương thích nhất (H.264).</li>
<li>Đảo theo scramble khi cầm trắng trên, xanh lá trước; so với lưới màu bên cạnh.</li>
<li>Xoay về hướng cầm như ghi chú, bấm quay, giữ khối yên 1–2 giây rồi giải đúng theo bảng.</li>
<li>Giải xong giữ khối yên 1–2 giây rồi mới dừng quay. Một video chỉ một lượt, tối đa 60 giây.</li>
<li>Lỡ làm sai một move thì quay lại lượt đó từ đầu. Đặt tên file đúng mã lượt, ví dụ kit-01.mp4.</li>
</ol></section>
${cards.join("\n")}
</main></body></html>
`;
}
