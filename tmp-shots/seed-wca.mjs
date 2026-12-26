import { createConnection } from "mysql2/promise";

// Số liệu chép từ mục WCA trên web thật ngày 26/12, chỉ để chụp ảnh ô nhanh nhất.
const p = (personId, name, value, extra = {}) => ({ personId, name, countryIso2: "VN", value, ...extra });
const HUNG = v => p("2019HUNG16", "Đỗ Quang Hưng", v);
const row = (eventId, single, average) => ({ eventId, single: single ? [single] : [], average: average ? [average] : [] });
const payload = {
  year: 2026,
  exportDate: "2026-12-26T00:00:00Z",
  vn: {
    fastest: [
      row("333", HUNG(358), HUNG(559)),
      row("222", p("2017MINH15", "Nguyễn Khang Minh", 83), p("2022NGUY24", "Khôi Minh Nguyễn", 144)),
      row("444", HUNG(1746), HUNG(2002)),
      row("555", HUNG(3195), HUNG(3476)),
      row("666", HUNG(6077), HUNG(6875)),
      row("777", HUNG(9375), HUNG(10129)),
      row("333bf", p("2026ANHN06", "Nguyễn Tuấn Anh", 1899), HUNG(2895)),
      row("333fm", p("2014QUAN03", "Trần Đăng Quang", 22), p("2014QUAN03", "Trần Đăng Quang", 2333)),
      row("333oh", p("2022VINH03", "Nguyễn Hoàng Phúc Vinh", 752), p("2022PHUN01", "Nguyễn Hoàng Thiên Phú", 965)),
    ],
    competitions: [HUNG(11)],
    records: [HUNG(12)],
    medals: [{ ...HUNG(20), medals: [20, 13, 4] }],
    improved: [p("2025MINH05", "Nguyễn Hà Duệ Minh", 5290)],
    rookie: [p("2026LINH06", "Phạm Phạm Tùng Linh", 772)],
  },
  world: { fastest: [], records: [] },
};
const db = await createConnection(process.env.DATABASE_URL);
await db.query("REPLACE INTO cfop_wca_export (`key`, exportDate, payload, updatedAt) VALUES (?,?,?,?)", ["awards:2026", payload.exportDate, JSON.stringify(payload), Date.now()]);
await db.end();
