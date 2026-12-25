import { createConnection } from "mysql2/promise";

// Số liệu WCA giả cho ảnh chụp, đúng hình dạng mà lúc nhập bản export tạo ra.
const db = await createConnection(process.env.DATABASE_URL);
const names = ["Cuber mẫu An", "Cuber mẫu Bình", "Cuber mẫu Chi", "Cuber mẫu Dũng", "Cuber mẫu Giang", "Cuber mẫu Huy", "Cuber mẫu Khánh", "Cuber mẫu Lâm"];
const entry = (index, value, country = "VN", extra = {}) => ({ personId: `2019MAUA0${index + 1}`, name: names[index], countryIso2: country, value, ...extra });
const events = [["333", 358, 511], ["222", 88, 146], ["444", 1984, 2410], ["555", 3901, 4388], ["666", 7702, 8120], ["777", 11200, 11830], ["333bf", 1622, 2105], ["333fm", 22, 2567], ["333oh", 712, 941], ["clock", 289, 344], ["minx", 3020, 3401], ["pyram", 112, 204], ["skewb", 121, 233], ["sq1", 501, 702], ["333mbf", 830360000, 0]];
const fastest = (factor, country) => events.map(([eventId, single, average], index) => ({
  eventId,
  single: [entry(index % 8, eventId === "333mbf" ? single : Math.round(single * factor), country(index))],
  average: average ? [entry((index + 3) % 8, Math.round(average * factor), country(index + 1))] : [],
}));
const data = {
  year: 2026,
  exportDate: "2026-12-25T00:00:00Z",
  vn: {
    fastest: fastest(1, () => "VN"),
    competitions: [entry(1, 14)],
    records: [entry(0, 9)],
    medals: [entry(0, 31, "VN", { medals: [18, 9, 4] })],
    improved: [entry(5, 4120)],
    rookie: [entry(7, 874)],
  },
  world: { fastest: fastest(0.82, index => ["US", "PL", "CN", "AU"][index % 4]), records: [entry(2, 7, "US")] },
};
await db.query("INSERT INTO cfop_wca_export (`key`, exportDate, payload, updatedAt) VALUES (?,?,?,?)", ["awards:2026", data.exportDate, JSON.stringify(data), Date.now()]);
await db.end();
