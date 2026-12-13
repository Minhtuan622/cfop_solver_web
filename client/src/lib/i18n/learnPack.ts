import { registerWords, type Dictionary } from "./index";
import { learnFiveWords } from "./learn5x5";
import { learnSixWords } from "./learn6x6";
import { learnSevenWords } from "./learn7x7";
import { learnEventWords } from "./learnEvents";
import { learnTrackWords } from "./learnTracks";

/**
 * Chữ của các bài học ngoài lộ trình 3×3 (2×2, 4×4 đến 7×7, OH, BLD, FMC, Pyraminx, ...).
 * Chỉ trang Học dùng, nên gói này đi cùng chunk của trang đó thay vì nằm trong lần tải đầu.
 * Import file này (chỉ để chạy) ở nơi cần đọc các khoá trên.
 */
export const learnPackWords: Dictionary = {
  ...learnTrackWords,
  ...learnEventWords,
  ...learnFiveWords,
  ...learnSixWords,
  ...learnSevenWords,
};

registerWords(learnPackWords);
