//! Tìm kiếm hai chiều cho bộ giải Megaminx layer-by-layer.
//!
//! Đây là bản Rust của `placeSearch` trong `client/src/features/puzzle-solver/lib/megaminxSolver.ts`:
//! cùng thứ tự mở rộng, cùng giới hạn, nên cho cùng lời giải với bản TypeScript, chỉ nhanh hơn nhiều.
//! Trạng thái là hình chiếu lên các quân đang theo dõi: mỗi quân là `vị trí * 3 + hướng`.

use std::collections::HashMap;
use std::hash::{BuildHasherDefault, Hasher};

/// Hàm băm nhanh kiểu FxHash. Khóa là trạng thái nội bộ, không cần chống tấn công băm.
#[derive(Default)]
struct FastHasher(u64);

impl Hasher for FastHasher {
    fn finish(&self) -> u64 {
        self.0
    }

    fn write(&mut self, bytes: &[u8]) {
        for chunk in bytes.chunks(8) {
            let mut word = [0u8; 8];
            word[..chunk.len()].copy_from_slice(chunk);
            self.0 = (self.0.rotate_left(5) ^ u64::from_le_bytes(word))
                .wrapping_mul(0x51_7c_c1_b7_27_22_0a_95);
        }
    }
}

type FastMap<K, V> = HashMap<K, V, BuildHasherDefault<FastHasher>>;

const CORNERS: usize = 20;
const EDGES: usize = 30;

/// Bảng nước đi, đã làm phẳng: `moves` nước đi liên tiếp, mỗi nước có bảng cho góc và cạnh.
pub struct MoveTables<'a> {
    pub to_corners: &'a [i16],
    pub delta_corners: &'a [i8],
    pub to_edges: &'a [i16],
    pub delta_edges: &'a [i8],
    /// Chỉ số của nước đi ngược với từng nước.
    pub inverse_of: &'a [u8],
}

#[derive(Debug, PartialEq, Eq)]
pub enum SearchError {
    BadInput(&'static str),
}

struct Node {
    state: Box<[u8]>,
    parent: u32,
    mv: u8,
}

const NONE: u32 = u32::MAX;

struct Side {
    nodes: Vec<Node>,
    seen: FastMap<Box<[u8]>, u32>,
    frontier: Vec<u32>,
    depth: u32,
}

impl Side {
    fn new(root: Box<[u8]>) -> Self {
        let mut seen = FastMap::default();
        seen.insert(root.clone(), 0);
        Side {
            nodes: vec![Node {
                state: root,
                parent: NONE,
                mv: 0,
            }],
            seen,
            frontier: vec![0],
            depth: 0,
        }
    }

    /// Các nước đi từ nút `at` về gốc của nhánh này, theo thứ tự từ `at` lên gốc.
    fn chain(&self, at: u32) -> Vec<u8> {
        let mut out = Vec::new();
        let mut cursor = at;
        while cursor != NONE {
            let node = &self.nodes[cursor as usize];
            if node.parent != NONE {
                out.push(node.mv);
            }
            cursor = node.parent;
        }
        out
    }
}

fn validate(
    orbits: &[u8],
    start: &[i16],
    pieces: &[u8],
    tables: &MoveTables,
) -> Result<usize, SearchError> {
    let moves = tables.inverse_of.len();
    if orbits.len() != start.len() || orbits.len() != pieces.len() {
        return Err(SearchError::BadInput(
            "độ dài quân và trạng thái không khớp",
        ));
    }
    if tables.to_corners.len() != moves * CORNERS
        || tables.delta_corners.len() != moves * CORNERS
        || tables.to_edges.len() != moves * EDGES
        || tables.delta_edges.len() != moves * EDGES
    {
        return Err(SearchError::BadInput("bảng nước đi sai kích thước"));
    }
    if tables
        .inverse_of
        .iter()
        .any(|&inverse| inverse as usize >= moves)
    {
        return Err(SearchError::BadInput("nước đi ngược ngoài phạm vi"));
    }
    if tables
        .to_corners
        .iter()
        .any(|&p| p < 0 || p as usize >= CORNERS)
        || tables
            .to_edges
            .iter()
            .any(|&p| p < 0 || p as usize >= EDGES)
    {
        return Err(SearchError::BadInput("vị trí trong bảng ngoài phạm vi"));
    }
    for ((&orbit, &state), &piece) in orbits.iter().zip(start).zip(pieces) {
        let size = match orbit {
            0 => CORNERS,
            1 => EDGES,
            _ => return Err(SearchError::BadInput("quỹ đạo không hợp lệ")),
        };
        if state < 0 || (state / 3) as usize >= size || (piece as usize) >= size {
            return Err(SearchError::BadInput("trạng thái ngoài phạm vi"));
        }
    }
    Ok(moves)
}

fn step(orbits: &[u8], tables: &MoveTables, mv: usize, state: &[u8], next: &mut [u8]) {
    for (i, &value) in state.iter().enumerate() {
        let position = (value / 3) as usize;
        let orientation = (value % 3) as i16;
        next[i] = if orbits[i] == 0 {
            let target = tables.to_corners[mv * CORNERS + position] as usize;
            let delta = tables.delta_corners[mv * CORNERS + target] as i16;
            (target as i16 * 3 + (orientation + delta).rem_euclid(3)) as u8
        } else {
            let target = tables.to_edges[mv * EDGES + position] as usize;
            let delta = tables.delta_edges[mv * EDGES + target] as i16;
            (target as i16 * 3 + (orientation + delta).rem_euclid(2)) as u8
        };
    }
}

/// Tìm chuỗi nước đi (chỉ số vào bảng) đưa `start` về trạng thái đã giải, hoặc `None` nếu hết độ sâu/ngân sách.
pub fn place_search(
    orbits: &[u8],
    pieces: &[u8],
    start: &[i16],
    tables: &MoveTables,
    side_depth: u32,
    node_budget: usize,
) -> Result<Option<Vec<u8>>, SearchError> {
    let moves = validate(orbits, start, pieces, tables)?;
    let goal: Box<[u8]> = pieces.iter().map(|&piece| piece * 3).collect();
    let start: Box<[u8]> = start.iter().map(|&value| value as u8).collect();
    if goal == start {
        return Ok(Some(Vec::new()));
    }

    let mut forward = Side::new(goal);
    let mut backward = Side::new(start);

    let mut scratch = vec![0u8; orbits.len()];
    while forward.seen.len() + backward.seen.len() < node_budget {
        let expand_forward = forward.frontier.len() <= backward.frontier.len();
        let (current, other) = if expand_forward {
            (&mut forward, &backward)
        } else {
            (&mut backward, &forward)
        };
        if current.frontier.is_empty() || current.depth >= side_depth {
            return Ok(None);
        }
        let frontier = std::mem::take(&mut current.frontier);
        let mut next = Vec::new();
        for &index in &frontier {
            let state = current.nodes[index as usize].state.clone();
            for mv in 0..moves {
                step(orbits, tables, mv, &state, &mut scratch);
                if current.seen.contains_key(scratch.as_slice()) {
                    continue;
                }
                let id = current.nodes.len() as u32;
                let meeting = other.seen.get(scratch.as_slice()).copied();
                let candidate: Box<[u8]> = scratch.as_slice().into();
                current.seen.insert(candidate.clone(), id);
                current.nodes.push(Node {
                    state: candidate,
                    parent: index,
                    mv: mv as u8,
                });
                if let Some(meet) = meeting {
                    let (forward_at, backward_at) = if expand_forward {
                        (id, meet)
                    } else {
                        (meet, id)
                    };
                    return Ok(Some(join(
                        &forward,
                        &backward,
                        forward_at,
                        backward_at,
                        tables,
                    )));
                }
                next.push(id);
            }
        }
        current.frontier = next;
        current.depth += 1;
    }
    Ok(None)
}

fn join(
    forward: &Side,
    backward: &Side,
    forward_at: u32,
    backward_at: u32,
    tables: &MoveTables,
) -> Vec<u8> {
    let mut head = backward.chain(backward_at);
    head.reverse();
    let tail = forward
        .chain(forward_at)
        .into_iter()
        .map(|mv| tables.inverse_of[mv as usize]);
    head.into_iter().chain(tail).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Một nước đi là chu trình 3 góc (0 1 2), không đổi hướng; nước thứ hai là chu trình ngược.
    struct Owned {
        to_corners: Vec<i16>,
        delta_corners: Vec<i8>,
        to_edges: Vec<i16>,
        delta_edges: Vec<i8>,
        inverse_of: Vec<u8>,
    }

    impl Owned {
        fn tables(&self) -> MoveTables<'_> {
            MoveTables {
                to_corners: &self.to_corners,
                delta_corners: &self.delta_corners,
                to_edges: &self.to_edges,
                delta_edges: &self.delta_edges,
                inverse_of: &self.inverse_of,
            }
        }
    }

    fn cycle_tables() -> Owned {
        let identity_c: Vec<i16> = (0..CORNERS as i16).collect();
        let identity_e: Vec<i16> = (0..EDGES as i16).collect();
        let mut forward = identity_c.clone();
        // `to[from] = target`: quân ở vị trí 0 sang 1, 1 sang 2, 2 sang 0.
        forward[0] = 1;
        forward[1] = 2;
        forward[2] = 0;
        let mut backward = identity_c.clone();
        backward[1] = 0;
        backward[2] = 1;
        backward[0] = 2;
        let to_corners = [forward, backward].concat();
        let to_edges = [identity_e.clone(), identity_e].concat();
        Owned {
            to_corners,
            delta_corners: vec![0; 2 * CORNERS],
            to_edges,
            delta_edges: vec![0; 2 * EDGES],
            inverse_of: vec![1, 0],
        }
    }

    fn run(start: &[i16], pieces: &[u8], depth: u32, budget: usize) -> Option<Vec<u8>> {
        let owned = cycle_tables();
        place_search(
            &vec![0; start.len()],
            pieces,
            start,
            &owned.tables(),
            depth,
            budget,
        )
        .unwrap()
    }

    #[test]
    fn solved_start_needs_no_moves() {
        assert_eq!(run(&[0], &[0], 6, 1000), Some(vec![]));
    }

    #[test]
    fn finds_a_move_that_places_the_piece() {
        // Quân 0 đang ở vị trí 1 (1 * 3); nước đi chu trình đưa vị trí 1 về 0 thì phải là nước "ngược" (chỉ số 1).
        let found = run(&[3], &[0], 6, 1000).unwrap();
        assert_eq!(found, vec![1]);
    }

    #[test]
    fn follows_the_forward_move_when_that_is_the_way() {
        // Quân 0 ở vị trí 2: nước thuận (2 -> 0) đưa về.
        assert_eq!(run(&[6], &[0], 6, 1000), Some(vec![0]));
    }

    #[test]
    fn gives_up_when_the_budget_is_spent_or_the_piece_cannot_arrive() {
        // Vị trí 5 không nằm trong chu trình nên không bao giờ về được vị trí 0.
        assert_eq!(run(&[15], &[0], 6, 1000), None);
        assert_eq!(run(&[3], &[0], 6, 1), None);
    }

    #[test]
    fn rejects_malformed_input() {
        let owned = cycle_tables();
        let tables = owned.tables();
        assert!(place_search(&[0], &[0], &[3, 3], &tables, 6, 100).is_err());
        assert!(place_search(&[0], &[0], &[3000], &tables, 6, 100).is_err());
        assert!(place_search(&[7], &[0], &[3], &tables, 6, 100).is_err());
    }
}
