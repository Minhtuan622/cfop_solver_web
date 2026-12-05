//! Bộ giải 4×4 Reduction, Yau và Hoya, port từ `fourByFourReduction.ts` và `fourByFourYauHoya.ts`.
//!
//! Center và cạnh được ghép bằng macro "chuẩn bị T, commutator, hoàn nguyên T⁻¹", chọn tham lam macro làm tăng
//! nhiều nhất số mảnh đúng (hoà thì chuỗi chuẩn bị ngắn hơn). Thứ tự duyệt giữ đúng như bản TypeScript (thứ tự
//! BFS thay cho thứ tự chèn của `Map`) nên cùng đầu vào cho cùng lời giải. Khác bản TS: điểm của một macro ứng
//! viên chỉ tính lại ở các khe nó đụng tới, thay vì đếm lại cả khối.

use std::cell::RefCell;
use std::rc::Rc;

use crate::lbl;
use crate::macros::{FOUR_CENTER_MACROS, FOUR_EDGE_MACROS};
use crate::nxn::{move_perm, parse_moves, sticker_positions, FACE_LETTERS};
use crate::ops::{invert_tokens, simplify_tokens, tokens};
use crate::solver::map_cfop_phases;
use crate::three::{three_by_three_parity, three_by_three_to_big_moves};
use crate::{Error, Phase, Solution, ThreeSolver};

pub const SIZE: usize = 96;
pub type State = [u8; SIZE];
pub type Perm = [u8; SIZE];

const D: u8 = 3;
const U: u8 = 0;
const R: u8 = 1;
const F: u8 = 2;
const L: u8 = 4;
const B: u8 = 5;
const CROSS_SLOT_ORDER: [u8; 4] = [F, R, L, B];
const NONE: u8 = u8::MAX;
const ROOT: u32 = u32::MAX;

pub fn unsolvable() -> Error {
    Error::Unsolvable("Không giải được trạng thái 4×4 này.".into())
}

pub(crate) fn face_index_of(sticker: usize) -> u8 {
    (sticker / 16) as u8
}

// --- Hoán vị ---------------------------------------------------------------------------------------------

thread_local! {
    static PERMS: RefCell<Vec<(String, Perm)>> = const { RefCell::new(Vec::new()) };
}

pub fn perm_of(token: &str) -> Result<Perm, Error> {
    PERMS.with(|cache| {
        if let Some((_, perm)) = cache.borrow().iter().find(|(k, _)| k == token) {
            return Ok(*perm);
        }
        let found = move_perm(4, token)
            .ok_or_else(|| Error::Invalid(format!("Nước đi không hợp lệ: {token}")))?;
        let mut perm = [0u8; SIZE];
        for (i, &d) in found.iter().enumerate() {
            perm[i] = d as u8;
        }
        cache.borrow_mut().push((token.to_owned(), perm));
        Ok(perm)
    })
}

pub fn apply_perm(state: &State, perm: &Perm) -> State {
    let mut out = [0u8; SIZE];
    for i in 0..SIZE {
        out[perm[i] as usize] = state[i];
    }
    out
}

pub fn apply_tokens(state: &State, moves: &[String]) -> Result<State, Error> {
    let mut current = *state;
    for token in moves {
        current = apply_perm(&current, &perm_of(token)?);
    }
    Ok(current)
}

pub fn identity() -> Perm {
    std::array::from_fn(|i| i as u8)
}

pub fn compose_tokens(moves: &[String]) -> Result<Perm, Error> {
    let mut total = identity();
    for token in moves {
        let perm = perm_of(token)?;
        for value in total.iter_mut() {
            *value = perm[*value as usize];
        }
    }
    Ok(total)
}

pub fn inverse_of(perm: &Perm) -> Perm {
    let mut inverse = [0u8; SIZE];
    for i in 0..SIZE {
        inverse[perm[i] as usize] = i as u8;
    }
    inverse
}

pub fn to_state(facelets: &str) -> Result<State, Error> {
    let bytes = facelets.as_bytes();
    if bytes.len() != SIZE {
        return Err(unsolvable());
    }
    let mut state = [0u8; SIZE];
    for (i, &letter) in bytes.iter().enumerate() {
        state[i] = FACE_LETTERS
            .iter()
            .position(|&l| l == letter)
            .ok_or_else(unsolvable)? as u8;
    }
    Ok(state)
}

pub fn solved() -> State {
    std::array::from_fn(face_index_of)
}

pub fn state_from_scramble(scramble: &str) -> Result<State, Error> {
    let moves = parse_moves(scramble);
    if moves.is_empty() {
        return Err(Error::Invalid("Scramble 4×4 không hợp lệ.".into()));
    }
    apply_tokens(&solved(), &moves)
}

// --- Hình học ---------------------------------------------------------------------------------------------

#[derive(Clone, Copy)]
pub struct Wing {
    pub stickers: [u8; 2],
}

impl Wing {
    pub fn by_face(&self, face: u8) -> u8 {
        if face_index_of(self.stickers[0] as usize) == face {
            self.stickers[0]
        } else {
            self.stickers[1]
        }
    }
}

pub struct Slot {
    pub faces: [u8; 2],
    pub a: Wing,
    pub b: Wing,
}

pub struct Geometry {
    pub center_stickers: Vec<u8>,
    center_index: [i16; SIZE],
    /// Góc: (mặt đã sắp xếp, nhãn dán theo thứ tự nhóm).
    corner_cubies: Vec<([u8; 3], [u8; 3])>,
    pub wing_partner: [i16; SIZE],
    is_wing: [bool; SIZE],
    pub slots: Vec<Slot>,
    slot_stickers: [[u8; 4]; 12],
    slot_of: [u8; SIZE],
    anchor: [u8; 3],
    anchor_dlb: [u8; 3],
}

/// Nhóm nhãn dán theo vị trí khối con, theo thứ tự gặp lần đầu (như `Map` trong bản TS).
pub fn sticker_groups() -> Vec<Vec<u8>> {
    let positions = sticker_positions(4);
    let mut keys: Vec<[i32; 3]> = Vec::new();
    let mut groups: Vec<Vec<u8>> = Vec::new();
    for (sticker, position) in positions.iter().enumerate() {
        match keys.iter().position(|k| k == position) {
            Some(i) => groups[i].push(sticker as u8),
            None => {
                keys.push(*position);
                groups.push(vec![sticker as u8]);
            }
        }
    }
    groups
}

fn sorted_faces<const K: usize>(stickers: [u8; K]) -> [u8; K] {
    let mut faces = stickers.map(|s| face_index_of(s as usize));
    crate::sort_by(&mut faces, |a, b| a < b);
    faces
}

impl Geometry {
    fn build() -> Geometry {
        let mut center_stickers = Vec::new();
        let mut center_index = [-1i16; SIZE];
        let mut corner_cubies = Vec::new();
        let mut wing_partner = [-1i16; SIZE];
        let mut is_wing = [false; SIZE];
        let mut wing_slots: Vec<([u8; 2], Vec<Wing>)> = Vec::new();
        for stickers in sticker_groups() {
            match stickers.len() {
                1 => {
                    center_index[stickers[0] as usize] = center_stickers.len() as i16;
                    center_stickers.push(stickers[0]);
                }
                3 => {
                    let cubie = [stickers[0], stickers[1], stickers[2]];
                    corner_cubies.push((sorted_faces(cubie), cubie));
                }
                _ => {
                    let pair = [stickers[0], stickers[1]];
                    wing_partner[pair[0] as usize] = pair[1] as i16;
                    wing_partner[pair[1] as usize] = pair[0] as i16;
                    is_wing[pair[0] as usize] = true;
                    is_wing[pair[1] as usize] = true;
                    let key = sorted_faces(pair);
                    let wing = Wing { stickers: pair };
                    match wing_slots.iter_mut().find(|(k, _)| *k == key) {
                        Some((_, list)) => list.push(wing),
                        None => wing_slots.push((key, vec![wing])),
                    }
                }
            }
        }
        let slots: Vec<Slot> = wing_slots
            .into_iter()
            .map(|(_, wings)| {
                let a = wings[0];
                Slot {
                    faces: a.stickers.map(|s| face_index_of(s as usize)),
                    a,
                    b: wings[1],
                }
            })
            .collect();
        let mut slot_stickers = [[0u8; 4]; 12];
        let mut slot_of = [NONE; SIZE];
        for (i, slot) in slots.iter().enumerate() {
            slot_stickers[i] = [
                slot.a.by_face(slot.faces[0]),
                slot.b.by_face(slot.faces[0]),
                slot.a.by_face(slot.faces[1]),
                slot.b.by_face(slot.faces[1]),
            ];
            for &s in &slot_stickers[i] {
                slot_of[s as usize] = i as u8;
            }
        }
        let anchor = corner_cubies
            .iter()
            .find(|(faces, _)| *faces == [3, 4, 5])
            .map(|(_, s)| *s)
            .expect("góc DLB");
        let anchor_sticker = |face: u8| {
            *anchor
                .iter()
                .find(|&&s| face_index_of(s as usize) == face)
                .expect("nhãn dán góc DLB")
        };
        let anchor_dlb = [anchor_sticker(3), anchor_sticker(4), anchor_sticker(5)];
        Geometry {
            center_stickers,
            center_index,
            corner_cubies,
            wing_partner,
            is_wing,
            slots,
            slot_stickers,
            slot_of,
            anchor,
            anchor_dlb,
        }
    }

    fn center_target(&self, i: usize) -> u8 {
        face_index_of(self.center_stickers[i] as usize)
    }

    pub fn keeps_centers(&self, perm: &Perm) -> bool {
        self.center_stickers.iter().all(|&s| {
            let target = perm[s as usize] as usize;
            face_index_of(target) == face_index_of(s as usize) && self.center_index[target] >= 0
        })
    }

    fn keeps_anchor(&self, perm: &Perm) -> bool {
        self.anchor.iter().all(|&s| perm[s as usize] == s)
    }

    fn slot_paired(&self, state: &State, slot: usize) -> bool {
        let [a, b, c, d] = self.slot_stickers[slot].map(|s| state[s as usize]);
        a == b && c == d
    }

    pub fn pair_count(&self, state: &State) -> usize {
        (0..12).filter(|&s| self.slot_paired(state, s)).count()
    }

    fn anchor_solved(&self, state: &State) -> bool {
        state[self.anchor_dlb[0] as usize] == 3
            && state[self.anchor_dlb[1] as usize] == 4
            && state[self.anchor_dlb[2] as usize] == 5
    }

    fn slot_with(&self, f1: u8, f2: u8) -> &Slot {
        self.slots
            .iter()
            .find(|s| s.faces.contains(&f1) && s.faces.contains(&f2))
            .expect("khe cạnh")
    }
}

thread_local! {
    static GEOMETRY: Rc<Geometry> = Rc::new(Geometry::build());
}

pub fn geometry() -> Rc<Geometry> {
    GEOMETRY.with(Rc::clone)
}

// --- Bộ nước chuẩn bị và BFS trên bộ ba -----------------------------------------------------------------

fn setup_moves() -> Vec<String> {
    let mut out = Vec::new();
    for side in ["R", "U", "F"] {
        for suffix in ["", "'", "2"] {
            out.push(format!("{side}{suffix}"));
        }
    }
    for side in ["R", "U", "F"] {
        for suffix in ["", "'", "2"] {
            out.push(format!("2{side}{suffix}"));
            out.push(format!("3{side}{suffix}"));
            out.push(format!("{side}w{suffix}"));
        }
    }
    out
}

thread_local! {
    static SETUP_MOVES: Rc<Vec<String>> = Rc::new(setup_moves());
}

#[derive(Clone, Copy)]
pub struct Node {
    pub triple: [u8; 3],
    parent: u32,
    via: u8,
    pub depth: u16,
}

/// BFS từ bộ ba gốc qua các ánh xạ ngược của nước chuẩn bị; trả về các nút theo thứ tự thăm.
pub fn bfs_triples(root: [u8; 3], inverses: &[Vec<u8>], domain: usize) -> Vec<Node> {
    let key = |t: [u8; 3]| (t[0] as usize * domain + t[1] as usize) * domain + t[2] as usize;
    let mut seen = vec![0u64; (domain * domain * domain).div_ceil(64)];
    let mark = |seen: &mut Vec<u64>, k: usize| {
        let fresh = seen[k / 64] & (1 << (k % 64)) == 0;
        seen[k / 64] |= 1 << (k % 64);
        fresh
    };
    mark(&mut seen, key(root));
    let mut nodes = vec![Node {
        triple: root,
        parent: ROOT,
        via: 0,
        depth: 0,
    }];
    let mut start = 0;
    while start < nodes.len() {
        let end = nodes.len();
        for from in start..end {
            let t = nodes[from].triple;
            let depth = nodes[from].depth + 1;
            for (index, inverse) in inverses.iter().enumerate() {
                let next = t.map(|v| inverse[v as usize]);
                if !mark(&mut seen, key(next)) {
                    continue;
                }
                nodes.push(Node {
                    triple: next,
                    parent: from as u32,
                    via: index as u8,
                    depth,
                });
            }
        }
        start = end;
    }
    nodes
}

pub fn setup_tokens(nodes: &[Node], index: usize, moves: &[String]) -> Vec<String> {
    let mut out = Vec::new();
    let mut at = index;
    while nodes[at].parent != ROOT {
        out.push(moves[nodes[at].via as usize].clone());
        at = nodes[at].parent as usize;
    }
    out
}

pub fn conjugate(setup: &[String], body: &[String]) -> Vec<String> {
    let mut all = setup.to_vec();
    all.extend(body.iter().cloned());
    all.extend(invert_tokens(setup));
    simplify_tokens(&all)
}

// --- Macro tâm -------------------------------------------------------------------------------------------

pub struct CenterCycle {
    pub tokens: Vec<String>,
    cycle: [u8; 3],
    pub nodes: Vec<Node>,
}

fn center_map(geo: &Geometry, perm: &Perm) -> Vec<u8> {
    geo.center_stickers
        .iter()
        .map(|&s| geo.center_index[perm[s as usize] as usize] as u8)
        .collect()
}

fn build_center_cycle(geo: &Geometry, source: &str) -> Result<Option<CenterCycle>, Error> {
    let moves = tokens(source);
    let map = center_map(geo, &compose_tokens(&moves)?);
    let moved: Vec<usize> = (0..map.len()).filter(|&i| map[i] as usize != i).collect();
    if moved.len() != 3 {
        return Ok(None);
    }
    let a = moved[0] as u8;
    let b = map[a as usize];
    let c = map[b as usize];
    if map[c as usize] != a {
        return Ok(None);
    }
    let setups = SETUP_MOVES.with(Rc::clone);
    let mut inverses = Vec::new();
    for mv in setups.iter() {
        inverses.push(center_map(geo, &inverse_of(&perm_of(mv)?)));
    }
    let nodes = bfs_triples([a, b, c], &inverses, geo.center_stickers.len());
    Ok(Some(CenterCycle {
        tokens: moves,
        cycle: [a, b, c],
        nodes,
    }))
}

fn pick_center_cycles(geo: &Geometry, pure: bool) -> Result<Vec<CenterCycle>, Error> {
    let mut chosen: Vec<CenterCycle> = Vec::new();
    for source in FOUR_CENTER_MACROS {
        if pure {
            let perm = compose_tokens(&tokens(source))?;
            let only_centers = (0..SIZE).all(|s| perm[s] as usize == s || geo.center_index[s] >= 0);
            if !only_centers {
                continue;
            }
        }
        let Some(cycle) = build_center_cycle(geo, source)? else {
            continue;
        };
        if chosen.iter().any(|c| c.cycle == cycle.cycle) {
            continue;
        }
        chosen.push(cycle);
        if chosen.len() >= 4 {
            break;
        }
    }
    Ok(chosen)
}

type Cached<T> = RefCell<Option<Rc<T>>>;

thread_local! {
    static CENTER_CYCLES: Cached<Vec<CenterCycle>> = const { RefCell::new(None) };
    static PURE_CENTER_CYCLES: Cached<Vec<CenterCycle>> = const { RefCell::new(None) };
    static CYCLE_BASES: Cached<Vec<CycleBase>> = const { RefCell::new(None) };
    static PARITY_MACROS: Cached<Vec<ParityMacro>> = const { RefCell::new(None) };
}

fn cached<T>(
    key: &'static std::thread::LocalKey<Cached<T>>,
    build: impl FnOnce() -> Result<T, Error>,
) -> Result<Rc<T>, Error> {
    if let Some(value) = key.with(|c| c.borrow().clone()) {
        return Ok(value);
    }
    let value = Rc::new(build()?);
    key.with(|c| *c.borrow_mut() = Some(value.clone()));
    Ok(value)
}

fn center_cycles(pure: bool) -> Result<Rc<Vec<CenterCycle>>, Error> {
    let geo = geometry();
    if pure {
        cached(&PURE_CENTER_CYCLES, || pick_center_cycles(&geo, true))
    } else {
        cached(&CENTER_CYCLES, || pick_center_cycles(&geo, false))
    }
}

/// Thứ tự ghép tâm: hai mặt đối diện trước, rồi lần lượt các mặt còn lại.
const CENTER_STAGES: [u8; 6] = [3, 0, 2, 5, 1, 4];

fn solve_centers(
    state: &State,
    moves: &mut Vec<String>,
    stages: &[u8],
    solved_before: &[u8],
    cycles: &[CenterCycle],
) -> Result<State, Error> {
    if cycles.is_empty() {
        return Err(unsolvable());
    }
    let geo = geometry();
    let setups = SETUP_MOVES.with(Rc::clone);
    let count = geo.center_stickers.len();
    let target: Vec<u8> = (0..count).map(|i| geo.center_target(i)).collect();
    let mut colors = vec![0u8; count];
    let mut weight = vec![0i32; count];
    let mut current = *state;
    let mut solved_faces: Vec<u8> = solved_before.to_vec();
    for &face in stages {
        for _ in 0..40 {
            let mut face_correct = 0;
            for i in 0..count {
                colors[i] = current[geo.center_stickers[i] as usize];
                weight[i] = if solved_faces.contains(&target[i]) {
                    1000
                } else if target[i] == face {
                    1
                } else {
                    0
                };
                if target[i] == face && colors[i] == target[i] {
                    face_correct += 1;
                }
            }
            if face_correct == 4 {
                break;
            }
            let score = |from: usize, to: usize| {
                if colors[from] == target[to] {
                    weight[to]
                } else {
                    0
                }
            };
            let mut best: Option<(usize, usize, i32, u16)> = None;
            for (ci, cycle) in cycles.iter().enumerate() {
                for (ni, node) in cycle.nodes.iter().enumerate() {
                    let [x, y, z] = node.triple.map(|v| v as usize);
                    let gain = score(x, y) - score(y, y) + score(y, z) - score(z, z) + score(z, x)
                        - score(x, x);
                    if gain <= 0 {
                        continue;
                    }
                    let cost = node.depth;
                    let better = match best {
                        None => true,
                        Some((_, _, g, c)) => gain > g || (gain == g && cost < c),
                    };
                    if better {
                        best = Some((ci, ni, gain, cost));
                    }
                }
            }
            let (ci, ni, _, _) = best.ok_or_else(unsolvable)?;
            let cycle = &cycles[ci];
            let setup = setup_tokens(&cycle.nodes, ni, &setups);
            let ops = conjugate(&setup, &cycle.tokens);
            current = apply_tokens(&current, &ops)?;
            moves.extend(ops);
        }
        solved_faces.push(face);
    }
    for i in 0..count {
        if solved_faces.contains(&target[i])
            && current[geo.center_stickers[i] as usize] != target[i]
        {
            return Err(unsolvable());
        }
    }
    Ok(current)
}

// --- Ghép cạnh ----------------------------------------------------------------------------------------------

pub struct CycleBase {
    pub tokens: Vec<String>,
    roots: [u8; 3],
    image_index: [u8; 6],
    pub nodes: Vec<Node>,
}

fn build_cycle_base(geo: &Geometry, source: &str) -> Result<Option<CycleBase>, Error> {
    let moves = tokens(source);
    let perm = compose_tokens(&moves)?;
    let moved: Vec<u8> = (0..SIZE)
        .filter(|&s| geo.is_wing[s] && perm[s] as usize != s)
        .map(|s| s as u8)
        .collect();
    if moved.len() != 6 || !geo.keeps_centers(&perm) {
        return Ok(None);
    }
    let mut wings: Vec<u8> = Vec::new();
    for &s in &moved {
        let root = s.min(geo.wing_partner[s as usize] as u8);
        if !wings.contains(&root) {
            wings.push(root);
        }
    }
    if wings.len() != 3 || !moved.iter().all(|&s| moved.contains(&perm[s as usize])) {
        return Ok(None);
    }
    crate::sort_by(&mut wings, |a, b| a < b);
    let roots = [wings[0], wings[1], wings[2]];
    let support: Vec<u8> = roots
        .iter()
        .flat_map(|&r| [r, geo.wing_partner[r as usize] as u8])
        .collect();
    let mut image_index = [0u8; 6];
    for i in 0..6 {
        match support.iter().position(|&s| s == perm[support[i] as usize]) {
            Some(p) => image_index[i] = p as u8,
            None => return Ok(None),
        }
    }
    let setups = SETUP_MOVES.with(Rc::clone);
    let mut inverses = Vec::new();
    for mv in setups.iter() {
        inverses.push(inverse_of(&perm_of(mv)?).to_vec());
    }
    let nodes = bfs_triples(roots, &inverses, SIZE);
    Ok(Some(CycleBase {
        tokens: moves,
        roots,
        image_index,
        nodes,
    }))
}

pub fn cycle_bases() -> Result<Rc<Vec<CycleBase>>, Error> {
    cached(&CYCLE_BASES, || {
        let geo = geometry();
        let mut chosen: Vec<CycleBase> = Vec::new();
        for source in FOUR_EDGE_MACROS {
            let Some(base) = build_cycle_base(&geo, source)? else {
                continue;
            };
            if chosen.iter().any(|b| b.roots == base.roots) {
                continue;
            }
            chosen.push(base);
            if chosen.len() >= 6 {
                break;
            }
        }
        Ok(chosen)
    })
}

pub const OLL_PARITY: &str = "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'";
pub const PLL_PARITY: &str = "R2 U2 2R2 U2 2R2 Uw2 2R2 2U2";

pub struct ParityMacro {
    pub tokens: Vec<String>,
    pub perm: Perm,
}

fn face_sequences() -> Vec<Vec<String>> {
    let turns: Vec<String> = ["R", "U", "F"]
        .iter()
        .flat_map(|side| ["", "'", "2"].map(|suffix| format!("{side}{suffix}")))
        .collect();
    let side = |t: &String| t.as_bytes()[0];
    let mut out: Vec<Vec<String>> = turns.iter().map(|t| vec![t.clone()]).collect();
    for first in &turns {
        for second in &turns {
            if side(second) != side(first) {
                out.push(vec![first.clone(), second.clone()]);
            }
        }
    }
    out
}

pub fn parity_macros() -> Result<Rc<Vec<ParityMacro>>, Error> {
    cached(&PARITY_MACROS, || {
        let geo = geometry();
        let mut setups = vec![Vec::new()];
        setups.extend(face_sequences());
        let mut macros: Vec<ParityMacro> = Vec::new();
        for base in [OLL_PARITY, PLL_PARITY] {
            let base = tokens(base);
            for setup in &setups {
                let moves = conjugate(setup, &base);
                let perm = compose_tokens(&moves)?;
                if perm == identity() || !geo.keeps_centers(&perm) || !geo.keeps_anchor(&perm) {
                    continue;
                }
                if macros.iter().any(|m| m.perm == perm) {
                    continue;
                }
                macros.push(ParityMacro {
                    tokens: moves,
                    perm,
                });
            }
        }
        crate::sort_by(&mut macros, |a, b| a.tokens.len() < b.tokens.len());
        Ok(macros)
    })
}

pub fn keeps_stickers(perm: &Perm, preserved: &[bool; SIZE]) -> bool {
    (0..SIZE).all(|s| !preserved[s] || perm[s] as usize == s)
}

/// Cách đánh điểm một macro wing ứng viên: số khe đã ghép, hoặc số nhãn dán đúng màu đích.
enum Score<'a> {
    Pairs,
    Targets(&'a [u8; SIZE]),
}

impl Score<'_> {
    fn total(&self, geo: &Geometry, state: &State) -> usize {
        match self {
            Score::Pairs => geo.pair_count(state),
            Score::Targets(t) => (0..SIZE)
                .filter(|&s| t[s] != NONE && state[s] == t[s])
                .count(),
        }
    }
}

/// Macro wing tốt nhất (tăng điểm nhiều nhất, hoà thì chuỗi chuẩn bị ngắn hơn), không đụng `preserved`.
fn best_wing_cycle(
    geo: &Geometry,
    bases: &[CycleBase],
    current: &State,
    have: usize,
    preserved: &[bool; SIZE],
    score: &Score,
) -> Option<(usize, usize)> {
    let mut work = *current;
    let mut best: Option<(usize, usize, usize, u16)> = None;
    let mut destinations = [0u8; 6];
    let mut touched = [NONE; 6];
    for (bi, base) in bases.iter().enumerate() {
        for (ni, node) in base.nodes.iter().enumerate() {
            let [x, y, z] = node.triple;
            let sources = [
                x,
                geo.wing_partner[x as usize] as u8,
                y,
                geo.wing_partner[y as usize] as u8,
                z,
                geo.wing_partner[z as usize] as u8,
            ];
            if sources.iter().any(|&s| preserved[s as usize]) {
                continue;
            }
            for i in 0..6 {
                destinations[i] = sources[base.image_index[i] as usize];
            }
            let value = match score {
                Score::Pairs => {
                    let mut count = 0;
                    for i in 0..6 {
                        let slot = geo.slot_of[destinations[i] as usize];
                        touched[i] = if touched[..i].contains(&slot) {
                            NONE
                        } else {
                            slot
                        };
                    }
                    for &slot in &touched {
                        if slot != NONE && geo.slot_paired(&work, slot as usize) {
                            count += 1;
                        }
                    }
                    for i in 0..6 {
                        work[destinations[i] as usize] = current[sources[i] as usize];
                    }
                    let mut after = 0;
                    for &slot in &touched {
                        if slot != NONE && geo.slot_paired(&work, slot as usize) {
                            after += 1;
                        }
                    }
                    for i in 0..6 {
                        work[destinations[i] as usize] = current[destinations[i] as usize];
                    }
                    have + after - count
                }
                Score::Targets(t) => {
                    let mut value = have;
                    for i in 0..6 {
                        let d = destinations[i] as usize;
                        if t[d] == NONE {
                            continue;
                        }
                        if current[sources[i] as usize] == t[d] {
                            value += 1;
                        }
                        if current[d] == t[d] {
                            value -= 1;
                        }
                    }
                    value
                }
            };
            if value <= have {
                continue;
            }
            let cost = node.depth;
            let better = match best {
                None => true,
                Some((_, _, s, c)) => value > s || (value == s && cost < c),
            };
            if better {
                best = Some((bi, ni, value, cost));
            }
        }
    }
    best.map(|(bi, ni, _, _)| (bi, ni))
}

fn apply_wing_cycle(
    bases: &[CycleBase],
    choice: (usize, usize),
    current: &State,
    moves: &mut Vec<String>,
) -> Result<State, Error> {
    let setups = SETUP_MOVES.with(Rc::clone);
    let base = &bases[choice.0];
    let setup = setup_tokens(&base.nodes, choice.1, &setups);
    let ops = conjugate(&setup, &base.tokens);
    let next = apply_tokens(current, &ops)?;
    moves.extend(ops);
    Ok(next)
}

fn pair_edges(
    state: &State,
    moves: &mut Vec<String>,
    preserved: &[bool; SIZE],
) -> Result<State, Error> {
    let geo = geometry();
    let bases = cycle_bases()?;
    if bases.is_empty() {
        return Err(unsolvable());
    }
    let mut current = *state;
    let mut parity_used = 0;
    for _ in 0..80 {
        let have = geo.pair_count(&current);
        if have >= 12 {
            return Ok(current);
        }
        if let Some(choice) =
            best_wing_cycle(&geo, &bases, &current, have, preserved, &Score::Pairs)
        {
            current = apply_wing_cycle(&bases, choice, &current, moves)?;
            continue;
        }
        if parity_used >= 3 {
            return Err(unsolvable());
        }
        let macros = parity_macros()?;
        let parity = macros
            .iter()
            .find(|m| {
                keeps_stickers(&m.perm, preserved)
                    && geo.pair_count(&apply_perm(&current, &m.perm)) >= have
            })
            .ok_or_else(unsolvable)?;
        parity_used += 1;
        current = apply_perm(&current, &parity.perm);
        moves.extend(parity.tokens.iter().cloned());
    }
    Err(unsolvable())
}

fn place_wings(
    state: &State,
    moves: &mut Vec<String>,
    targets: &[u8; SIZE],
    preserved: &[bool; SIZE],
) -> Result<State, Error> {
    let geo = geometry();
    let bases = cycle_bases()?;
    if bases.is_empty() {
        return Err(unsolvable());
    }
    let wanted = targets.iter().filter(|&&t| t != NONE).count();
    let score = Score::Targets(targets);
    let mut current = *state;
    for _ in 0..60 {
        let have = score.total(&geo, &current);
        if have == wanted {
            return Ok(current);
        }
        let choice = best_wing_cycle(&geo, &bases, &current, have, preserved, &score)
            .ok_or_else(unsolvable)?;
        current = apply_wing_cycle(&bases, choice, &current, moves)?;
    }
    Err(unsolvable())
}

// --- Xoay khối, đổi sang 3×3 ----------------------------------------------------------------------------------

pub fn rotation_to_anchor(state: &State) -> Result<Vec<String>, Error> {
    let geo = geometry();
    if geo.anchor_solved(state) {
        return Ok(Vec::new());
    }
    let rotations = ["x", "x'", "x2", "y", "y'", "y2", "z", "z'", "z2"];
    let mut frontier: Vec<(State, Vec<String>)> = vec![(*state, Vec::new())];
    let mut seen: Vec<State> = vec![*state];
    for _ in 1..=3 {
        let mut next = Vec::new();
        for (node, path) in &frontier {
            for mv in rotations {
                let moved = apply_perm(node, &perm_of(mv)?);
                if seen.contains(&moved) {
                    continue;
                }
                seen.push(moved);
                let mut path = path.clone();
                path.push(mv.to_owned());
                if geo.anchor_solved(&moved) {
                    return Ok(path);
                }
                next.push((moved, path));
            }
        }
        frontier = next;
    }
    Err(unsolvable())
}

/// Trạng thái 54 nhãn dán của khối 3×3 tương ứng khi mọi cạnh đã ghép và tâm đã đúng.
pub fn reduce_to_three_by_three(state: &State) -> Result<[u8; 54], Error> {
    let geo = geometry();
    let mut out = *lbl::SOLVED;
    let face = |index: usize| (index / 9) as u8;
    for facelets in lbl::CORNERS {
        let faces = facelets.map(face);
        let mut key = faces;
        crate::sort_by(&mut key, |a, b| a < b);
        let cubie = geo
            .corner_cubies
            .iter()
            .find(|(k, _)| *k == key)
            .map(|(_, s)| *s)
            .ok_or_else(unsolvable)?;
        for (i, &index) in facelets.iter().enumerate() {
            let sticker = *cubie
                .iter()
                .find(|&&s| face_index_of(s as usize) == faces[i])
                .ok_or_else(unsolvable)?;
            out[index] = FACE_LETTERS[state[sticker as usize] as usize];
        }
    }
    for facelets in lbl::EDGES {
        let faces = facelets.map(face);
        let slot = geo.slot_with(faces[0], faces[1]);
        for (i, &index) in facelets.iter().enumerate() {
            let first = state[slot.a.by_face(faces[i]) as usize];
            let second = state[slot.b.by_face(faces[i]) as usize];
            if first != second {
                return Err(Error::Unsolvable("Cạnh chưa ghép.".into()));
            }
            out[index] = FACE_LETTERS[first as usize];
        }
    }
    Ok(out)
}

fn parity_of(state: &State) -> Result<(bool, bool), Error> {
    Ok(three_by_three_parity(&reduce_to_three_by_three(state)?))
}

fn finish(state: &State, phases: Vec<Phase>, three: Solution) -> Result<Solution, Error> {
    let final_state = apply_tokens(state, &three.moves)?;
    if final_state != solved() {
        return Err(unsolvable());
    }
    let mut phases = phases;
    phases.extend(three.phases);
    Ok(Solution::from_phases(phases))
}

/// Giải trạng thái 4×4 (96 nhãn dán) bằng Reduction; khối 3×3 cuối giải bằng layer-by-layer.
pub fn solve_reduction(facelets: &str) -> Result<Solution, Error> {
    let start = to_state(facelets)?;
    let mut phases = Vec::new();
    let rotation = rotation_to_anchor(&start)?;
    let mut state = apply_tokens(&start, &rotation)?;
    phases.push(Phase::new("redRotate", rotation));

    let mut center_moves = Vec::new();
    state = solve_centers(
        &state,
        &mut center_moves,
        &CENTER_STAGES,
        &[],
        &center_cycles(false)?,
    )?;
    phases.push(Phase::new("redCenters", simplify_tokens(&center_moves)));

    let mut edge_moves = Vec::new();
    state = pair_edges(&state, &mut edge_moves, &[false; SIZE])?;
    phases.push(Phase::new("redEdges", simplify_tokens(&edge_moves)));

    let mut parity_moves = Vec::new();
    if parity_of(&state)?.0 {
        let alg = tokens(OLL_PARITY);
        state = apply_tokens(&state, &alg)?;
        parity_moves.extend(alg);
    }
    if parity_of(&state)?.1 {
        let alg = tokens(PLL_PARITY);
        state = apply_tokens(&state, &alg)?;
        parity_moves.extend(alg);
    }
    phases.push(Phase::new("redParity", parity_moves));

    let three = lbl::solve_beginner(&reduce_to_three_by_three(&state)?)?;
    finish(&state, phases, three)
}

// --- Yau / Hoya ---------------------------------------------------------------------------------------------

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FourMethod {
    Yau,
    Hoya,
}

/// Màu đích của các wing chữ thập ở khe D–`side` (mảng theo nhãn dán, `NONE` là không quan tâm).
fn cross_targets(sides: &[u8]) -> [u8; SIZE] {
    let geo = geometry();
    let mut targets = [NONE; SIZE];
    for &side in sides {
        let slot = geo.slot_with(D, side);
        for wing in [slot.a, slot.b] {
            targets[wing.by_face(D) as usize] = D;
            targets[wing.by_face(side) as usize] = side;
        }
    }
    targets
}

fn cross_stickers(sides: &[u8]) -> [bool; SIZE] {
    cross_targets(sides).map(|t| t != NONE)
}

fn fix_parity(
    state: &State,
    moves: &mut Vec<String>,
    preserved: &[bool; SIZE],
) -> Result<State, Error> {
    let geo = geometry();
    let mut current = *state;
    for kind in 0..2 {
        let before = parity_of(&current)?;
        let pick = |p: (bool, bool), k: usize| if k == 0 { p.0 } else { p.1 };
        if !pick(before, kind) {
            continue;
        }
        let other = 1 - kind;
        let fixes = |perm: &Perm| -> Result<bool, Error> {
            let next = apply_perm(&current, perm);
            if geo.pair_count(&next) != 12 {
                return Ok(false);
            }
            let after = parity_of(&next)?;
            Ok(!pick(after, kind) && pick(after, other) == pick(before, other))
        };
        let macros = parity_macros()?;
        let mut chosen = None;
        for m in macros.iter() {
            if keeps_stickers(&m.perm, preserved) && fixes(&m.perm)? {
                chosen = Some(m);
                break;
            }
        }
        if chosen.is_none() {
            for m in macros.iter() {
                if fixes(&m.perm)? {
                    chosen = Some(m);
                    break;
                }
            }
        }
        let m = chosen.ok_or_else(unsolvable)?;
        current = apply_perm(&current, &m.perm);
        moves.extend(m.tokens.iter().cloned());
    }
    Ok(current)
}

/// Giải khối 3×3 cuối bằng CFOP (`three`), rơi về layer-by-layer nếu CFOP báo lỗi.
pub fn solve_three(
    n: usize,
    facelets: &[u8; 54],
    three: &mut ThreeSolver,
) -> Result<Solution, Error> {
    match three(std::str::from_utf8(facelets).unwrap_or_default()) {
        Ok(raw) => {
            let phases: Vec<Phase> = map_cfop_phases(&raw)
                .into_iter()
                .map(|p| Phase {
                    moves: three_by_three_to_big_moves(n, &p.moves),
                    ..p
                })
                .collect();
            Ok(Solution {
                moves: phases
                    .iter()
                    .flat_map(|p| p.moves.iter().cloned())
                    .collect(),
                phases,
            })
        }
        Err(_) => lbl::solve_beginner(facelets),
    }
}

/// Giải trạng thái 4×4 (96 nhãn dán) bằng Yau hoặc Hoya; khối 3×3 cuối bằng `three` (CFOP).
pub fn solve_yau_hoya(
    method: FourMethod,
    facelets: &str,
    three: &mut ThreeSolver,
) -> Result<Solution, Error> {
    let start = to_state(facelets)?;
    let mut phases = Vec::new();
    let rotation = rotation_to_anchor(&start)?;
    let mut state = apply_tokens(&start, &rotation)?;
    phases.push(Phase::new("redRotate", rotation));

    let pure = center_cycles(true)?;
    let centers =
        |state: &State, faces: &[u8], solved: &[u8], name: &str, phases: &mut Vec<Phase>| {
            let mut moves = Vec::new();
            let next = solve_centers(state, &mut moves, faces, solved, &pure)?;
            phases.push(Phase::new(name, simplify_tokens(&moves)));
            Ok::<State, Error>(next)
        };
    let cross =
        |state: &State, sides: &[u8], preserved: &[u8], name: &str, phases: &mut Vec<Phase>| {
            let mut moves = Vec::new();
            let next = place_wings(
                state,
                &mut moves,
                &cross_targets(sides),
                &cross_stickers(preserved),
            )?;
            phases.push(Phase::new(name, simplify_tokens(&moves)));
            Ok::<State, Error>(next)
        };

    let edges_name = match method {
        FourMethod::Yau => {
            state = centers(&state, &[D, U], &[], "yauCenters2", &mut phases)?;
            state = cross(
                &state,
                &CROSS_SLOT_ORDER[..3],
                &[],
                "yauCross3",
                &mut phases,
            )?;
            state = centers(&state, &[F, B, R, L], &[D, U], "yauCenters4", &mut phases)?;
            state = cross(
                &state,
                &CROSS_SLOT_ORDER,
                &CROSS_SLOT_ORDER[..3],
                "yauCross4",
                &mut phases,
            )?;
            "yauEdges"
        }
        FourMethod::Hoya => {
            state = centers(&state, &[R, L, D, B], &[], "hoyaCenters4", &mut phases)?;
            state = cross(&state, &CROSS_SLOT_ORDER, &[], "hoyaCross", &mut phases)?;
            state = centers(&state, &[U, F], &[R, L, D, B], "hoyaCenters2", &mut phases)?;
            "hoyaEdges"
        }
    };

    let keep = cross_stickers(&CROSS_SLOT_ORDER);
    let mut edge_moves = Vec::new();
    state = pair_edges(&state, &mut edge_moves, &keep)?;
    phases.push(Phase::new(edges_name, simplify_tokens(&edge_moves)));

    let mut parity_moves = Vec::new();
    state = fix_parity(&state, &mut parity_moves, &keep)?;
    phases.push(Phase::new("redParity", parity_moves));

    let three = solve_three(4, &reduce_to_three_by_three(&state)?, three)?;
    finish(&state, phases, three)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nxn::state_to_string;

    fn scrambled(scramble: &str) -> String {
        state_to_string(&state_from_scramble(scramble).unwrap())
    }

    #[test]
    fn geometry_counts() {
        let geo = geometry();
        assert_eq!(geo.center_stickers.len(), 24);
        assert_eq!(geo.slots.len(), 12);
        assert_eq!(geo.pair_count(&solved()), 12);
        assert!(!cycle_bases().unwrap().is_empty());
        assert!(!parity_macros().unwrap().is_empty());
        assert_eq!(center_cycles(false).unwrap().len(), 4);
    }

    #[test]
    fn reduction_and_methods_solve() {
        let scramble = "R U 2F' Rw2 D B' 2U L2 Fw U' 2R F2 Uw' B2 L 2F D' Rw U2 F'";
        let facelets = scrambled(scramble);
        let start = to_state(&facelets).unwrap();
        let red = solve_reduction(&facelets).unwrap();
        assert_eq!(apply_tokens(&start, &red.moves).unwrap(), solved());
        for method in [FourMethod::Yau, FourMethod::Hoya] {
            let mut lbl_only = |_: &str| Err(Error::ThreeByThree("no cfop".into()));
            let solution = solve_yau_hoya(method, &facelets, &mut lbl_only).unwrap();
            assert_eq!(apply_tokens(&start, &solution.moves).unwrap(), solved());
        }
    }
}
