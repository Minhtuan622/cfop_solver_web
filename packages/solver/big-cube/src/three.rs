//! Khối 3×3 sau khi reduce: kiểm tra parity và đổi nước 3×3 sang N×N.

const SOLVED: &[u8; 54] = b"UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";

const CORNERS: [[usize; 3]; 8] = [
    [8, 9, 20],
    [6, 18, 38],
    [0, 36, 47],
    [2, 45, 11],
    [29, 26, 15],
    [27, 44, 24],
    [33, 53, 42],
    [35, 17, 51],
];
const EDGES: [[usize; 2]; 12] = [
    [5, 10],
    [7, 19],
    [3, 37],
    [1, 46],
    [32, 16],
    [28, 25],
    [30, 43],
    [34, 52],
    [23, 12],
    [21, 41],
    [50, 39],
    [48, 14],
];

fn axis_rank(letter: u8) -> u8 {
    match letter {
        b'U' | b'D' => 0,
        b'F' | b'B' => 1,
        _ => 2,
    }
}

fn sorted<const K: usize>(source: &[u8], facelets: &[usize; K]) -> [u8; K] {
    let mut out = facelets.map(|i| source[i]);
    crate::sort_by(&mut out, |a, b| a < b);
    out
}

fn permutation_parity(order: &[usize]) -> usize {
    crate::ops::permutation_sign(order)
}

/// Parity của khối 3×3 (54 nhãn dán): `oll` (số cạnh lật lẻ) và `pll` (hoán vị cạnh và góc khác tính chẵn lẻ).
/// Màu không hợp lệ thì coi như có parity, giống `threeByThreeParity` (trả về giá trị vô nghĩa nhưng khác 0).
pub fn three_by_three_parity(facelets: &[u8]) -> (bool, bool) {
    let mut flips = 0;
    let mut edge_order = Vec::with_capacity(12);
    for slot in EDGES {
        let colors = [facelets[slot[0]], facelets[slot[1]]];
        let mut key = colors;
        crate::sort_by(&mut key, |a, b| a < b);
        let Some(home) = EDGES.iter().position(|c| sorted(SOLVED, c) == key) else {
            return (true, true);
        };
        edge_order.push(home);
        let priority = usize::from(axis_rank(colors[0]) > axis_rank(colors[1]));
        let slot_high = usize::from(axis_rank(SOLVED[slot[0]]) > axis_rank(SOLVED[slot[1]]));
        if priority != slot_high {
            flips += 1;
        }
    }
    let mut corner_order = Vec::with_capacity(8);
    for slot in CORNERS {
        let key = sorted(facelets, &slot);
        let Some(home) = CORNERS.iter().position(|c| sorted(SOLVED, c) == key) else {
            return (true, true);
        };
        corner_order.push(home);
    }
    (
        flips % 2 == 1,
        permutation_parity(&edge_order) != permutation_parity(&corner_order),
    )
}

/// Đổi nước đi 3×3 sang N×N: lớp giữa `M` là mọi lớp trong quay như R'; `r` = R + M', `l` = L + M.
pub fn three_by_three_to_big_moves(n: usize, tokens: &[String]) -> Vec<String> {
    let inner: Vec<String> = (2..n).map(|i| format!("{i}R")).collect();
    let mut out = Vec::new();
    for token in tokens {
        let base = token.as_bytes()[0];
        let suffix = &token[1..];
        let with_suffix = |mv: &str, prime: bool| {
            let sign = if suffix == "2" {
                "2"
            } else if (suffix == "'") == prime {
                ""
            } else {
                "'"
            };
            format!("{mv}{sign}")
        };
        match base {
            b'M' => out.extend(inner.iter().map(|m| with_suffix(m, true))),
            b'r' => {
                out.push(with_suffix("R", false));
                out.extend(inner.iter().map(|m| with_suffix(m, false)));
            }
            b'l' => {
                out.push(with_suffix("L", false));
                out.extend(inner.iter().map(|m| with_suffix(m, true)));
            }
            _ => out.push(token.clone()),
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn solved_has_no_parity() {
        assert_eq!(three_by_three_parity(SOLVED), (false, false));
    }

    #[test]
    fn single_flip_and_swap_are_detected() {
        let mut flipped = *SOLVED;
        flipped.swap(7, 19);
        assert_eq!(three_by_three_parity(&flipped), (true, false));
        let mut swapped = *SOLVED;
        swapped.swap(7, 5);
        swapped.swap(19, 10);
        assert_eq!(three_by_three_parity(&swapped), (false, true));
    }
}
