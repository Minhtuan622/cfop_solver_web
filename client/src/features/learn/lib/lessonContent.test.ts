import { describe, expect, it } from "vitest";
import { puzzles } from "cubing/puzzles";
import { Alg } from "cubing/alg";
import { learnWords } from "@/lib/i18n/learn";
import { learnFiveWords } from "@/lib/i18n/learn5x5";
import { learnSixWords } from "@/lib/i18n/learn6x6";
import { learnSevenWords } from "@/lib/i18n/learn7x7";
import { learnEventWords } from "@/lib/i18n/learnEvents";
import { learnTrackWords } from "@/lib/i18n/learnTracks";
import * as cube3 from "./curriculum";
import * as events from "./curriculumEvents";

const PUZZLE_ID: Record<string, string> = { "333": "3x3x3", "222": "2x2x2", "444": "4x4x4", "555": "5x5x5", "666": "6x6x6", "777": "7x7x7", pyram: "pyraminx", skewb: "skewb", minx: "megaminx", fto: "fto" };

type DemoLesson = { id: string; demo?: string; algs: { name: string; alg: string }[] };

function demoLessons() {
  const found = new Map<string, DemoLesson>();
  const walk = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    const lesson = value as DemoLesson;
    if (lesson.id && lesson.algs) found.set(lesson.id, lesson);
    Object.values(value).forEach(walk);
  };
  walk(cube3);
  walk(events);
  return [...found.values()];
}

const words = Object.entries({ ...learnWords, ...learnFiveWords, ...learnSixWords, ...learnSevenWords, ...learnEventWords, ...learnTrackWords });
const MOVES = /(?<![\p{L}])(?:[234]?[RUFLDBMESxyz]w?|[rufldb])2?['′’]?(?![\p{L}])/gu;
const movesIn = (text: string) => (text.match(MOVES) ?? []).map(move => move.replace(/[′’]/g, "'")).sort();

describe("nội dung bài học", () => {
  it("mọi công thức minh hoạ chạy được trên đúng loại khối của bài", async () => {
    const lessons = demoLessons();
    expect(lessons.length).toBeGreaterThan(40);
    const broken: string[] = [];
    for (const lesson of lessons) {
      const kpuzzle = await puzzles[PUZZLE_ID[lesson.demo ?? "333"]!]!.kpuzzle();
      for (const { alg } of lesson.algs) {
        try {
          kpuzzle.defaultPattern().applyAlg(new Alg(alg));
        } catch {
          broken.push(`${lesson.id}: ${alg}`);
        }
      }
    }
    expect(broken).toEqual([]);
  });

  it("câu tiếng Việt và tiếng Anh nhắc cùng những ký hiệu nước đi", () => {
    const different = words.filter(([, [vi, en]]) => movesIn(vi).join(" ") !== movesIn(en).join(" "));
    expect(different.map(([key]) => key)).toEqual([]);
  });

  it("không gọi BLD là mù, và không tả việc giải BLD là bịt mắt", () => {
    const bad = words.filter(([, [vi, en]]) => /(?<!\p{L})mù(?!\p{L})|khi bịt mắt|rồi bịt mắt/iu.test(vi) || /blindfolded/i.test(en));
    expect(bad.map(([key]) => key)).toEqual([]);
  });
});
