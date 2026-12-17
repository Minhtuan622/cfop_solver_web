/**
 * 34 tỉnh, thành của Việt Nam (sau sắp xếp năm 2025) và một lựa chọn cho người ở nước ngoài.
 * Hồ sơ lưu `id`; tên hiện ra lấy từ đây nên đổi tên không cần đổi dữ liệu.
 */
export const PROVINCES = [
  { id: "ha-noi", name: "Hà Nội" },
  { id: "ho-chi-minh", name: "TP. Hồ Chí Minh" },
  { id: "hai-phong", name: "Hải Phòng" },
  { id: "da-nang", name: "Đà Nẵng" },
  { id: "can-tho", name: "Cần Thơ" },
  { id: "hue", name: "Huế" },
  { id: "an-giang", name: "An Giang" },
  { id: "bac-ninh", name: "Bắc Ninh" },
  { id: "ca-mau", name: "Cà Mau" },
  { id: "cao-bang", name: "Cao Bằng" },
  { id: "dak-lak", name: "Đắk Lắk" },
  { id: "dien-bien", name: "Điện Biên" },
  { id: "dong-nai", name: "Đồng Nai" },
  { id: "dong-thap", name: "Đồng Tháp" },
  { id: "gia-lai", name: "Gia Lai" },
  { id: "ha-tinh", name: "Hà Tĩnh" },
  { id: "hung-yen", name: "Hưng Yên" },
  { id: "khanh-hoa", name: "Khánh Hòa" },
  { id: "lai-chau", name: "Lai Châu" },
  { id: "lam-dong", name: "Lâm Đồng" },
  { id: "lang-son", name: "Lạng Sơn" },
  { id: "lao-cai", name: "Lào Cai" },
  { id: "nghe-an", name: "Nghệ An" },
  { id: "ninh-binh", name: "Ninh Bình" },
  { id: "phu-tho", name: "Phú Thọ" },
  { id: "quang-ngai", name: "Quảng Ngãi" },
  { id: "quang-ninh", name: "Quảng Ninh" },
  { id: "quang-tri", name: "Quảng Trị" },
  { id: "son-la", name: "Sơn La" },
  { id: "tay-ninh", name: "Tây Ninh" },
  { id: "thai-nguyen", name: "Thái Nguyên" },
  { id: "thanh-hoa", name: "Thanh Hóa" },
  { id: "tuyen-quang", name: "Tuyên Quang" },
  { id: "vinh-long", name: "Vĩnh Long" },
] as const;

/** Người ở ngoài Việt Nam: vẫn chọn được, gợi ý "cùng tỉnh" không áp dụng. */
export const PROVINCE_ABROAD = "abroad";

export type ProvinceId = (typeof PROVINCES)[number]["id"] | typeof PROVINCE_ABROAD;

export const PROVINCE_IDS: readonly string[] = [...PROVINCES.map(province => province.id), PROVINCE_ABROAD];

export function provinceName(id: string): string | null {
  return PROVINCES.find(province => province.id === id)?.name ?? null;
}
