import { formatSolveResult, type SolveHistoryEntry } from "@/lib/solveHistory";

/** Danh sách lượt để dán cho bạn bè: cũ trước mới sau, mỗi lượt một dòng gồm số thứ tự, kết quả và scramble. */
export function solveListText(entries: readonly SolveHistoryEntry[], heading = "") {
  const lines = [...entries]
    .sort((left, right) => left.createdAt - right.createdAt)
    .map((entry, index) =>
      [`${index + 1}.`, formatSolveResult(entry).replace(/^00:/, ""), entry.inputKind === "scramble" ? entry.input : ""].filter(Boolean).join(" "),
    );
  return [heading, ...lines].filter(Boolean).join("\n");
}
