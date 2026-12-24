import { describe, expect, it } from "vitest";
import { MAX_CHALLENGERS, buildChallengePath, parseChallengeLink, rankResults } from "./challengeLink";

const search = (path: string) => path.slice(path.indexOf("?"));

describe("link thách đấu", () => {
  const challenge = {
    eventId: "333" as const,
    scramble: "R U R' U' F2 D",
    results: [
      { name: "An Bình", ms: 15230, penalty: "none" as const },
      { name: "Chi", ms: 14000, penalty: "+2" as const },
      { name: "Dũng", ms: 9000, penalty: "DNF" as const },
    ],
  };

  it("đọc lại đúng những gì đã ghi", () => {
    expect(parseChallengeLink(search(buildChallengePath(challenge)))).toEqual(challenge);
  });

  it("xếp hạng tính cả +2, DNF đứng cuối", () => {
    expect(rankResults(challenge.results).map(item => item.name)).toEqual(["An Bình", "Chi", "Dũng"]);
  });

  it("bỏ dữ liệu hỏng và giới hạn số người", () => {
    expect(parseChallengeLink("?event=abc&scramble=R")).toBeNull();
    expect(parseChallengeLink("?event=333&scramble=<b>")).toBeNull();
    expect(parseChallengeLink("?event=333&scramble=R&r=~100~&r=A~x~")?.results).toEqual([]);
    const many = Array.from({ length: 14 }, (_, i) => ({ name: `n${i}`, ms: 1000 + i, penalty: "none" as const }));
    expect(parseChallengeLink(search(buildChallengePath({ ...challenge, results: many })))?.results).toHaveLength(MAX_CHALLENGERS);
  });
});
