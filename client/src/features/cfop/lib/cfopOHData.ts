import type { CfopCaseRow } from "./cfopCatalogData";

/**
 * Bộ công thức OLL và PLL cho 3×3 một tay (OH).
 *
 * Nguồn: "One-Handed OLL Algorithms" và "One-Handed PLL Algorithms" của Feliks
 * Zemdegs và Andy Klise (CubeSkills, https://www.cubeskills.com/). Mỗi case lấy
 * công thức được đề xuất đầu tiên trong tài liệu, không lấy các bản thay thế.
 *
 * Hai chỗ khác bản gốc, để mọi alg cân bằng khung khối và khớp lược đồ case:
 * - Tài liệu bỏ qua nước xoay đóng ở cuối (ví dụ `z ... ` không có `z'`); ở đây
 *   thêm xoay đó vào cuối để khối trở về đúng khung.
 * - Nước điều chỉnh U trong ngoặc vuông ở cuối PLL ([U'], [U2]...) được giữ lại
 *   như nước thường.
 * Ký hiệu `U2'` của tài liệu được viết thành `U2`, bỏ ngoặc nhóm.
 *
 * Mỗi alg phải ra đúng case cùng số với bộ OLL/PLL chuẩn và giữ nguyên cross +
 * F2L (cfopOH.audit.test.ts, kiểm bằng cubing.js).
 */
export const OH_OLL_CASES: readonly CfopCaseRow[] = [
  { id: "OH-OLL-01", family: "oh-oll", group: "oh-oll", name: "OH OLL 1", algorithm: "y R U' R2 D' r U' r' D R2 U R' y'" },
  { id: "OH-OLL-02", family: "oh-oll", group: "oh-oll", name: "OH OLL 2", algorithm: "y r U r' U2 R U2 R' U2 r U' r' y'" },
  { id: "OH-OLL-03", family: "oh-oll", group: "oh-oll", name: "OH OLL 3", algorithm: "y r' R2 U R' U r U2 r' U r R' y'" },
  { id: "OH-OLL-04", family: "oh-oll", group: "oh-oll", name: "OH OLL 4", algorithm: "y r' R U' r U2 r' U' R U' R2 r y'" },
  { id: "OH-OLL-05", family: "oh-oll", group: "oh-oll", name: "OH OLL 5", algorithm: "r' U2 R U R' U r" },
  { id: "OH-OLL-06", family: "oh-oll", group: "oh-oll", name: "OH OLL 6", algorithm: "r U2 R' U' R U' r'" },
  { id: "OH-OLL-07", family: "oh-oll", group: "oh-oll", name: "OH OLL 7", algorithm: "r U R' U R U2 r'" },
  { id: "OH-OLL-08", family: "oh-oll", group: "oh-oll", name: "OH OLL 8", algorithm: "r' U' R U' R' U2 r" },
  { id: "OH-OLL-09", family: "oh-oll", group: "oh-oll", name: "OH OLL 9", algorithm: "R U R' U' R' F R2 U R' U' F'" },
  { id: "OH-OLL-10", family: "oh-oll", group: "oh-oll", name: "OH OLL 10", algorithm: "y r R2 U2 R U R' U R U r' R y'" },
  { id: "OH-OLL-11", family: "oh-oll", group: "oh-oll", name: "OH OLL 11", algorithm: "r' R2 U R' U R U2 R' U r R'" },
  { id: "OH-OLL-12", family: "oh-oll", group: "oh-oll", name: "OH OLL 12", algorithm: "r R2 U' R U' R' U2 R U' r' R" },
  { id: "OH-OLL-13", family: "oh-oll", group: "oh-oll", name: "OH OLL 13", algorithm: "r U' r' U' r U r' z x U' R U z' y'" },
  { id: "OH-OLL-14", family: "oh-oll", group: "oh-oll", name: "OH OLL 14", algorithm: "y2 r' U r U r' U' r y R U' R' y" },
  { id: "OH-OLL-15", family: "oh-oll", group: "oh-oll", name: "OH OLL 15", algorithm: "r' U' r R' U' R U r' U r" },
  { id: "OH-OLL-16", family: "oh-oll", group: "oh-oll", name: "OH OLL 16", algorithm: "r U r' R U R' U' r U' r'" },
  { id: "OH-OLL-17", family: "oh-oll", group: "oh-oll", name: "OH OLL 17", algorithm: "y F R' F' R U2 R U' y R U' R' F' y2" },
  { id: "OH-OLL-18", family: "oh-oll", group: "oh-oll", name: "OH OLL 18", algorithm: "r U R' U R U2 r' r' U' R U' R' U2 r" },
  { id: "OH-OLL-19", family: "oh-oll", group: "oh-oll", name: "OH OLL 19", algorithm: "r' R U R U R' U' r x R2 U R U' x'" },
  { id: "OH-OLL-20", family: "oh-oll", group: "oh-oll", name: "OH OLL 20", algorithm: "r' R U R U R' U' r2 R2 U R U' r'" },
  { id: "OH-OLL-21", family: "oh-oll", group: "oh-oll", name: "OH OLL 21", algorithm: "R U2 R' U' R U R' U' R U' R'" },
  { id: "OH-OLL-22", family: "oh-oll", group: "oh-oll", name: "OH OLL 22", algorithm: "R U2 R2 U' R2 U' R2 U2 R" },
  { id: "OH-OLL-23", family: "oh-oll", group: "oh-oll", name: "OH OLL 23", algorithm: "R U R' U R U2 R2 U' R U' R' U2 R" },
  { id: "OH-OLL-24", family: "oh-oll", group: "oh-oll", name: "OH OLL 24", algorithm: "y' R U' R' U2 R U R' U2 R U R' U R U' R' y" },
  { id: "OH-OLL-25", family: "oh-oll", group: "oh-oll", name: "OH OLL 25", algorithm: "y2 F R U' R' U' R U2 R' U' F' y2" },
  { id: "OH-OLL-26", family: "oh-oll", group: "oh-oll", name: "OH OLL 26", algorithm: "R U2 R' U' R U' R'" },
  { id: "OH-OLL-27", family: "oh-oll", group: "oh-oll", name: "OH OLL 27", algorithm: "R U R' U R U2 R'" },
  { id: "OH-OLL-28", family: "oh-oll", group: "oh-oll", name: "OH OLL 28", algorithm: "r U R' U' r' R U R U' R'" },
  { id: "OH-OLL-29", family: "oh-oll", group: "oh-oll", name: "OH OLL 29", algorithm: "y R U R' U' R U' R' F' U' F R U R' y'" },
  { id: "OH-OLL-30", family: "oh-oll", group: "oh-oll", name: "OH OLL 30", algorithm: "y' F U R U2 R' U' R U2 R' U' F' y" },
  { id: "OH-OLL-31", family: "oh-oll", group: "oh-oll", name: "OH OLL 31", algorithm: "R' U' F U R U' R' F' R" },
  { id: "OH-OLL-32", family: "oh-oll", group: "oh-oll", name: "OH OLL 32", algorithm: "y x' U' R U R' x U' R' U' R U R' U R y'" },
  { id: "OH-OLL-33", family: "oh-oll", group: "oh-oll", name: "OH OLL 33", algorithm: "R U R' U' R' F R F'" },
  { id: "OH-OLL-34", family: "oh-oll", group: "oh-oll", name: "OH OLL 34", algorithm: "R U R2 U' R' F R U R U' F'" },
  { id: "OH-OLL-35", family: "oh-oll", group: "oh-oll", name: "OH OLL 35", algorithm: "R U2 R2 F R F' R U2 R'" },
  { id: "OH-OLL-36", family: "oh-oll", group: "oh-oll", name: "OH OLL 36", algorithm: "R' U' R U' R' U R U x' R U' R' U x" },
  { id: "OH-OLL-37", family: "oh-oll", group: "oh-oll", name: "OH OLL 37", algorithm: "F R U' R' U' R U R' F'" },
  { id: "OH-OLL-38", family: "oh-oll", group: "oh-oll", name: "OH OLL 38", algorithm: "R U R' U R U' R' U' R' F R F'" },
  { id: "OH-OLL-39", family: "oh-oll", group: "oh-oll", name: "OH OLL 39", algorithm: "y2 R U R' F' U' F U R U2 R' y2" },
  { id: "OH-OLL-40", family: "oh-oll", group: "oh-oll", name: "OH OLL 40", algorithm: "R' F R U R' U' F' U R" },
  { id: "OH-OLL-41", family: "oh-oll", group: "oh-oll", name: "OH OLL 41", algorithm: "R U R' U R U2 R' F R U R' U' F'" },
  { id: "OH-OLL-42", family: "oh-oll", group: "oh-oll", name: "OH OLL 42", algorithm: "R' U' R U' R' U2 R F R U R' U' F'" },
  { id: "OH-OLL-43", family: "oh-oll", group: "oh-oll", name: "OH OLL 43", algorithm: "y R' U' F' U F R y'" },
  { id: "OH-OLL-44", family: "oh-oll", group: "oh-oll", name: "OH OLL 44", algorithm: "f R U R' U' f'" },
  { id: "OH-OLL-45", family: "oh-oll", group: "oh-oll", name: "OH OLL 45", algorithm: "F R U R' U' F'" },
  { id: "OH-OLL-46", family: "oh-oll", group: "oh-oll", name: "OH OLL 46", algorithm: "R' U' R' F R F' U R" },
  { id: "OH-OLL-47", family: "oh-oll", group: "oh-oll", name: "OH OLL 47", algorithm: "y' R' z x U' R' U R U' R' U R F z'" },
  { id: "OH-OLL-48", family: "oh-oll", group: "oh-oll", name: "OH OLL 48", algorithm: "F R U R' U' R U R' U' F'" },
  { id: "OH-OLL-49", family: "oh-oll", group: "oh-oll", name: "OH OLL 49", algorithm: "r U' r2 U r2 U r2 U' r" },
  { id: "OH-OLL-50", family: "oh-oll", group: "oh-oll", name: "OH OLL 50", algorithm: "r' U r2 U' r2 U' r2 U r'" },
  { id: "OH-OLL-51", family: "oh-oll", group: "oh-oll", name: "OH OLL 51", algorithm: "f R U R' U' R U R' U' f'" },
  { id: "OH-OLL-52", family: "oh-oll", group: "oh-oll", name: "OH OLL 52", algorithm: "R U R' U R U' y R U' R' F' y'" },
  { id: "OH-OLL-53", family: "oh-oll", group: "oh-oll", name: "OH OLL 53", algorithm: "r' U' R U' R' U R U' R' U2 r" },
  { id: "OH-OLL-54", family: "oh-oll", group: "oh-oll", name: "OH OLL 54", algorithm: "r U R' U R U' R' U R U2 r'" },
  { id: "OH-OLL-55", family: "oh-oll", group: "oh-oll", name: "OH OLL 55", algorithm: "r U2 R' U' R2 r' U R' U' r U' r'" },
  { id: "OH-OLL-56", family: "oh-oll", group: "oh-oll", name: "OH OLL 56", algorithm: "r' U' r U' R' U R U' R' U R r' U r" },
  { id: "OH-OLL-57", family: "oh-oll", group: "oh-oll", name: "OH OLL 57", algorithm: "R U R' U' r R' U R U' r'" },
];

export const OH_PLL_CASES: readonly CfopCaseRow[] = [
  { id: "OH-PLL-Aa", family: "oh-pll", group: "oh-pll", name: "OH Aa perm", algorithm: "x R' U R' D2 R U' R' D2 R2 x'" },
  { id: "OH-PLL-Ab", family: "oh-pll", group: "oh-pll", name: "OH Ab perm", algorithm: "x R2 D2 R U R' D2 R U' R x'" },
  { id: "OH-PLL-E", family: "oh-pll", group: "oh-pll", name: "OH E perm", algorithm: "y R2 U R' U' y R U R' U' R U R' U' R U R' y' R U' R2 y'" },
  { id: "OH-PLL-F", family: "oh-pll", group: "oh-pll", name: "OH F perm", algorithm: "y' R U R' U' R' U R U2 L' R' U R U' L U' R U' R' y" },
  { id: "OH-PLL-Ga", family: "oh-pll", group: "oh-pll", name: "OH Ga perm", algorithm: "R2 U R' U R' U' R U' R2 D U' R' U R D' U" },
  { id: "OH-PLL-Gb", family: "oh-pll", group: "oh-pll", name: "OH Gb perm", algorithm: "y' R' U' R U D' R2 U R' U R U' R U' R2 D U' y" },
  { id: "OH-PLL-Gc", family: "oh-pll", group: "oh-pll", name: "OH Gc perm", algorithm: "R2 U' R U' R U R' U R2 D' U R U' R' D U'" },
  { id: "OH-PLL-Gd", family: "oh-pll", group: "oh-pll", name: "OH Gd perm", algorithm: "D' R U R' U' D R2 U' R U' R' U R' U R2 U" },
  { id: "OH-PLL-H", family: "oh-pll", group: "oh-pll", name: "OH H perm", algorithm: "R2 U2 R U2 R2 U2 R2 U2 R U2 R2" },
  { id: "OH-PLL-Ja", family: "oh-pll", group: "oh-pll", name: "OH Ja perm", algorithm: "R' U L' U2 R U' R' U2 R L U'" },
  { id: "OH-PLL-Jb", family: "oh-pll", group: "oh-pll", name: "OH Jb perm", algorithm: "R U2 R' U' R U2 L' U R' U' L" },
  { id: "OH-PLL-Na", family: "oh-pll", group: "oh-pll", name: "OH Na perm", algorithm: "L U' R U2 L' U R' L U' R U2 L' U R' U'" },
  { id: "OH-PLL-Nb", family: "oh-pll", group: "oh-pll", name: "OH Nb perm", algorithm: "R' U L' U2 R U' L R' U L' U2 R U' L U" },
  { id: "OH-PLL-Ra", family: "oh-pll", group: "oh-pll", name: "OH Ra perm", algorithm: "R U' R' U' R U R D R' U' R D' R' U2 R' U'" },
  { id: "OH-PLL-Rb", family: "oh-pll", group: "oh-pll", name: "OH Rb perm", algorithm: "R' U2 R' D' R U' R' D R U R U' R' U' R U'" },
  { id: "OH-PLL-T", family: "oh-pll", group: "oh-pll", name: "OH T perm", algorithm: "R U R' U' R' F R2 U' R' U' R U R' F'" },
  { id: "OH-PLL-Ua", family: "oh-pll", group: "oh-pll", name: "OH Ua perm", algorithm: "R U' R U R U R U' R' U' R2" },
  { id: "OH-PLL-Ub", family: "oh-pll", group: "oh-pll", name: "OH Ub perm", algorithm: "z U' R U' R' U' R' U' R U R U2 z'" },
  { id: "OH-PLL-V", family: "oh-pll", group: "oh-pll", name: "OH V perm", algorithm: "R' U R U' x' U R U2 R' U' R U' R' U2 R U R' U' x" },
  { id: "OH-PLL-Y", family: "oh-pll", group: "oh-pll", name: "OH Y perm", algorithm: "F R U' R' U' R U R' F' R U R' U' R' F R F'" },
  { id: "OH-PLL-Z", family: "oh-pll", group: "oh-pll", name: "OH Z perm", algorithm: "y R' U' R U' R U R U' R' U R U R2 U' R' U2 y'" },
];
