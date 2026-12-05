//! Bộ giải Square-1 ba pha: Cube Shape, Separate Layers, Permute.
//!
//! Đây là bản Rust của `client/src/features/puzzle-solver/lib/squareOneSolver.ts`: cùng bảng tra,
//! cùng thứ tự duyệt và cùng cách chọn nước, nên cho cùng lời giải với bản TypeScript.
//! Trạng thái là 24 ô wedge giống kpuzzle `square1` của cubing: ô 0-11 tầng trên, 12-23 tầng dưới.

use std::collections::HashMap;
use std::sync::OnceLock;

use serde::{Deserialize, Serialize};
use tsify::Tsify;

const LAYER: usize = 12;
const SLOTS: usize = 24;
const FULL: u32 = 0xfff;
const TOP_BASE: u32 = 0x249;
const BOTTOM_BASE: u32 = 0x492;
const MACRO_DEPTH: usize = 5;
const UNSEEN: u8 = 255;
const ARRANGEMENTS: usize = 576;

type State = [u8; SLOTS];
type Pairs = [u8; 8];

const IDENTITY_8: Pairs = [0, 1, 2, 3, 4, 5, 6, 7];
const TOP_TURN: Pairs = [3, 0, 1, 2, 4, 5, 6, 7];
const BOTTOM_TURN: Pairs = [0, 1, 2, 3, 7, 4, 5, 6];

/// Chuỗi 7 lát cắt đổi độ chẵn lẻ góc/cạnh, chép từ `squareOneParity.ts`.
const PARITY_RUNS: [[i32; 14]; 48] = [
    [0, 0, 3, 3, 1, 0, 4, 10, 2, 8, 0, 5, 3, 3],
    [0, 0, 3, 3, 1, 0, 4, 10, 2, 8, 0, 11, 3, 3],
    [0, 0, 3, 3, 1, 0, 4, 10, 2, 8, 3, 2, 9, 9],
    [0, 0, 3, 3, 1, 0, 4, 10, 2, 8, 3, 8, 9, 9],
    [0, 0, 3, 3, 1, 0, 4, 10, 2, 8, 6, 5, 3, 3],
    [0, 0, 3, 3, 1, 0, 4, 10, 2, 8, 6, 11, 3, 3],
    [0, 0, 3, 3, 1, 0, 4, 10, 2, 8, 9, 2, 9, 9],
    [0, 0, 3, 3, 1, 0, 4, 10, 2, 8, 9, 8, 9, 9],
    [0, 0, 3, 3, 1, 2, 2, 8, 4, 10, 1, 2, 9, 9],
    [0, 0, 3, 3, 1, 2, 2, 8, 4, 10, 1, 8, 9, 9],
    [0, 0, 3, 3, 1, 2, 2, 8, 4, 10, 4, 5, 3, 3],
    [0, 0, 3, 3, 1, 2, 2, 8, 4, 10, 4, 11, 3, 3],
    [0, 0, 3, 3, 1, 2, 2, 8, 4, 10, 7, 2, 9, 9],
    [0, 0, 3, 3, 1, 2, 2, 8, 4, 10, 7, 8, 9, 9],
    [0, 0, 3, 3, 1, 2, 2, 8, 4, 10, 10, 5, 3, 3],
    [0, 0, 3, 3, 1, 2, 2, 8, 4, 10, 10, 11, 3, 3],
    [0, 0, 3, 3, 1, 2, 4, 10, 2, 8, 1, 2, 9, 9],
    [0, 0, 3, 3, 1, 2, 4, 10, 2, 8, 1, 8, 9, 9],
    [0, 0, 3, 3, 1, 2, 4, 10, 2, 8, 4, 5, 3, 3],
    [0, 0, 3, 3, 1, 2, 4, 10, 2, 8, 4, 11, 3, 3],
    [0, 0, 3, 3, 1, 2, 4, 10, 2, 8, 7, 2, 9, 9],
    [0, 0, 3, 3, 1, 2, 4, 10, 2, 8, 7, 8, 9, 9],
    [0, 0, 3, 3, 1, 2, 4, 10, 2, 8, 10, 5, 3, 3],
    [0, 0, 3, 3, 1, 2, 4, 10, 2, 8, 10, 11, 3, 3],
    [0, 0, 3, 3, 3, 2, 2, 8, 4, 10, 1, 0, 9, 9],
    [0, 0, 3, 3, 3, 2, 2, 8, 4, 10, 1, 6, 9, 9],
    [0, 0, 3, 3, 3, 2, 2, 8, 4, 10, 4, 3, 3, 3],
    [0, 0, 3, 3, 3, 2, 2, 8, 4, 10, 4, 9, 3, 3],
    [0, 0, 3, 3, 3, 2, 2, 8, 4, 10, 7, 0, 9, 9],
    [0, 0, 3, 3, 3, 2, 2, 8, 4, 10, 7, 6, 9, 9],
    [0, 0, 3, 3, 3, 2, 2, 8, 4, 10, 10, 3, 3, 3],
    [0, 0, 3, 3, 3, 2, 2, 8, 4, 10, 10, 9, 3, 3],
    [1, 2, 3, 3, 0, 1, 4, 10, 2, 8, 2, 9, 9, 9],
    [1, 2, 3, 3, 0, 1, 4, 10, 2, 8, 5, 0, 3, 3],
    [1, 2, 3, 3, 0, 1, 4, 10, 2, 8, 8, 3, 9, 9],
    [1, 2, 3, 3, 0, 1, 4, 10, 2, 8, 11, 6, 3, 3],
    [1, 2, 3, 3, 0, 5, 2, 8, 4, 10, 1, 0, 3, 3],
    [1, 2, 3, 3, 0, 5, 2, 8, 4, 10, 4, 3, 9, 9],
    [1, 2, 3, 3, 0, 5, 2, 8, 4, 10, 7, 6, 3, 3],
    [1, 2, 3, 3, 0, 5, 2, 8, 4, 10, 10, 9, 9, 9],
    [1, 2, 3, 3, 2, 1, 2, 8, 4, 10, 2, 7, 9, 9],
    [1, 2, 3, 3, 2, 1, 2, 8, 4, 10, 5, 10, 3, 3],
    [1, 2, 3, 3, 2, 1, 2, 8, 4, 10, 8, 1, 9, 9],
    [1, 2, 3, 3, 2, 1, 2, 8, 4, 10, 11, 4, 3, 3],
    [1, 2, 3, 3, 2, 3, 2, 8, 4, 10, 0, 7, 9, 9],
    [1, 2, 3, 3, 2, 3, 2, 8, 4, 10, 3, 10, 3, 3],
    [1, 2, 3, 3, 2, 3, 2, 8, 4, 10, 6, 1, 9, 9],
    [1, 2, 3, 3, 2, 3, 2, 8, 4, 10, 9, 4, 3, 3],
];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SquareOneError {
    /// Mảng không phải trạng thái Square-1 hợp lệ.
    InvalidState(&'static str),
    /// Bộ giải không đi tiếp được ở pha này.
    Unavailable(&'static str),
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, Tsify)]
pub struct SquareOnePhase {
    pub name: String,
    pub moves: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, Tsify)]
pub struct SquareOneSolution {
    pub phases: Vec<SquareOnePhase>,
}

fn mod12(value: i32) -> usize {
    value.rem_euclid(12) as usize
}

fn rotate_mask(mask: u32, amount: i32) -> u32 {
    let shift = mod12(amount) as u32;
    ((mask << shift) | (mask >> (12 - shift))) & FULL
}

fn shape_key(top: u32, bottom: u32) -> usize {
    (top | (bottom << 12)) as usize
}

fn slice_masks(top: u32, bottom: u32) -> (u32, u32) {
    (
        (top & 0x3f) | ((bottom & 0x3f) << 6),
        ((top >> 6) & 0x3f) | (bottom & 0xfc0),
    )
}

fn mask_allows_slice(mask: u32) -> bool {
    mask & 0x820 == 0
}

/// 0 nửa đầu của góc, 1 nửa sau của góc, 2 cạnh.
fn wedge_kind(wedge: u8) -> u8 {
    (wedge + if (wedge as usize) < LAYER { 0 } else { 2 }) % 3
}

fn solved_state() -> State {
    std::array::from_fn(|index| index as u8)
}

fn turn_layers(state: &State, top: i32, bottom: i32) -> State {
    let mut next = *state;
    for index in 0..LAYER {
        next[index] = state[mod12(index as i32 - top)];
        next[LAYER + index] = state[LAYER + mod12(index as i32 - bottom)];
    }
    next
}

fn slice_state(state: &State) -> State {
    let mut next = *state;
    next[6..LAYER].copy_from_slice(&state[LAYER..LAYER + 6]);
    next[LAYER..LAYER + 6].copy_from_slice(&state[6..LAYER]);
    next
}

fn layer_mask(state: &State, layer: usize) -> u32 {
    (0..LAYER)
        .filter(|&index| wedge_kind(state[layer * LAYER + index]) == 0)
        .fold(0, |mask, index| mask | (1 << index))
}

/// Kiểm như `assertSquareOneState`: đủ 24 wedge, mỗi góc có hai nửa liền nhau trong cùng tầng.
pub fn parse_state(input: &[u8]) -> Result<State, SquareOneError> {
    let state: State = input
        .try_into()
        .map_err(|_| SquareOneError::InvalidState("length"))?;
    let mut seen = [false; SLOTS];
    for &wedge in &state {
        if wedge as usize >= SLOTS || seen[wedge as usize] {
            return Err(SquareOneError::InvalidState("wedges"));
        }
        seen[wedge as usize] = true;
    }
    for layer in 0..2 {
        for index in 0..LAYER {
            let wedge = state[layer * LAYER + index];
            let next = state[layer * LAYER + (index + 1) % LAYER];
            let previous = state[layer * LAYER + (index + LAYER - 1) % LAYER];
            let kind = wedge_kind(wedge);
            if (kind == 0 && next != wedge + 1) || (kind == 1 && previous + 1 != wedge) {
                return Err(SquareOneError::InvalidState("corner"));
            }
        }
    }
    Ok(state)
}

// ---------------------------------------------------------------------------
// Pha 1: số lát cắt còn cần để về hình khối lập phương, cho mọi hình dạng.

fn shape_distances() -> Vec<u8> {
    let mut distance = vec![UNSEEN; 1 << 24];
    let mut frontier = Vec::new();
    for top in 0..3 {
        for bottom in 0..3 {
            let key = shape_key(rotate_mask(TOP_BASE, top), rotate_mask(TOP_BASE, bottom));
            distance[key] = 0;
            frontier.push(key);
        }
    }
    let mut level = 0u8;
    while !frontier.is_empty() {
        let mut next = Vec::new();
        for &key in &frontier {
            let top = key as u32 & FULL;
            let bottom = key as u32 >> 12;
            if !mask_allows_slice(top) || !mask_allows_slice(bottom) {
                continue;
            }
            let (slice_top, slice_bottom) = slice_masks(top, bottom);
            for x in 0..12 {
                for y in 0..12 {
                    let next_key =
                        shape_key(rotate_mask(slice_top, x), rotate_mask(slice_bottom, y));
                    if distance[next_key] == UNSEEN {
                        distance[next_key] = level + 1;
                        next.push(next_key);
                    }
                }
            }
        }
        frontier = next;
        level += 1;
    }
    distance
}

// ---------------------------------------------------------------------------
// Macro: chuỗi lát cắt từ hình khối lập phương về hình khối lập phương.

#[derive(Clone, Debug)]
struct Macro {
    /// [trên, dưới] trước mỗi lát cắt.
    steps: Vec<i32>,
    tail: [i32; 2],
    edges: Pairs,
    corners: Pairs,
    cost: u32,
    keeps_layers: bool,
}

fn pair_arrays(state: &State) -> Option<(Pairs, Pairs)> {
    let mut edges = [0u8; 8];
    let mut corners = [0u8; 8];
    for layer in 0..2 {
        for pair in 0..4 {
            let base = layer * LAYER + 3 * pair;
            let edge = state[base + if layer == 0 { 2 } else { 0 }];
            let corner = state[base + if layer == 0 { 0 } else { 1 }];
            if wedge_kind(edge) != 2 || wedge_kind(corner) != 0 {
                return None;
            }
            let piece =
                |wedge: u8| (if (wedge as usize) < LAYER { 0 } else { 4 }) + (wedge % 12) / 3;
            edges[layer * 4 + pair] = piece(edge);
            corners[layer * 4 + pair] = piece(corner);
        }
    }
    Some((edges, corners))
}

fn run_macro(steps: &[i32], tail: [i32; 2]) -> Option<(Pairs, Pairs)> {
    let mut state = solved_state();
    for step in steps.chunks(2) {
        state = slice_state(&turn_layers(&state, step[0], step[1]));
    }
    pair_arrays(&turn_layers(&state, tail[0], tail[1]))
}

/// `next[position] = arrangement[source[position]]`.
fn apply_positions(arrangement: &Pairs, source: &Pairs) -> Pairs {
    std::array::from_fn(|position| arrangement[source[position] as usize])
}

fn turn_permutations() -> Vec<Pairs> {
    let mut list = Vec::with_capacity(16);
    for top in 0..4 {
        for bottom in 0..4 {
            let mut permutation = IDENTITY_8;
            for _ in 0..top {
                permutation = apply_positions(&permutation, &TOP_TURN);
            }
            for _ in 0..bottom {
                permutation = apply_positions(&permutation, &BOTTOM_TURN);
            }
            list.push(permutation);
        }
    }
    list
}

/// Danh sách giữ thứ tự chèn lần đầu, như `Map` của JavaScript.
struct OrderedMacros {
    list: Vec<Macro>,
    index: HashMap<[u8; 16], usize>,
}

impl OrderedMacros {
    fn new() -> Self {
        OrderedMacros {
            list: Vec::new(),
            index: HashMap::new(),
        }
    }

    fn get(&self, key: &[u8; 16]) -> Option<&Macro> {
        self.index.get(key).map(|&at| &self.list[at])
    }

    fn set(&mut self, key: [u8; 16], value: Macro) {
        match self.index.get(&key) {
            Some(&at) => self.list[at] = value,
            None => {
                self.index.insert(key, self.list.len());
                self.list.push(value);
            }
        }
    }
}

fn effect_key(edges: &Pairs, corners: &Pairs) -> [u8; 16] {
    std::array::from_fn(|i| if i < 8 { edges[i] } else { corners[i - 8] })
}

/// Hai macro chỉ khác nhau bởi phép xoay tầng trước/sau là cùng một nước; giữ macro rẻ nhất.
fn reduce_by_turns(list: Vec<Macro>) -> Vec<Macro> {
    let turns = turn_permutations();
    let mut best = OrderedMacros::new();
    for macro_ in list {
        let mut canonical: Option<[u8; 16]> = None;
        for before in &turns {
            for after in &turns {
                let edges: Pairs =
                    std::array::from_fn(|p| before[macro_.edges[after[p] as usize] as usize]);
                let corners: Pairs =
                    std::array::from_fn(|p| before[macro_.corners[after[p] as usize] as usize]);
                let key = effect_key(&edges, &corners);
                if canonical.is_none_or(|known| key < known) {
                    canonical = Some(key);
                }
            }
        }
        let canonical = canonical.expect("16 phép xoay");
        if best
            .get(&canonical)
            .is_none_or(|known| known.cost > macro_.cost)
        {
            best.set(canonical, macro_);
        }
    }
    best.list
}

fn walk_shapes(
    distance: &[u8],
    top: u32,
    bottom: u32,
    depth: usize,
    sequence: &mut Vec<i32>,
    out: &mut Vec<Vec<i32>>,
) {
    let here = distance[shape_key(top, bottom)] as usize;
    if depth > 0 && here == 0 {
        out.push(sequence.clone());
        return;
    }
    if depth == MACRO_DEPTH || here > MACRO_DEPTH - depth {
        return;
    }
    let limit = if depth == 0 { 3 } else { 12 };
    for a in 0..limit {
        for b in 0..limit {
            let turned_top = rotate_mask(top, a);
            let turned_bottom = rotate_mask(bottom, b);
            if !mask_allows_slice(turned_top) || !mask_allows_slice(turned_bottom) {
                continue;
            }
            let (next_top, next_bottom) = slice_masks(turned_top, turned_bottom);
            sequence.extend([a, b]);
            walk_shapes(distance, next_top, next_bottom, depth + 1, sequence, out);
            sequence.truncate(sequence.len() - 2);
        }
    }
}

fn find_macros(distance: &[u8]) -> Vec<Macro> {
    let mut sequences = Vec::new();
    walk_shapes(
        distance,
        TOP_BASE,
        BOTTOM_BASE,
        0,
        &mut Vec::new(),
        &mut sequences,
    );

    let mut by_effect = OrderedMacros::new();
    let mut remember = |steps: Vec<i32>, tail: [i32; 2]| {
        let Some((edges, corners)) = run_macro(&steps, tail) else {
            return;
        };
        let cost = (steps.len() / 2) as u32;
        let key = effect_key(&edges, &corners);
        if by_effect.get(&key).is_some_and(|known| known.cost <= cost) {
            return;
        }
        let keeps_layers = edges[..4].iter().all(|&p| p < 4) && corners[..4].iter().all(|&p| p < 4);
        by_effect.set(
            key,
            Macro {
                steps,
                tail,
                edges,
                corners,
                cost,
                keeps_layers,
            },
        );
    };
    let mut add_run = |sequence: Vec<i32>| {
        let (mut top, mut bottom) = (TOP_BASE, BOTTOM_BASE);
        for step in sequence.chunks(2) {
            (top, bottom) = slice_masks(rotate_mask(top, step[0]), rotate_mask(bottom, step[1]));
        }
        let align_top = (0..3).find(|&turn| rotate_mask(top, turn) == TOP_BASE);
        let align_bottom = (0..3).find(|&turn| rotate_mask(bottom, turn) == BOTTOM_BASE);
        let (Some(align_top), Some(align_bottom)) = (align_top, align_bottom) else {
            return;
        };
        let tail = [align_top, align_bottom];
        // Chuỗi ngược: bỏ bước căn, rồi đi ngược từng lát cắt về đầu.
        let mut reverse = vec![-tail[0], -tail[1]];
        let mut index = sequence.len() - 2;
        while index >= 2 {
            reverse.extend([-sequence[index], -sequence[index + 1]]);
            index -= 2;
        }
        let reverse_tail = [-sequence[0], -sequence[1]];
        remember(sequence, tail);
        remember(reverse, reverse_tail);
    };
    for sequence in sequences {
        add_run(sequence);
    }
    for run in &PARITY_RUNS {
        add_run(run.to_vec());
    }
    reduce_by_turns(by_effect.list)
}

// ---------------------------------------------------------------------------
// Pha 3: hoán vị giữ mọi mảnh trong tầng của nó.

/// Hạng theo thứ tự từ điển của hoán vị 4 phần tử, như `PERMUTATIONS_4` trong bản TypeScript.
fn rank4(values: [u8; 4]) -> Option<usize> {
    let mut seen = [false; 4];
    let mut rank = 0;
    for (i, &value) in values.iter().enumerate() {
        if value >= 4 || seen[value as usize] {
            return None;
        }
        let smaller_unused = (0..value).filter(|&v| !seen[v as usize]).count();
        rank = rank * (4 - i) + smaller_unused;
        seen[value as usize] = true;
    }
    Some(rank)
}

fn unrank4(mut rank: usize) -> [u8; 4] {
    let mut pool = vec![0u8, 1, 2, 3];
    let mut out = [0u8; 4];
    for (i, slot) in out.iter_mut().enumerate() {
        let block = [6, 2, 1, 1][i];
        *slot = pool.remove(rank / block);
        rank %= block;
    }
    out
}

fn arrangement_index(arrangement: &Pairs) -> Option<usize> {
    let top = rank4([
        arrangement[0],
        arrangement[1],
        arrangement[2],
        arrangement[3],
    ])?;
    let bottom = rank4(std::array::from_fn(|i| arrangement[4 + i].wrapping_sub(4)))?;
    Some(top * 24 + bottom)
}

fn arrangement_of(index: usize) -> Pairs {
    let top = unrank4(index / 24);
    let bottom = unrank4(index % 24);
    std::array::from_fn(|i| if i < 4 { top[i] } else { bottom[i - 4] + 4 })
}

fn sign_of(permutation: &[u8]) -> u8 {
    let mut inversions = 0u32;
    for i in 0..permutation.len() {
        for j in i + 1..permutation.len() {
            if permutation[i] > permutation[j] {
                inversions += 1;
            }
        }
    }
    (inversions & 1) as u8
}

fn state_index(edges: usize, corners: usize, parity: usize) -> usize {
    (edges * ARRANGEMENTS + corners) * 2 + parity
}

struct LayerGenerator {
    edges: Vec<u16>,
    corners: Vec<u16>,
    cost: u32,
    macro_index: usize,
}

struct LayerTable {
    distance: Vec<u8>,
    generators: Vec<LayerGenerator>,
    reachable: Vec<u8>,
}

fn transitions(source: &Pairs) -> Vec<u16> {
    (0..ARRANGEMENTS)
        .map(|index| {
            arrangement_index(&apply_positions(&arrangement_of(index), source))
                .expect("macro giữ mảnh trong tầng") as u16
        })
        .collect()
}

/// BFS theo bucket (Dial): xoay tầng tốn 0, macro tốn số lát cắt của nó.
fn bucket_search(
    starts: impl IntoIterator<Item = usize>,
    size: usize,
    mut expand: impl FnMut(usize, &mut dyn FnMut(usize, u32)),
) -> Vec<u8> {
    let mut distance = vec![UNSEEN; size];
    let mut buckets: Vec<Vec<usize>> = vec![Vec::new()];
    for start in starts {
        distance[start] = 0;
        buckets[0].push(start);
    }
    let mut level = 0;
    while level < buckets.len() {
        let mut at = 0;
        while at < buckets[level].len() {
            let node = buckets[level][at];
            at += 1;
            if distance[node] as usize != level {
                continue;
            }
            expand(node, &mut |next, cost| {
                let total = level + cost as usize;
                if (distance[next] as usize) > total {
                    distance[next] = total as u8;
                    if buckets.len() <= total {
                        buckets.resize_with(total + 1, Vec::new);
                    }
                    buckets[total].push(next);
                }
            });
        }
        level += 1;
    }
    distance
}

fn layer_distances(macros: &[Macro]) -> LayerTable {
    let mut cache: HashMap<Pairs, Vec<u16>> = HashMap::new();
    let mut table_for = |source: &Pairs| {
        cache
            .entry(*source)
            .or_insert_with(|| transitions(source))
            .clone()
    };
    let generators: Vec<LayerGenerator> = macros
        .iter()
        .enumerate()
        .filter(|(_, m)| m.keeps_layers)
        .map(|(macro_index, m)| LayerGenerator {
            edges: table_for(&m.edges),
            corners: table_for(&m.corners),
            cost: m.cost,
            macro_index,
        })
        .collect();
    let turns = [table_for(&TOP_TURN), table_for(&BOTTOM_TURN)];
    let solved = arrangement_index(&IDENTITY_8).expect("đã giải");
    let distance = bucket_search(
        [state_index(solved, solved, 0)],
        ARRANGEMENTS * ARRANGEMENTS * 2,
        |state, push| {
            let parity = state & 1;
            let corners = (state >> 1) % ARRANGEMENTS;
            let edges = (state >> 1) / ARRANGEMENTS;
            for turn in &turns {
                push(
                    state_index(turn[edges] as usize, turn[corners] as usize, parity),
                    0,
                );
            }
            for generator in &generators {
                push(
                    state_index(
                        generator.edges[edges] as usize,
                        generator.corners[corners] as usize,
                        parity ^ (generator.cost & 1) as usize,
                    ),
                    generator.cost,
                );
            }
        },
    );
    let signs: Vec<u8> = (0..ARRANGEMENTS)
        .map(|index| sign_of(&arrangement_of(index)))
        .collect();
    let mut seen = [false; 8];
    let mut reachable = Vec::new();
    for (state, &value) in distance.iter().enumerate() {
        if value == UNSEEN {
            continue;
        }
        let rest = state >> 1;
        let code =
            signs[rest / ARRANGEMENTS] * 4 + signs[rest % ARRANGEMENTS] * 2 + (state & 1) as u8;
        if !seen[code as usize] {
            seen[code as usize] = true;
            reachable.push(code);
        }
    }
    LayerTable {
        distance,
        generators,
        reachable,
    }
}

// ---------------------------------------------------------------------------
// Pha 2: vị trí các mảnh tầng trên, kèm lớp dấu và độ chẵn lẻ lát cắt mà pha 3 giải được.

fn mask_node(
    edge_mask: u32,
    corner_mask: u32,
    edge_sign: u8,
    corner_sign: u8,
    parity: u8,
) -> usize {
    (edge_mask
        | (corner_mask << 8)
        | (u32::from(edge_sign) << 16)
        | (u32::from(corner_sign) << 17)
        | (u32::from(parity) << 18)) as usize
}

fn mask_after(mask: u32, source: &Pairs) -> u32 {
    (0..8)
        .filter(|&position| mask & (1 << source[position]) != 0)
        .fold(0, |next, position| next | (1 << position))
}

fn separate_distances(macros: &[Macro], reachable: &[u8]) -> Vec<u8> {
    let signs: Vec<(u8, u8)> = macros
        .iter()
        .map(|m| (sign_of(&m.edges), sign_of(&m.corners)))
        .collect();
    let starts = reachable
        .iter()
        .map(|&code| mask_node(0x0f, 0x0f, code >> 2, (code >> 1) & 1, code & 1));
    bucket_search(starts, 1 << 19, |node, push| {
        let node = node as u32;
        let edge_mask = node & 0xff;
        let corner_mask = (node >> 8) & 0xff;
        let edge_sign = ((node >> 16) & 1) as u8;
        let corner_sign = ((node >> 17) & 1) as u8;
        let parity = ((node >> 18) & 1) as u8;
        for turn in [&TOP_TURN, &BOTTOM_TURN] {
            push(
                mask_node(
                    mask_after(edge_mask, turn),
                    mask_after(corner_mask, turn),
                    edge_sign ^ 1,
                    corner_sign ^ 1,
                    parity,
                ),
                0,
            );
        }
        for (m, &(macro_edge_sign, macro_corner_sign)) in macros.iter().zip(&signs) {
            push(
                mask_node(
                    mask_after(edge_mask, &m.edges),
                    mask_after(corner_mask, &m.corners),
                    edge_sign ^ macro_edge_sign,
                    corner_sign ^ macro_corner_sign,
                    parity ^ (m.cost & 1) as u8,
                ),
                m.cost,
            );
        }
    })
}

struct Tables {
    shape: Vec<u8>,
    macros: Vec<Macro>,
    layer: LayerTable,
    separate: Vec<u8>,
}

fn tables() -> &'static Tables {
    static TABLES: OnceLock<Tables> = OnceLock::new();
    TABLES.get_or_init(|| {
        let shape = shape_distances();
        let macros = find_macros(&shape);
        let layer = layer_distances(&macros);
        let separate = separate_distances(&macros, &layer.reachable);
        Tables {
            shape,
            macros,
            layer,
            separate,
        }
    })
}

// ---------------------------------------------------------------------------
// Đổi kết quả tra bảng thành nước đi.

struct MoveWriter {
    pending_top: i32,
    pending_bottom: i32,
    tokens: Vec<(usize, usize, bool)>,
    phases: Vec<(&'static str, usize)>,
    state: State,
    slices: u32,
}

fn normalize_turn(value: usize) -> i32 {
    if value > 6 {
        value as i32 - 12
    } else {
        value as i32
    }
}

impl MoveWriter {
    fn new(state: State) -> Self {
        MoveWriter {
            pending_top: 0,
            pending_bottom: 0,
            tokens: Vec::new(),
            phases: Vec::new(),
            state,
            slices: 0,
        }
    }

    fn turn(&mut self, top: i32, bottom: i32) {
        self.pending_top += top;
        self.pending_bottom += bottom;
        self.state = turn_layers(&self.state, top, bottom);
    }

    fn slice(&mut self) {
        self.tokens
            .push((mod12(self.pending_top), mod12(self.pending_bottom), true));
        self.pending_top = 0;
        self.pending_bottom = 0;
        self.state = slice_state(&self.state);
        self.slices += 1;
    }

    fn end_phase(&mut self, name: &'static str) {
        self.phases.push((name, self.tokens.len()));
    }

    fn finish(mut self) -> Vec<SquareOnePhase> {
        let (top, bottom) = (mod12(self.pending_top), mod12(self.pending_bottom));
        if top != 0 || bottom != 0 {
            self.tokens.push((top, bottom, false));
        }
        if let Some(last) = self.phases.last_mut() {
            last.1 = self.tokens.len();
        }
        let mut start = 0;
        self.phases
            .iter()
            .map(|&(name, end)| {
                let moves = self.tokens[start..end]
                    .iter()
                    .map(|&(top, bottom, slice)| {
                        format!(
                            "({},{}){}",
                            normalize_turn(top),
                            normalize_turn(bottom),
                            if slice { "/" } else { "" }
                        )
                    })
                    .collect();
                start = end;
                SquareOnePhase {
                    name: name.to_string(),
                    moves,
                }
            })
            .collect()
    }

    fn pairs(&self) -> Result<(Pairs, Pairs), SquareOneError> {
        pair_arrays(&self.state).ok_or(SquareOneError::Unavailable("pairs"))
    }

    fn play_macro(&mut self, m: &Macro, extra_top: i32, extra_bottom: i32) {
        self.turn(extra_top * 3, extra_bottom * 3);
        for step in m.steps.chunks(2) {
            self.turn(step[0], step[1]);
            self.slice();
        }
        self.turn(m.tail[0], m.tail[1]);
    }
}

fn turn_size(top: i32, bottom: i32) -> i32 {
    let size = |turn: i32| if turn > 6 { turn - 12 } else { turn }.abs();
    size(top) + size(bottom)
}

fn turn_pairs(arrangement: &Pairs, top: i32, bottom: i32) -> Pairs {
    let mut current = *arrangement;
    for _ in 0..top {
        current = apply_positions(&current, &TOP_TURN);
    }
    for _ in 0..bottom {
        current = apply_positions(&current, &BOTTOM_TURN);
    }
    current
}

fn solve_shape(writer: &mut MoveWriter, distance: &[u8]) -> Result<(), SquareOneError> {
    loop {
        let top = layer_mask(&writer.state, 0);
        let bottom = layer_mask(&writer.state, 1);
        let current = distance[shape_key(top, bottom)];
        if current == UNSEEN {
            return Err(SquareOneError::Unavailable("shape"));
        }
        if current == 0 {
            return Ok(());
        }
        let mut best = None;
        let mut best_size = i32::MAX;
        for a in 0..12 {
            for b in 0..12 {
                let turned_top = rotate_mask(top, a);
                let turned_bottom = rotate_mask(bottom, b);
                if !mask_allows_slice(turned_top) || !mask_allows_slice(turned_bottom) {
                    continue;
                }
                let (next_top, next_bottom) = slice_masks(turned_top, turned_bottom);
                if distance[shape_key(next_top, next_bottom)] != current - 1 {
                    continue;
                }
                let size = turn_size(a, b);
                if size < best_size {
                    best_size = size;
                    best = Some((a, b));
                }
            }
        }
        let (a, b) = best.ok_or(SquareOneError::Unavailable("shape"))?;
        writer.turn(a, b);
        writer.slice();
    }
}

fn align_cube(writer: &mut MoveWriter) -> Result<(), SquareOneError> {
    let top_mask = layer_mask(&writer.state, 0);
    let bottom_mask = layer_mask(&writer.state, 1);
    let top = (0..3).find(|&turn| rotate_mask(top_mask, turn) == TOP_BASE);
    let bottom = (0..3).find(|&turn| rotate_mask(bottom_mask, turn) == BOTTOM_BASE);
    match (top, bottom) {
        (Some(top), Some(bottom)) => {
            writer.turn(top, bottom);
            Ok(())
        }
        _ => Err(SquareOneError::Unavailable("align")),
    }
}

fn separate_node(edges: &Pairs, corners: &Pairs, parity: u8) -> usize {
    let top_mask = |arrangement: &Pairs| {
        (0..8)
            .filter(|&position| arrangement[position] < 4)
            .fold(0u32, |mask, position| mask | (1 << position))
    };
    mask_node(
        top_mask(edges),
        top_mask(corners),
        sign_of(edges),
        sign_of(corners),
        parity,
    )
}

fn solve_separation(
    writer: &mut MoveWriter,
    tables: &Tables,
    parity: u8,
) -> Result<u8, SquareOneError> {
    let distance = &tables.separate;
    let mut remaining = parity;
    loop {
        let (edges, corners) = writer.pairs()?;
        let current = distance[separate_node(&edges, &corners, remaining)];
        if current == UNSEEN {
            return Err(SquareOneError::Unavailable("separate"));
        }
        if current == 0 {
            return Ok(remaining);
        }
        let mut best: Option<(usize, i32, i32)> = None;
        let mut best_size = i32::MAX;
        for top in 0..4 {
            for bottom in 0..4 {
                let turned_edges = turn_pairs(&edges, top, bottom);
                let turned_corners = turn_pairs(&corners, top, bottom);
                for (index, m) in tables.macros.iter().enumerate() {
                    let next = separate_node(
                        &apply_positions(&turned_edges, &m.edges),
                        &apply_positions(&turned_corners, &m.corners),
                        remaining ^ (m.cost & 1) as u8,
                    );
                    if u32::from(distance[next]) + m.cost != u32::from(current) {
                        continue;
                    }
                    let size = top + bottom;
                    if size < best_size {
                        best_size = size;
                        best = Some((index, top, bottom));
                    }
                }
            }
        }
        let (index, top, bottom) = best.ok_or(SquareOneError::Unavailable("separate"))?;
        let m = &tables.macros[index];
        writer.play_macro(m, top, bottom);
        remaining ^= (m.cost & 1) as u8;
    }
}

fn solve_layers(
    writer: &mut MoveWriter,
    tables: &Tables,
    parity: u8,
) -> Result<(), SquareOneError> {
    let LayerTable {
        distance,
        generators,
        ..
    } = &tables.layer;
    let unavailable = SquareOneError::Unavailable("permute");
    let solved = arrangement_index(&IDENTITY_8).ok_or(unavailable)?;
    let mut remaining = parity;
    loop {
        let (edges, corners) = writer.pairs()?;
        let current = distance[state_index(
            arrangement_index(&edges).ok_or(unavailable)?,
            arrangement_index(&corners).ok_or(unavailable)?,
            remaining as usize,
        )];
        if current == UNSEEN {
            return Err(unavailable);
        }
        // (generator, trên, dưới); generator `None` là chỉ còn xoay tầng.
        let mut best: Option<(Option<usize>, i32, i32)> = None;
        let mut best_size = i32::MAX;
        for top in 0..4 {
            for bottom in 0..4 {
                let edge_index =
                    arrangement_index(&turn_pairs(&edges, top, bottom)).ok_or(unavailable)?;
                let corner_index =
                    arrangement_index(&turn_pairs(&corners, top, bottom)).ok_or(unavailable)?;
                if current == 0 {
                    if edge_index == solved && corner_index == solved {
                        best = Some((None, top, bottom));
                        best_size = 0;
                    }
                    continue;
                }
                for (index, generator) in generators.iter().enumerate() {
                    let next = state_index(
                        generator.edges[edge_index] as usize,
                        generator.corners[corner_index] as usize,
                        (remaining ^ (generator.cost & 1) as u8) as usize,
                    );
                    if u32::from(distance[next]) + generator.cost != u32::from(current) {
                        continue;
                    }
                    let size = top + bottom;
                    if size < best_size {
                        best_size = size;
                        best = Some((Some(index), top, bottom));
                    }
                }
            }
        }
        match best.ok_or(unavailable)? {
            (None, top, bottom) => {
                writer.turn(top * 3, bottom * 3);
                return Ok(());
            }
            (Some(index), top, bottom) => {
                let generator = &generators[index];
                writer.play_macro(&tables.macros[generator.macro_index], top, bottom);
                remaining ^= (generator.cost & 1) as u8;
            }
        }
    }
}

/// Giải một trạng thái (mảng wedge của cubing). `equator_flipped` là tầng giữa đang bị lật,
/// khi đó cần số lẻ lát cắt.
pub fn solve(state: &[u8], equator_flipped: bool) -> Result<SquareOneSolution, SquareOneError> {
    let state = parse_state(state)?;
    let tables = tables();
    let mut writer = MoveWriter::new(state);
    solve_shape(&mut writer, &tables.shape)?;
    align_cube(&mut writer)?;
    writer.end_phase("Cube Shape");
    let parity = ((u32::from(equator_flipped) + writer.slices) & 1) as u8;
    let remaining = solve_separation(&mut writer, tables, parity)?;
    writer.end_phase("Separate Layers");
    solve_layers(&mut writer, tables, remaining)?;
    writer.end_phase("Permute");
    if writer.state != solved_state() {
        return Err(SquareOneError::Unavailable("verify"));
    }
    Ok(SquareOneSolution {
        phases: writer.finish(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn apply_moves(mut state: State, moves: &[String]) -> State {
        for text in moves {
            let inner = text.trim_end_matches('/');
            let (top, bottom) = inner[1..inner.len() - 1]
                .split_once(',')
                .expect("dạng (a,b)");
            state = turn_layers(&state, top.parse().unwrap(), bottom.parse().unwrap());
            if text.ends_with('/') {
                assert!(
                    mask_allows_slice(layer_mask(&state, 0))
                        && mask_allows_slice(layer_mask(&state, 1)),
                    "lát cắt cắt qua góc ở {text}"
                );
                state = slice_state(&state);
            }
        }
        state
    }

    /// Đi ngẫu nhiên `length` lát cắt hợp lệ từ trạng thái đã giải.
    fn random_walk(length: usize, seed: u32) -> (State, bool) {
        let mut value = seed;
        let mut next = || {
            value = value.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            (value >> 8) as i32
        };
        let mut state = solved_state();
        let mut slices = 0;
        while slices < length {
            let turned = turn_layers(&state, next() % 12, next() % 12);
            if !mask_allows_slice(layer_mask(&turned, 0))
                || !mask_allows_slice(layer_mask(&turned, 1))
            {
                continue;
            }
            state = slice_state(&turned);
            slices += 1;
        }
        (state, length % 2 == 1)
    }

    #[test]
    fn tables_cover_every_shape_and_layer_state() {
        let tables = tables();
        let shapes: Vec<u8> = tables
            .shape
            .iter()
            .copied()
            .filter(|&d| d != UNSEEN)
            .collect();
        assert_eq!(shapes.len(), 19_305);
        assert_eq!(shapes.iter().max(), Some(&7));
        assert!(tables.layer.distance.iter().all(|&d| d != UNSEEN));
        assert!(tables.macros.iter().any(|m| m.cost == 7));
    }

    #[test]
    fn solves_random_walks() {
        for seed in 0..200 {
            let (state, flipped) = random_walk(10 + (seed as usize % 15), seed);
            let solution = solve(&state, flipped).expect("giải được");
            let moves: Vec<String> = solution
                .phases
                .iter()
                .flat_map(|p| p.moves.clone())
                .collect();
            assert_eq!(apply_moves(state, &moves), solved_state(), "seed {seed}");
            let slices = moves.iter().filter(|m| m.ends_with('/')).count();
            assert_eq!(
                slices % 2 == 1,
                flipped,
                "độ chẵn lẻ tầng giữa, seed {seed}"
            );
            let names: Vec<&str> = solution.phases.iter().map(|p| p.name.as_str()).collect();
            assert_eq!(names, ["Cube Shape", "Separate Layers", "Permute"]);
        }
    }

    #[test]
    fn solved_state_needs_no_moves() {
        let solution = solve(&solved_state(), false).unwrap();
        assert!(solution.phases.iter().all(|p| p.moves.is_empty()));
    }

    #[test]
    fn rejects_bad_states() {
        assert_eq!(
            solve(&[0; 3], false),
            Err(SquareOneError::InvalidState("length"))
        );
        let mut repeated = solved_state();
        repeated[1] = 0;
        assert_eq!(
            solve(&repeated, false),
            Err(SquareOneError::InvalidState("wedges"))
        );
        let mut split = solved_state();
        split.swap(1, 2);
        assert_eq!(
            solve(&split, false),
            Err(SquareOneError::InvalidState("corner"))
        );
    }

    /// `PARITY_RUNS` phải trùng với `squareOneParity.ts` (sinh bởi scripts/square-one-parity-runs.ts).
    #[test]
    fn parity_runs_match_typescript() {
        let source =
            include_str!("../../../../client/src/features/puzzle-solver/lib/squareOneParity.ts");
        let runs: Vec<Vec<i32>> = source
            .lines()
            .filter_map(|line| line.trim().strip_prefix('['))
            .filter_map(|line| line.trim_end_matches(',').strip_suffix(']'))
            .map(|row| row.split(',').map(|n| n.trim().parse().unwrap()).collect())
            .collect();
        let ours: Vec<Vec<i32>> = PARITY_RUNS.iter().map(|run| run.to_vec()).collect();
        assert_eq!(runs, ours);
    }

    #[test]
    fn rank_round_trips() {
        for index in 0..ARRANGEMENTS {
            assert_eq!(arrangement_index(&arrangement_of(index)), Some(index));
        }
        assert_eq!(arrangement_of(0), IDENTITY_8);
        assert_eq!(arrangement_index(&[4, 1, 2, 3, 0, 5, 6, 7]), None);
    }
}
