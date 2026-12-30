import { describe, expect, it } from "vitest";
import { buildReplayPath, parseReplayLink } from "./replayLink";

const entry = { eventId: "222", input: "R U F'", solution: "F U' R'", elapsedMs: 4321, penalty: "+2" as const };

describe("link chia sẻ replay", () => {
  it("đi vòng event, scramble, solution, thời gian và phạt", () => {
    const path = buildReplayPath(entry);
    expect(path.startsWith("/replay?")).toBe(true);
    expect(parseReplayLink(path.slice(path.indexOf("?")))).toEqual({
      eventId: "222",
      scramble: "R U F'",
      solution: "F U' R'",
      elapsedMs: 4321,
      penalty: "+2",
      frame: null,
      steps: null,
    });
  });

  it("giữ xuống dòng và chú thích từng bước để hiển thị, bỏ ký tự lạ", () => {
    const path = buildReplayPath({ ...entry, steps: "x' z' // inspection\nU' r' R2 // cross <b>\n" });
    const link = parseReplayLink(path.slice(path.indexOf("?")))!;
    expect(link.steps).toBe("x' z' // inspection\nU' r' R2 // cross b");
    // Chú thích không đổi lời giải dùng để chạy.
    expect(link.solution).toBe("F U' R'");
    expect(parseReplayLink("?event=333&scramble=R&solution=R&steps=" + encodeURIComponent("R <img>"))!.steps).toBeNull();
  });

  it("mang theo khung WCA khi được yêu cầu", () => {
    const path = buildReplayPath({ ...entry, frame: "wca" });
    expect(parseReplayLink(path.slice(path.indexOf("?")))).toMatchObject({ frame: "wca" });
  });

  it("carries explicit video provenance only for 3×3 WCA-frame shares", () => {
    const input = { ...entry, eventId: "333", frame: "wca" as const, source: "video" };
    const path = buildReplayPath(input);
    expect(parseReplayLink(path.split("?")[1])).toMatchObject({ source: "video", frame: "wca" });
    for (const control of [
      { ...input, source: "smartcube" },
      { ...input, source: undefined },
      { ...input, eventId: "222" },
      { ...input, frame: undefined },
    ]) expect(parseReplayLink(buildReplayPath(control).split("?")[1])).not.toHaveProperty("source");
    expect(parseReplayLink("?event=222&scramble=R&solution=R&frame=wca&source=video")).not.toHaveProperty("source");
    expect(parseReplayLink("?event=333&scramble=R&solution=R&source=video")).not.toHaveProperty("source");
  });

  it("đi vòng Square-1 và Clock", () => {
    for (const [eventId, input, solution] of [
      ["sq1", "(1,0)/ (3,0)/", "/ (-3,0)/ (-1,0)"],
      ["clock", "UR2+ DR3- ALL1+ y2", "y2 ALL1- DR3+ UR2-"],
    ] as const) {
      const path = buildReplayPath({ ...entry, eventId, input, solution, penalty: "none" });
      expect(parseReplayLink(path.slice(path.indexOf("?")))).toMatchObject({ eventId, scramble: input, solution, penalty: "none" });
    }
  });

  it("từ chối link thiếu solution, event lạ, ký tự lạ hoặc quá dài; bỏ qua thời gian không hợp lệ", () => {
    expect(parseReplayLink("?event=333&scramble=R")).toBeNull();
    expect(parseReplayLink("?event=zzz&scramble=R&solution=R")).toBeNull();
    expect(parseReplayLink("?event=333&scramble=" + encodeURIComponent("R <img>") + "&solution=R")).toBeNull();
    expect(parseReplayLink("?event=333&scramble=R&solution=" + "R ".repeat(1500))).toBeNull();
    expect(parseReplayLink("?event=333&scramble=R&solution=R&ms=abc&pen=xx")).toMatchObject({ elapsedMs: null, penalty: "none" });
    expect(parseReplayLink("")).toBeNull();
  });
});
