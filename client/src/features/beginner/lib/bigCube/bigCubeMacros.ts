/**
 * Macro 3-cycle thuần cho khối 5×5, 6×6 và 7×7, sinh bằng cách duyệt commutator [A, B] và [A B A', C] trên mô hình
 * `bigCubeModel` (mỗi macro chỉ đổi đúng ba mảnh cùng một orbit). `bigCubeOps.test.ts` kiểm lại từng macro.
 */
export const BIG_CUBE_MACROS: Record<number, Record<string, readonly string[]>> = {
  "5": {
    "wing2": [
      "R U R' 2U R U' R' 2U'",
      "R U R' 2U' R U' R' 2U",
      "R U R' 2U2 R U' R' 2U2",
      "R U R' 2D R U' R' 2D'",
      "R U R' 2D' R U' R' 2D",
      "R U R' 2D2 R U' R' 2D2",
      "R U' R' 2U R U R' 2U'",
      "R U' R' 2U' R U R' 2U",
      "R U' R' 2U2 R U R' 2U2",
      "R U' R' 2D R U R' 2D'"
    ],
    "corner": [
      "R U R' D R U' R' D'",
      "R U R' D' R U' R' D",
      "R U R' D2 R U' R' D2",
      "R U' R' D R U R' D'",
      "R U' R' D' R U R' D",
      "R U' R' D2 R U R' D2",
      "R U2 R' D R U2 R' D'",
      "R U2 R' D' R U2 R' D",
      "R U2 R' D2 R U2 R' D2",
      "R F R' B R F' R' B'"
    ],
    "center:2,2": [
      "R 2U R' 2D R 2U' R' 2D'",
      "R 2U R' 2D' R 2U' R' 2D",
      "R 2U R' 2D2 R 2U' R' 2D2",
      "R 2U R' 2B R 2U' R' 2B'",
      "R 2U R' 2B' R 2U' R' 2B",
      "R 2U R' 2B2 R 2U' R' 2B2",
      "R 2U' R' 2D R 2U R' 2D'",
      "R 2U' R' 2D' R 2U R' 2D",
      "R 2U' R' 2D2 R 2U R' 2D2",
      "R 2U' R' 2B R 2U R' 2B'"
    ],
    "midge": [
      "Rw2 U2 Rw2 F2 Rw2 U2 Rw2 F2",
      "Rw2 U2 Rw2 B2 Rw2 U2 Rw2 B2",
      "Rw2 F2 Rw2 D2 Rw2 F2 Rw2 D2",
      "Rw2 D2 Rw2 B2 Rw2 D2 Rw2 B2",
      "Uw2 R2 Uw2 F2 Uw2 R2 Uw2 F2",
      "Uw2 R2 Uw2 B2 Uw2 R2 Uw2 B2",
      "Uw2 F2 Uw2 L2 Uw2 F2 Uw2 L2",
      "Uw2 L2 Uw2 B2 Uw2 L2 Uw2 B2",
      "Fw2 R2 Fw2 U2 Fw2 R2 Fw2 U2",
      "Fw2 R2 Fw2 D2 Fw2 R2 Fw2 D2"
    ],
    "center:0,2": [
      "Rw2 U2 Rw2 2F2 Rw2 U2 Rw2 2F2",
      "Rw2 U2 Rw2 2B2 Rw2 U2 Rw2 2B2",
      "Rw2 2U2 Rw2 F2 Rw2 2U2 Rw2 F2",
      "Rw2 2U2 Rw2 B2 Rw2 2U2 Rw2 B2",
      "Rw2 F2 Rw2 2D2 Rw2 F2 Rw2 2D2",
      "Rw2 2F2 Rw2 D2 Rw2 2F2 Rw2 D2",
      "Rw2 D2 Rw2 2B2 Rw2 D2 Rw2 2B2",
      "Rw2 2D2 Rw2 B2 Rw2 2D2 Rw2 B2",
      "Uw2 R2 Uw2 2F2 Uw2 R2 Uw2 2F2",
      "Uw2 R2 Uw2 2B2 Uw2 R2 Uw2 2B2"
    ]
  },
  "6": {
    "corner": [
      "R U R' D R U' R' D'",
      "R U R' D' R U' R' D",
      "R U R' D2 R U' R' D2",
      "R U' R' D R U R' D'",
      "R U' R' D' R U R' D",
      "R U' R' D2 R U R' D2",
      "R U2 R' D R U2 R' D'",
      "R U2 R' D' R U2 R' D",
      "R U2 R' D2 R U2 R' D2",
      "R F R' B R F' R' B'"
    ],
    "wing3": [
      "R U R' 2U R U' R' 2U'",
      "R U R' 2U' R U' R' 2U",
      "R U R' 2U2 R U' R' 2U2",
      "R U R' 5U R U' R' 5U'",
      "R U R' 5U' R U' R' 5U",
      "R U R' 5U2 R U' R' 5U2",
      "R U' R' 2U R U R' 2U'",
      "R U' R' 2U' R U R' 2U",
      "R U' R' 2U2 R U R' 2U2",
      "R U' R' 5U R U R' 5U'"
    ],
    "wing1": [
      "R U R' 3U R U' R' 3U'",
      "R U R' 3U' R U' R' 3U",
      "R U R' 3U2 R U' R' 3U2",
      "R U R' 4U R U' R' 4U'",
      "R U R' 4U' R U' R' 4U",
      "R U R' 4U2 R U' R' 4U2",
      "R U' R' 3U R U R' 3U'",
      "R U' R' 3U' R U R' 3U",
      "R U' R' 3U2 R U R' 3U2",
      "R U' R' 4U R U R' 4U'"
    ],
    "center:1,3#2": [
      "R 2U R' 3U R 2U' R' 3U'",
      "R 2U R' 3U' R 2U' R' 3U",
      "R 2U R' 3U2 R 2U' R' 3U2",
      "R 2U R' 3F R 2U' R' 3F'",
      "R 2U R' 3F' R 2U' R' 3F",
      "R 2U R' 3F2 R 2U' R' 3F2",
      "R 2U' R' 3U R 2U R' 3U'",
      "R 2U' R' 3U' R 2U R' 3U",
      "R 2U' R' 3U2 R 2U R' 3U2",
      "R 2U' R' 3F R 2U R' 3F'"
    ],
    "center:1,3": [
      "R 2U R' 4U R 2U' R' 4U'",
      "R 2U R' 4U' R 2U' R' 4U",
      "R 2U R' 4U2 R 2U' R' 4U2",
      "R 2U R' 4F R 2U' R' 4F'",
      "R 2U R' 4F' R 2U' R' 4F",
      "R 2U R' 4F2 R 2U' R' 4F2",
      "R 2U' R' 4U R 2U R' 4U'",
      "R 2U' R' 4U' R 2U R' 4U",
      "R 2U' R' 4U2 R 2U R' 4U2",
      "R 2U' R' 4F R 2U R' 4F'"
    ],
    "center:3,3": [
      "R 2U R' 5U R 2U' R' 5U'",
      "R 2U R' 5U' R 2U' R' 5U",
      "R 2U R' 5U2 R 2U' R' 5U2",
      "R 2U R' 5F R 2U' R' 5F'",
      "R 2U R' 5F' R 2U' R' 5F",
      "R 2U R' 5F2 R 2U' R' 5F2",
      "R 2U' R' 5U R 2U R' 5U'",
      "R 2U' R' 5U' R 2U R' 5U",
      "R 2U' R' 5U2 R 2U R' 5U2",
      "R 2U' R' 5F R 2U R' 5F'"
    ],
    "center:1,1": [
      "R 3U R' 4U R 3U' R' 4U'",
      "R 3U R' 4U' R 3U' R' 4U",
      "R 3U R' 4U2 R 3U' R' 4U2",
      "R 3U R' 4F R 3U' R' 4F'",
      "R 3U R' 4F' R 3U' R' 4F",
      "R 3U R' 4F2 R 3U' R' 4F2",
      "R 3U' R' 4U R 3U R' 4U'",
      "R 3U' R' 4U' R 3U R' 4U",
      "R 3U' R' 4U2 R 3U R' 4U2",
      "R 3U' R' 4F R 3U R' 4F'"
    ]
  },
  "7": {
    "corner": [
      "R U R' D R U' R' D'",
      "R U R' D' R U' R' D",
      "R U R' D2 R U' R' D2",
      "R U' R' D R U R' D'",
      "R U' R' D' R U R' D",
      "R U' R' D2 R U R' D2",
      "R U2 R' D R U2 R' D'",
      "R U2 R' D' R U2 R' D",
      "R U2 R' D2 R U2 R' D2",
      "R F R' B R F' R' B'"
    ],
    "wing4": [
      "R U R' 2U R U' R' 2U'",
      "R U R' 2U' R U' R' 2U",
      "R U R' 2U2 R U' R' 2U2",
      "R U R' 2D R U' R' 2D'",
      "R U R' 2D' R U' R' 2D",
      "R U R' 2D2 R U' R' 2D2",
      "R U R' 6U R U' R' 6U'",
      "R U R' 6U' R U' R' 6U",
      "R U R' 6U2 R U' R' 6U2",
      "R U' R' 2U R U R' 2U'"
    ],
    "wing2": [
      "R U R' 3U R U' R' 3U'",
      "R U R' 3U' R U' R' 3U",
      "R U R' 3U2 R U' R' 3U2",
      "R U R' 3D R U' R' 3D'",
      "R U R' 3D' R U' R' 3D",
      "R U R' 3D2 R U' R' 3D2",
      "R U R' 5U R U' R' 5U'",
      "R U R' 5U' R U' R' 5U",
      "R U R' 5U2 R U' R' 5U2",
      "R U' R' 3U R U R' 3U'"
    ],
    "midge": [
      "R U R' 4U R U' R' 4U'",
      "R U R' 4U' R U' R' 4U",
      "R U R' 4U2 R U' R' 4U2",
      "R U R' 4D R U' R' 4D'",
      "R U R' 4D' R U' R' 4D",
      "R U R' 4D2 R U' R' 4D2",
      "R U' R' 4U R U R' 4U'",
      "R U' R' 4U' R U R' 4U",
      "R U' R' 4U2 R U R' 4U2",
      "R U' R' 4D R U R' 4D'"
    ],
    "center:4,4": [
      "R 2U R' 2D R 2U' R' 2D'",
      "R 2U R' 2D' R 2U' R' 2D",
      "R 2U R' 2D2 R 2U' R' 2D2",
      "R 2U R' 2B R 2U' R' 2B'",
      "R 2U R' 2B' R 2U' R' 2B",
      "R 2U R' 2B2 R 2U' R' 2B2",
      "R 2U R' 6U R 2U' R' 6U'",
      "R 2U R' 6U' R 2U' R' 6U",
      "R 2U R' 6U2 R 2U' R' 6U2",
      "R 2U R' 6F R 2U' R' 6F'"
    ],
    "center:2,4": [
      "R 2U R' 3D R 2U' R' 3D'",
      "R 2U R' 3D' R 2U' R' 3D",
      "R 2U R' 3D2 R 2U' R' 3D2",
      "R 2U R' 3B R 2U' R' 3B'",
      "R 2U R' 3B' R 2U' R' 3B",
      "R 2U R' 3B2 R 2U' R' 3B2",
      "R 2U R' 5U R 2U' R' 5U'",
      "R 2U R' 5U' R 2U' R' 5U",
      "R 2U R' 5U2 R 2U' R' 5U2",
      "R 2U R' 5F R 2U' R' 5F'"
    ],
    "center:0,4": [
      "R 2U R' 4U R 2U' R' 4U'",
      "R 2U R' 4U' R 2U' R' 4U",
      "R 2U R' 4U2 R 2U' R' 4U2",
      "R 2U R' 4F R 2U' R' 4F'",
      "R 2U R' 4F' R 2U' R' 4F",
      "R 2U R' 4F2 R 2U' R' 4F2",
      "R 2U R' 4D R 2U' R' 4D'",
      "R 2U R' 4D' R 2U' R' 4D",
      "R 2U R' 4D2 R 2U' R' 4D2",
      "R 2U R' 4B R 2U' R' 4B'"
    ],
    "center:2,4#2": [
      "R 2U R' 3U R 2U' R' 3U'",
      "R 2U R' 3U' R 2U' R' 3U",
      "R 2U R' 3U2 R 2U' R' 3U2",
      "R 2U R' 3F R 2U' R' 3F'",
      "R 2U R' 3F' R 2U' R' 3F",
      "R 2U R' 3F2 R 2U' R' 3F2",
      "R 2U' R' 3U R 2U R' 3U'",
      "R 2U' R' 3U' R 2U R' 3U",
      "R 2U' R' 3U2 R 2U R' 3U2",
      "R 2U' R' 3F R 2U R' 3F'"
    ],
    "center:2,2": [
      "R 3U R' 3D R 3U' R' 3D'",
      "R 3U R' 3D' R 3U' R' 3D",
      "R 3U R' 3D2 R 3U' R' 3D2",
      "R 3U R' 3B R 3U' R' 3B'",
      "R 3U R' 3B' R 3U' R' 3B",
      "R 3U R' 3B2 R 3U' R' 3B2",
      "R 3U R' 5U R 3U' R' 5U'",
      "R 3U R' 5U' R 3U' R' 5U",
      "R 3U R' 5U2 R 3U' R' 5U2",
      "R 3U R' 5F R 3U' R' 5F'"
    ],
    "center:0,2": [
      "R 3U R' 4U R 3U' R' 4U'",
      "R 3U R' 4U' R 3U' R' 4U",
      "R 3U R' 4U2 R 3U' R' 4U2",
      "R 3U R' 4F R 3U' R' 4F'",
      "R 3U R' 4F' R 3U' R' 4F",
      "R 3U R' 4F2 R 3U' R' 4F2",
      "R 3U R' 4D R 3U' R' 4D'",
      "R 3U R' 4D' R 3U' R' 4D",
      "R 3U R' 4D2 R 3U' R' 4D2",
      "R 3U R' 4B R 3U' R' 4B'"
    ]
  }
};
