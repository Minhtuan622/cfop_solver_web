//! Bộ giải khối lớn (4×4–7×7): Reduction, Yau, Hoya và BLD trên mô hình nhãn dán tổng quát. Port từ
//! `client/src/features/beginner/lib/bigCube/*.ts`; cùng đầu vào thì cho cùng lời giải với bản TypeScript.

#![forbid(unsafe_code)]

pub mod bld;
pub mod four;
pub mod four_bld;
pub mod lbl;
pub mod macros;
pub mod model;
pub mod nxn;
pub mod ops;
pub mod solver;
pub mod three;

pub use bld::solve_bld;
pub use solver::{solve_method, state_from_scramble, Method, ThreeSolver};

/// Sắp xếp ổn định bằng chèn. Mảng ở đây nhỏ (≤ 300 phần tử); một hàm nhỏ giữ file .wasm gọn hơn nhiều so với
/// thuật toán sắp xếp chuẩn (mỗi kiểu phần tử sinh vài KB mã).
pub(crate) fn sort_by<T>(v: &mut [T], mut less: impl FnMut(&T, &T) -> bool) {
    for i in 1..v.len() {
        let mut j = i;
        while j > 0 && less(&v[j], &v[j - 1]) {
            v.swap(j, j - 1);
            j -= 1;
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Error {
    /// Không giải được (bản TS: `BigCubeUnsolvableError`); bộ giải thử tiền tố parity khác.
    Unsolvable(String),
    /// Hoán vị lẻ (bản TS: `BigCubeParityError`), cũng là một dạng `Unsolvable`.
    Parity(String),
    /// Đầu vào sai: nước đi lạ, màu không hợp lệ (bản TS: `Error` thường).
    Invalid(String),
    /// Khối 3×3 cuối không giải được (CFOP lẫn layer-by-layer); dừng hẳn, không thử tiền tố parity khác.
    ThreeByThree(String),
}

impl Error {
    pub fn code(&self) -> &'static str {
        match self {
            // Khối 3×3 cuối không giải được kể cả bằng layer-by-layer: bản TS cũng báo lỗi y như vậy.
            Error::Unsolvable(_) | Error::Parity(_) | Error::ThreeByThree(_) => "unsolvable",
            Error::Invalid(_) => "invalid_input",
        }
    }

    pub fn message(&self) -> &str {
        match self {
            Error::Unsolvable(m)
            | Error::Parity(m)
            | Error::Invalid(m)
            | Error::ThreeByThree(m) => m,
        }
    }
}

impl std::fmt::Display for Error {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.message())
    }
}

impl std::error::Error for Error {}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Phase {
    pub name: String,
    pub moves: Vec<String>,
    pub note: Option<String>,
}

impl Phase {
    pub fn new(name: &str, moves: Vec<String>) -> Phase {
        Phase {
            name: name.to_owned(),
            moves,
            note: None,
        }
    }

    pub fn with_note(name: &str, moves: Vec<String>, note: String) -> Phase {
        Phase {
            name: name.to_owned(),
            moves,
            note: Some(note),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Solution {
    pub moves: Vec<String>,
    pub phases: Vec<Phase>,
}

impl Solution {
    /// Bỏ các giai đoạn không có nước nào và nối lại dãy nước.
    pub fn from_phases(phases: Vec<Phase>) -> Solution {
        let phases: Vec<Phase> = phases.into_iter().filter(|p| !p.moves.is_empty()).collect();
        Solution {
            moves: phases
                .iter()
                .flat_map(|p| p.moves.iter().cloned())
                .collect(),
            phases,
        }
    }
}
