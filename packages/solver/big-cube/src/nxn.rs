//! Khối N×N×N dưới dạng nhãn dán, port từ `client/src/lib/nxnCube.ts`.
//!
//! Trạng thái là 6·N·N nhãn dán theo thứ tự mặt U R F D L B, mỗi mặt N hàng × N cột. Hoán vị của từng nước đi
//! tính từ hình học (toạ độ nhân đôi để N chẵn cũng là số nguyên), nên khớp từng phần tử với bản TypeScript.

pub const FACE_LETTERS: &[u8; 6] = b"URFDLB";

pub type Vec3 = [i32; 3];

const FACE_NORMAL: [Vec3; 6] = [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, 1],
    [0, -1, 0],
    [-1, 0, 0],
    [0, 0, -1],
];

/// Trục (0 = x, 1 = y, 2 = z) và phía (+1 / -1) của từng mặt U R F D L B.
const FACE_AXIS: [(usize, i32); 6] = [(1, 1), (0, 1), (2, 1), (1, -1), (0, -1), (2, -1)];

pub fn face_index(letter: u8) -> Option<usize> {
    FACE_LETTERS.iter().position(|&l| l == letter)
}

fn sticker_position(face: usize, row: i32, col: i32, n: i32) -> Vec3 {
    let along = |index: i32| 2 * index - (n - 1);
    let reverse = |index: i32| (n - 1) - 2 * index;
    let edge = n - 1;
    match face {
        0 => [along(col), edge, along(row)],
        3 => [along(col), -edge, reverse(row)],
        2 => [along(col), reverse(row), edge],
        5 => [reverse(col), reverse(row), -edge],
        1 => [edge, reverse(row), reverse(col)],
        _ => [-edge, reverse(row), along(col)],
    }
}

/// Vị trí (toạ độ nhân đôi) của mọi nhãn dán theo thứ tự trạng thái.
pub fn sticker_positions(n: usize) -> Vec<Vec3> {
    let ni = n as i32;
    let mut out = Vec::with_capacity(6 * n * n);
    for face in 0..6 {
        for row in 0..ni {
            for col in 0..ni {
                out.push(sticker_position(face, row, col, ni));
            }
        }
    }
    out
}

fn rotate(v: Vec3, axis: usize, quarters: i32) -> Vec3 {
    let turns = quarters.rem_euclid(4);
    let [mut x, mut y, mut z] = v;
    for _ in 0..turns {
        match axis {
            0 => (y, z) = (-z, y),
            1 => (x, z) = (z, -x),
            _ => (x, y) = (-y, x),
        }
    }
    [x, y, z]
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct NxnMove {
    pub axis: usize,
    /// Chỉ số lớp, 0 là lớp ở phía âm của trục.
    pub layers: Vec<usize>,
    pub quarters: i32,
}

/// Đọc một nước đi (ký hiệu WCA/cubing): `R`, `Rw`, `r`, `3Rw`, `2R`, `M E S` (N lẻ), `x y z`; hậu tố `'`, `2`, `2'`.
pub fn parse_move(n: usize, token: &str) -> Option<NxnMove> {
    let bytes = token.trim().as_bytes();
    let mut i = 0;
    while i < bytes.len() && bytes[i].is_ascii_digit() {
        i += 1;
    }
    let depth: Option<usize> = if i > 0 {
        Some(std::str::from_utf8(&bytes[..i]).ok()?.parse().ok()?)
    } else {
        None
    };
    let letter = *bytes.get(i)?;
    if !b"URFDLBurfdlbMESxyz".contains(&letter) {
        return None;
    }
    i += 1;
    let wide = bytes.get(i) == Some(&b'w');
    if wide {
        i += 1;
    }
    let base: i32 = match &bytes[i..] {
        b"" => 1,
        b"'" => -1,
        b"2" | b"2'" => 2,
        _ => return None,
    };
    if let Some(d) = depth {
        if d < 1 || d > n {
            return None;
        }
    }
    let all = || (0..n).collect::<Vec<_>>();
    if matches!(letter, b'x' | b'y' | b'z') {
        if depth.is_some() || wide {
            return None;
        }
        let face = match letter {
            b'x' => 1,
            b'y' => 0,
            _ => 2,
        };
        let (axis, side) = FACE_AXIS[face];
        return Some(NxnMove {
            axis,
            layers: all(),
            quarters: -side * base,
        });
    }
    if matches!(letter, b'M' | b'E' | b'S') {
        if depth.is_some() || wide || n.is_multiple_of(2) || n < 3 {
            return None;
        }
        let follow = match letter {
            b'M' => 4,
            b'E' => 3,
            _ => 2,
        };
        let (axis, side) = FACE_AXIS[follow];
        return Some(NxnMove {
            axis,
            layers: vec![(n - 1) / 2],
            quarters: -side * base,
        });
    }
    let lower = letter.is_ascii_lowercase();
    let face = face_index(letter.to_ascii_uppercase())?;
    let (axis, side) = FACE_AXIS[face];
    let wide_layers = if lower || wide { depth.unwrap_or(2) } else { 0 };
    let from_face: Vec<usize> = if wide_layers > 0 {
        if wide_layers >= n {
            return None;
        }
        (0..wide_layers).collect()
    } else if let Some(d) = depth {
        vec![d - 1]
    } else {
        vec![0]
    };
    let layers = from_face
        .into_iter()
        .map(|offset| if side == 1 { n - 1 - offset } else { offset })
        .collect();
    Some(NxnMove {
        axis,
        layers,
        quarters: -side * base,
    })
}

/// Bảng hoán vị `out[perm[i]] = state[i]`, hoặc `None` nếu nước đi không hợp lệ.
pub fn move_perm(n: usize, token: &str) -> Option<Vec<u16>> {
    let mv = parse_move(n, token)?;
    let positions = sticker_positions(n);
    let normals: Vec<Vec3> = (0..positions.len())
        .map(|i| FACE_NORMAL[i / (n * n)])
        .collect();
    let mut index_of: Vec<((Vec3, Vec3), u16)> = (0..positions.len())
        .map(|i| ((positions[i], normals[i]), i as u16))
        .collect();
    crate::sort_by(&mut index_of, |a, b| a < b);
    let coordinates: Vec<i32> = mv
        .layers
        .iter()
        .map(|&l| 2 * l as i32 - (n as i32 - 1))
        .collect();
    Some(
        (0..positions.len())
            .map(|i| {
                if !coordinates.contains(&positions[i][mv.axis]) {
                    return i as u16;
                }
                let p = rotate(positions[i], mv.axis, mv.quarters);
                let q = rotate(normals[i], mv.axis, mv.quarters);
                let at = index_of
                    .binary_search_by(|probe| probe.0.cmp(&(p, q)))
                    .expect("rotated sticker exists");
                index_of[at].1
            })
            .collect(),
    )
}

/// Tách chuỗi nước đi, bỏ dấu ngoặc và dấu phẩy.
pub fn parse_moves(text: &str) -> Vec<String> {
    text.replace(['(', ')', ','], " ")
        .split_whitespace()
        .map(str::to_owned)
        .collect()
}

pub fn solved_state(n: usize) -> Vec<u8> {
    (0..6 * n * n).map(|i| (i / (n * n)) as u8).collect()
}

pub fn state_to_string(state: &[u8]) -> String {
    state
        .iter()
        .map(|&c| FACE_LETTERS[c as usize] as char)
        .collect()
}

pub fn state_from_str(text: &str) -> Option<Vec<u8>> {
    text.bytes()
        .map(|b| face_index(b).map(|f| f as u8))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn apply(state: &[u8], perm: &[u16]) -> Vec<u8> {
        let mut out = vec![0; state.len()];
        for (i, &p) in perm.iter().enumerate() {
            out[p as usize] = state[i];
        }
        out
    }

    #[test]
    fn every_move_has_order_four_and_is_a_permutation() {
        for n in 2..=7 {
            for token in [
                "R", "U", "F", "L", "D", "B", "Rw", "3Uw", "2F", "x", "y", "z", "r",
            ] {
                let Some(perm) = move_perm(n, token) else {
                    continue;
                };
                let mut seen = vec![false; perm.len()];
                for &p in &perm {
                    assert!(!seen[p as usize]);
                    seen[p as usize] = true;
                }
                let mut state: Vec<u8> = (0..perm.len()).map(|i| (i % 251) as u8).collect();
                let start = state.clone();
                for _ in 0..4 {
                    state = apply(&state, &perm);
                }
                assert_eq!(state, start, "{n} {token}");
            }
        }
    }

    #[test]
    fn rejects_bad_tokens() {
        assert!(move_perm(4, "M").is_none());
        assert!(move_perm(5, "4Rw").is_some());
        assert!(move_perm(5, "5Rw").is_none());
        assert!(move_perm(5, "Q").is_none());
        assert!(move_perm(5, "R3").is_none());
        assert!(move_perm(5, "2x").is_none());
    }

    #[test]
    fn prime_undoes_move() {
        for token in ["R", "2U", "3Fw", "M", "x"] {
            let p = move_perm(5, token).unwrap();
            let q = move_perm(5, &format!("{token}'")).unwrap();
            let s: Vec<u8> = (0..150).map(|i| i as u8).collect();
            assert_eq!(apply(&apply(&s, &p), &q), s);
        }
    }
}
