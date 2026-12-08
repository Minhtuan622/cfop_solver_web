import type { LiveCompetition, LiveResultRow } from "./types";

const row = (
  position: number,
  name: string,
  attempts: (string | null)[],
  average: string | null,
  extra: Partial<LiveResultRow> = {}
): LiveResultRow => ({
  position,
  name,
  attempts,
  average,
  advancing: false,
  record: null,
  personalBest: false,
  fresh: false,
  ...extra,
});

const threeRound2: LiveResultRow[] = [
  row(1, "Nguyễn Văn An", ["6.82", "7.41", "6.82", "7.20", "8.05"], "7.14", { advancing: true, record: "NR" }),
  row(2, "Trần Minh Khang", ["7.05", "7.33", "7.90", "7.22", "7.51"], "7.35", { advancing: true, personalBest: true, fresh: true }),
  row(3, "Lê Hoàng", ["7.60", "8.01", "7.44", "DNF", "7.92"], "7.79", { advancing: true }),
  row(4, "Phạm Quốc Bảo", ["8.12", "8.40", "7.98", "8.31", "8.77"], "8.28"),
  row(5, "Võ Đức Anh", ["8.30", "8.55", "8.10", "8.62", "9.01"], "8.42"),
  row(6, "Đặng Thu Hà", ["8.77", "9.02", "8.45", "8.90", "9.30"], "8.90"),
  row(7, "Bùi Gia Huy", ["9.01", "9.22", "8.80", "9.45", "9.10"], "9.11"),
  row(8, "Ngô Thanh Tâm", ["9.30", "9.12", "9.80", "9.41", null], null),
];

const COMPS: [string, string, string, string, string, string, number][] = [
  ["hanoi-open-2026", "Hanoi Open 2026", "Hà Nội", "Việt Nam", "Ngày 2/2", "3×3 · Vòng 2", 312],
  ["saigon-speed-2026", "Saigon Speed 2026", "TP.HCM", "Việt Nam", "Ngày 1/1", "Pyraminx · Chung kết", 148],
  ["poland-winter-2026", "Poland Winter 2026", "Warszawa", "Ba Lan", "Ngày 1/2", "2×2 · Vòng 1", 201],
  ["turn-it-caracas-2026", "Turn It Caracas 2026", "Caracas", "Venezuela", "Ngày 2/2", "FMC · Chung kết", 96],
  ["kyoto-cubing-2026", "Kyoto Cubing 2026", "Kyoto", "Nhật Bản", "Ngày 1/2", "4×4 · Vòng 1", 180],
  ["austin-winter-open", "Austin Winter Open", "Texas", "Hoa Kỳ", "Ngày 3/3", "3×3 · Chung kết", 420],
];

export const DEMO_COMPETITIONS: LiveCompetition[] = COMPS.map(
  ([id, name, city, country, dayLabel, currentRound, competitors]) => ({
    id,
    name,
    city,
    country,
    dayLabel,
    currentRound,
    competitors,
    rounds: [
      { id: "333-r1", eventLabel: "3×3", roundLabel: "Vòng 1", status: "done", startsAt: "08:00", rows: threeRound2 },
      { id: "333-r2", eventLabel: "3×3", roundLabel: "Vòng 2", status: "live", startsAt: "09:30", rows: threeRound2 },
      { id: "222-r1", eventLabel: "2×2", roundLabel: "Vòng 1", status: "upcoming", startsAt: "11:00", rows: [] },
      { id: "pyra-f", eventLabel: "Pyraminx", roundLabel: "Chung kết", status: "upcoming", startsAt: "14:20", rows: [] },
    ],
  })
);
