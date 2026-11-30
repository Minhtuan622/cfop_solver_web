import { describe, expect, it } from "vitest";
import { buildCompetitionLeaderboard, compareCompetitionResults, competitionAo5, competitionAo12, competitionBestOf3, competitionBestSingle, compareStandingsByScore, competitionFormatScore, competitionRoundLimit, createCompetitionCode, createCompetitionScramble, createCompetitionScrambleBundle, createSharedScramble, effectiveCompetitionTime } from "./services/competition";

describe("competition helpers", () => {
  it("tạo mã phòng dễ đọc và scramble 3×3 không lặp mặt liền nhau", () => {
    expect(createCompetitionCode()).toMatch(/^[A-Z2-9]{6}$/);
    const faces = createSharedScramble().split(" ").map((move) => move[0]);
    expect(faces).toHaveLength(20);
    expect(faces.every((face, index) => index === 0 || face !== faces[index - 1])).toBe(true);
  });

  it("tạo scramble Cubing.js cho event Blindfolded 4×4, 5×5 và FTO", async () => {
    const [fourBlind, fiveBlind, fto] = await Promise.all([createCompetitionScramble("444bf"), createCompetitionScramble("555bf"), createCompetitionScramble("fto")]);
    expect(fourBlind.trim()).not.toBe("");
    expect(fiveBlind.trim()).not.toBe("");
    expect(fto.trim()).not.toBe("");
    expect(fourBlind).toMatch(/[URFDLB]/);
    expect(fiveBlind).toMatch(/[URFDLB]/);
    expect(fto).toMatch(/[URFDLB]/);
  }, 60_000);

  it("tạo bundle MBLD và xếp theo score, thời gian, rồi unsolved", async () => {
    const bundle = await createCompetitionScrambleBundle("333mbf", 3);
    expect(bundle).toHaveLength(3);
    expect(bundle.every((scramble) => /[URFDLB]/.test(scramble))).toBe(true);
    expect(competitionRoundLimit("ao12", "333mbf")).toBe(1);
    const stronger = { elapsedMs: 150_000, penalty: "none" as const, multiBlindAttempted: 5, multiBlindSolved: 4, multiBlindScore: 3 };
    const weaker = { elapsedMs: 90_000, penalty: "none" as const, multiBlindAttempted: 5, multiBlindSolved: 3, multiBlindScore: 1 };
    expect(compareCompetitionResults("333mbf", stronger, weaker)).toBeLessThan(0);
    expect(competitionFormatScore("ao5", [stronger], "333mbf")).toBe(3);
  }, 60_000);

  it("chấm thời gian +2 và Ao5 theo quy tắc loại nhanh/chậm", () => {
    expect(effectiveCompetitionTime({ elapsedMs: 10_000, penalty: "+2" })).toBe(12_000);
    expect(competitionAo5([10, 11, 12, 13, 14].map((elapsedMs) => ({ elapsedMs: elapsedMs * 1_000, penalty: "none" as const })))).toBe(12_000);
    expect(competitionAo5([{ elapsedMs: 10_000, penalty: "DNF" }, ...[11, 12, 13, 14].map((elapsedMs) => ({ elapsedMs: elapsedMs * 1_000, penalty: "none" as const }))])).toBe(13_000);
    expect(competitionAo5([{ elapsedMs: 10_000, penalty: "DNF" }, { elapsedMs: 11_000, penalty: "DNF" }, ...[12, 13, 14].map((elapsedMs) => ({ elapsedMs: elapsedMs * 1_000, penalty: "none" as const }))])).toBeNull();
  });

  it("tính Best of 3 và Ao12 với cùng quy tắc penalty", () => {
    const three = [{ elapsedMs: 12_000, penalty: "none" as const }, { elapsedMs: 9_000, penalty: "+2" as const }, { elapsedMs: 11_000, penalty: "none" as const }];
    expect(competitionBestOf3(three)).toBe(11_000);
    expect(competitionFormatScore("best_of_3", three)).toBe(11_000);
    const twelve = Array.from({ length: 12 }, (_, index) => ({ elapsedMs: (10 + index) * 1_000, penalty: "none" as const }));
    expect(competitionAo12(twelve)).toBe(15_500);
    expect(competitionFormatScore("ao12", twelve)).toBe(15_500);
  });

  it("tổng hợp bảng xếp hạng từ các phòng đã chốt", () => {
    const results = [
      ...[10, 11, 12].map((seconds, index) => ({ roomId: 1, roomFormat: "best_of_3" as const, accountId: 1, displayName: "An", avatarUrl: null, roundSequence: index + 1, elapsedMs: seconds * 1_000, penalty: "none" as const })),
      ...[13, 14, 15].map((seconds, index) => ({ roomId: 1, roomFormat: "best_of_3" as const, accountId: 2, displayName: "Bình", avatarUrl: null, roundSequence: index + 1, elapsedMs: seconds * 1_000, penalty: "none" as const })),
      ...[9, 10, 11].map((seconds, index) => ({ roomId: 2, roomFormat: "best_of_3" as const, accountId: 1, displayName: "An", avatarUrl: null, roundSequence: index + 1, elapsedMs: seconds * 1_000, penalty: "none" as const })),
      ...[12, 13, 14].map((seconds, index) => ({ roomId: 2, roomFormat: "best_of_3" as const, accountId: 3, displayName: "Chi", avatarUrl: null, roundSequence: index + 1, elapsedMs: seconds * 1_000, penalty: "none" as const })),
    ];
    expect(buildCompetitionLeaderboard(results)).toMatchObject([
      { rank: 1, accountId: 1, points: 20, wins: 2, rooms: 2 },
      { rank: 2, accountId: 2, points: 6, wins: 0, rooms: 1 },
      { rank: 3, accountId: 3, points: 6, wins: 0, rooms: 1 },
    ]);
  });

  it("Multiplayer không giới hạn lượt, điểm là Ao5 gần nhất và xếp theo Ao5 rồi single tốt nhất", () => {
    expect(competitionRoundLimit("free", "333")).toBeNull();
    expect(competitionRoundLimit("free", "333mbf")).toBeNull();
    const ms = (...seconds: number[]) => seconds.map((value) => ({ elapsedMs: value * 1_000, penalty: "none" as const }));
    expect(competitionFormatScore("free", ms(30, 10, 11, 12, 13, 14))).toBe(12_000);
    expect(competitionFormatScore("free", ms(10, 11, 12))).toBeUndefined();
    expect(competitionBestSingle([...ms(12, 9), { elapsedMs: 1_000, penalty: "DNF" as const }])).toBe(9_000);
    const ranked = [
      { name: "chưa đủ 5 lượt", score: undefined, best: 8_000 },
      { name: "Ao5 chậm", score: 13_000, best: 11_000 },
      { name: "Ao5 DNF", score: null, best: 9_000 },
      { name: "Ao5 nhanh", score: 12_000, best: 10_500 },
      { name: "hòa Ao5, single tốt hơn", score: 12_000, best: 9_500 },
    ].sort(compareStandingsByScore).map((player) => player.name);
    expect(ranked).toEqual(["hòa Ao5, single tốt hơn", "Ao5 nhanh", "Ao5 chậm", "Ao5 DNF", "chưa đủ 5 lượt"]);
  });

  it("phòng Multiplayer không cộng điểm vào bảng xếp hạng", () => {
    const results = [
      ...[10, 11, 12].map((seconds, index) => ({ roomId: 1, roomFormat: "free" as const, accountId: 1, displayName: "An", avatarUrl: null, roundSequence: index + 1, elapsedMs: seconds * 1_000, penalty: "none" as const })),
      ...[13, 14, 15].map((seconds, index) => ({ roomId: 1, roomFormat: "free" as const, accountId: 2, displayName: "Bình", avatarUrl: null, roundSequence: index + 1, elapsedMs: seconds * 1_000, penalty: "none" as const })),
    ];
    expect(buildCompetitionLeaderboard(results)).toEqual([]);
  });

  it("bảng xếp hạng chung tính điểm theo Ao5 của phòng, không theo lượt giải cuối", () => {
    const rows = (roomId: number, accountId: number, displayName: string, seconds: number[], roomFormat: "ao5" | "best_of_3" = "ao5") =>
      seconds.map((value, index) => ({ roomId, roomFormat, accountId, displayName, avatarUrl: null, roundSequence: index + 1, elapsedMs: value * 1_000, penalty: "none" as const }));
    // An: Ao5 12.00, lượt cuối 9.00. Bình: Ao5 11.00, lượt cuối 13.00. Chi: mới 3 lượt, lượt cuối rất nhanh.
    const board = buildCompetitionLeaderboard([
      ...rows(1, 1, "An", [12, 12, 12, 12, 9]),
      ...rows(1, 2, "Bình", [11, 11, 11, 11, 13]),
      ...rows(1, 3, "Chi", [20, 20, 5]),
    ]);
    expect(board).toMatchObject([
      { rank: 1, accountId: 2, points: 10, wins: 1 },
      { rank: 2, accountId: 1, points: 6, wins: 0 },
      { rank: 3, accountId: 3, points: 4, wins: 0 },
    ]);
  });

  it("Ao5 là DNF xếp sau người có Ao5; Best of 3 lấy single tốt nhất làm điểm", () => {
    const dnf = (accountId: number, displayName: string) => [1, 2, 3, 4, 5].map((round) => ({ roomId: 1, roomFormat: "ao5" as const, accountId, displayName, avatarUrl: null, roundSequence: round, elapsedMs: 10_000, penalty: round <= 2 ? ("DNF" as const) : ("none" as const) }));
    const ok = [1, 2, 3, 4, 5].map((round) => ({ roomId: 1, roomFormat: "ao5" as const, accountId: 2, displayName: "Bình", avatarUrl: null, roundSequence: round, elapsedMs: 30_000, penalty: "none" as const }));
    expect(buildCompetitionLeaderboard([...dnf(1, "An"), ...ok])).toMatchObject([{ accountId: 2, points: 10 }, { accountId: 1, points: 6 }]);
    const bo3 = (accountId: number, displayName: string, seconds: number[]) => seconds.map((value, index) => ({ roomId: 2, roomFormat: "best_of_3" as const, accountId, displayName, avatarUrl: null, roundSequence: index + 1, elapsedMs: value * 1_000, penalty: "none" as const }));
    // An có single tốt nhất 9.00 dù lượt cuối chậm; Bình lượt cuối nhanh hơn nhưng best 10.00.
    expect(buildCompetitionLeaderboard([...bo3(1, "An", [9, 15, 15]), ...bo3(2, "Bình", [14, 14, 10])])).toMatchObject([{ accountId: 1, points: 10 }, { accountId: 2, points: 6 }]);
  });
});
