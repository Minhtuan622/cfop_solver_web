/**
 * Macro 3-cycle tâm 4×4: chuỗi 8 nước dạng commutator [X, Y] chỉ dùng R, U, F và các lớp 2R, 2U, 2F, Rw, Uw, Fw,
 * đổi chỗ đúng ba tâm. Tìm bằng cách duyệt commutator của các chuỗi ngắn trên mô hình `nxnCube`; test
 * `fourByFourReduction.test.ts` kiểm lại từng macro.
 */
export const CENTER_MACRO_SOURCE: readonly string[] = (
  [
    "2R U 2R' 2U 2R U' 2R' 2U'|2R F' 2R' 2F' 2R F 2R' 2F|2R' F' 2R 2U2 2R' F 2R 2U2|2U F 2U' 2R 2U F' 2U' 2R'",
    "2U' R2 2U 2R2 2U' R2 2U 2R2|2F R' 2F' 2U' 2F R 2F' 2U|2F' R 2F 2R2 2F' R' 2F 2R2|2R 2U 2R' U' 2R 2U' 2R' U",
    "2R 2F2 2R' U2 2R 2F2 2R' U2|2R' 2U2 2R U' 2R' 2U2 2R U|Rw' 2U2 Rw 2F2 Rw' 2U2 Rw 2F2",
    "2U 2F 2U' F2 2U 2F' 2U' F2|Uw 2F' Uw' F Uw 2F Uw' F'|Uw' 2R' Uw F' Uw' 2R Uw F|2F 2R2 2F' R' 2F 2R2 2F' R",
    "Fw 2U Fw' 2R2 Fw 2U' Fw' 2R2|2F' 2U2 2F R2 2F' 2U2 2F R2|2R U 2R' R2 2F' 2R U' 2R' 2F R2",
    "2R F' 2R' U 2F2 2R F 2R' 2F2 U'|2R' U2 2R R 2F' 2R' U2 2R 2F R'|2U R 2U' F 2R2 2U R' 2U' 2R2 F'",
    "2U F' 2U' U2 2F 2U F 2U' 2F' U2|2U' F' 2U U 2F' 2U' F 2U 2F U'|2F U 2F' F 2U 2F U' 2F' 2U' F'",
  ].join("|")
).split("|");
