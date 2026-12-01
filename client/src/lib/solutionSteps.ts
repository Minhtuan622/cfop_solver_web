export type SolutionStep = {
  /** Tên giai đoạn (`inspection`, `cross`, `1st pair`...); null nếu dòng không có chú thích. */
  label: string | null;
  /** Các nước đi của giai đoạn, không kèm chú thích. */
  moves: string;
};

/**
 * Tách lời giải dạng `nước đi // chú thích` (mỗi dòng một giai đoạn, như reco.nz) thành từng giai đoạn.
 * Trả về mảng rỗng nếu không dòng nào có chú thích: khi đó không có gì để tách, hiển thị nguyên văn.
 */
export function parseSolutionSteps(text: string): SolutionStep[] {
  const steps = text
    .split("\n")
    .map(line => {
      const cut = line.indexOf("//");
      const moves = (cut < 0 ? line : line.slice(0, cut)).replace(/\s+/g, " ").trim();
      const label = cut < 0 ? "" : line.slice(cut + 2).replace(/\s+/g, " ").trim();
      return { label: label || null, moves };
    })
    .filter(step => step.moves || step.label);
  return steps.some(step => step.label) ? steps : [];
}
