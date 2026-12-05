//! 4×4 BLD (mù), port từ `fourByFourBld.ts`: wing, góc, xoắn góc, tâm, mỗi orbit một buffer cố định; mỗi cặp
//! đích là một 3-cycle "chuẩn bị T, macro, T⁻¹". Cùng đầu vào cho cùng lời giải và cùng ghi chú memo như bản TS.

use std::cell::RefCell;
use std::rc::Rc;

use crate::four::{
    apply_tokens, bfs_triples, compose_tokens, conjugate, face_index_of, inverse_of, perm_of,
    rotation_to_anchor, setup_tokens, solved, sticker_groups, to_state, unsolvable, Node, State,
    SIZE,
};
use crate::macros::{FOUR_CENTER_MACROS, FOUR_EDGE_MACROS};
use crate::nxn::{sticker_positions, FACE_LETTERS};
use crate::ops::{invert_tokens, permutation_sign, plan_cycles, tokens};
use crate::{Error, Phase, Solution};

const CORNER_MACROS: [&str; 10] = [
    "R U R' D R U' R' D'",
    "R' F R' B2 R F' R' B2 R2",
    "R U' R' D R U R' D'",
    "R' D' R U' R' D R U",
    "R U2 R' D R U2 R' D'",
    "R' D R U' R' D' R U",
    "R2 D R' U2 R D' R' U2 R'",
    "R U R' D' R U' R' D",
    "R' U' R D' R' U R D",
    "R2 U R U R' U' R' U' R' U R'",
];
const BLD_PARITY_ALG: &str = "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2";
const BLD_WING_PARITY_ALG: &str = "2R";
const FACE_ORDER: &[u8; 6] = b"UDFBRL";
const WING_BUFFER: usize = 0;
const CENTER_BUFFER: usize = 0;

#[derive(Clone, Copy, PartialEq, Eq)]
enum Kind {
    Corner,
    Wing,
    Center,
}

struct Geometry {
    centers: Vec<u8>,
    corners: Vec<[u8; 3]>,
    corner_of: [i16; SIZE],
    center_of: [i16; SIZE],
    wing_of: [i16; SIZE],
    wing_a: [u8; 24],
    wing_b: [u8; 24],
    wing_home_by_pair: [i16; 36],
    succ: [u8; SIZE],
    corner_ref: [u8; 8],
    corner_keys: Vec<[u8; 3]>,
    positions: Vec<[i32; 3]>,
    corner_buffer: usize,
}

fn sorted3(mut v: [u8; 3]) -> [u8; 3] {
    crate::sort_by(&mut v, |a, b| a < b);
    v
}

impl Geometry {
    fn build() -> Result<Geometry, Error> {
        let mut centers = Vec::new();
        let mut wings: Vec<[u8; 2]> = Vec::new();
        let mut corners: Vec<[u8; 3]> = Vec::new();
        for group in sticker_groups() {
            match group.len() {
                1 => centers.push(group[0]),
                2 => wings.push([group[0], group[1]]),
                _ => corners.push(sorted3([group[0], group[1], group[2]])),
            }
        }
        let faces_key = |c: &[u8; 3]| c.map(|s| face_index_of(s as usize));
        crate::sort_by(&mut corners, |a, b| faces_key(a) < faces_key(b));

        let mut corner_of = [-1i16; SIZE];
        for (id, c) in corners.iter().enumerate() {
            for &s in c {
                corner_of[s as usize] = id as i16;
            }
        }
        let mut center_of = [-1i16; SIZE];
        for (id, &s) in centers.iter().enumerate() {
            center_of[s as usize] = id as i16;
        }
        let mut wing_of = [-1i16; SIZE];
        for (id, w) in wings.iter().enumerate() {
            for &s in w {
                wing_of[s as usize] = id as i16;
            }
        }
        let mut generators = Vec::new();
        for mv in ["R", "U", "F", "L", "D", "B", "2R", "2U", "2F"] {
            generators.push(perm_of(mv)?);
        }

        let mut wing_a = [0u8; 24];
        let mut wing_b = [0u8; 24];
        let mut done = [false; 24];
        wing_a[0] = wings[0][0];
        wing_b[0] = wings[0][1];
        done[0] = true;
        let mut queue = std::collections::VecDeque::from([0usize]);
        while let Some(wing) = queue.pop_front() {
            for perm in &generators {
                let a = perm[wing_a[wing] as usize];
                let b = perm[wing_b[wing] as usize];
                let next = wing_of[a as usize] as usize;
                if done[next] {
                    continue;
                }
                wing_a[next] = a;
                wing_b[next] = b;
                done[next] = true;
                queue.push_back(next);
            }
        }
        let mut wing_home_by_pair = [-1i16; 36];
        for wing in 0..24 {
            let key = face_index_of(wing_a[wing] as usize) as usize * 6
                + face_index_of(wing_b[wing] as usize) as usize;
            wing_home_by_pair[key] = wing as i16;
        }

        let mut succ = [u8::MAX; SIZE];
        let first = corners[0];
        succ[first[0] as usize] = first[1];
        succ[first[1] as usize] = first[2];
        succ[first[2] as usize] = first[0];
        let mut done = [false; 8];
        done[0] = true;
        let mut queue = std::collections::VecDeque::from([0usize]);
        while let Some(corner) = queue.pop_front() {
            for perm in &generators {
                let stickers = corners[corner];
                let target = corner_of[perm[stickers[0] as usize] as usize] as usize;
                if target == corner {
                    continue;
                }
                if !done[target] {
                    for s in stickers {
                        succ[perm[s as usize] as usize] = perm[succ[s as usize] as usize];
                    }
                    done[target] = true;
                    queue.push_back(target);
                }
            }
        }
        let mut corner_ref = [0u8; 8];
        for (id, c) in corners.iter().enumerate() {
            corner_ref[id] = *c
                .iter()
                .find(|&&s| matches!(face_index_of(s as usize), 0 | 3))
                .ok_or_else(unsolvable)?;
        }
        let corner_keys: Vec<[u8; 3]> = corners.iter().map(|c| sorted3(faces_key(c))).collect();
        let corner_buffer = corner_keys
            .iter()
            .position(|k| *k == [0, 1, 2])
            .ok_or_else(unsolvable)?;
        Ok(Geometry {
            centers,
            corners,
            corner_of,
            center_of,
            wing_of,
            wing_a,
            wing_b,
            wing_home_by_pair,
            succ,
            corner_ref,
            corner_keys,
            positions: sticker_positions(4),
            corner_buffer,
        })
    }

    fn ids(&self, kind: Kind) -> &[i16; SIZE] {
        match kind {
            Kind::Corner => &self.corner_of,
            Kind::Wing => &self.wing_of,
            Kind::Center => &self.center_of,
        }
    }

    fn corner_homes(&self, state: &State) -> Result<Vec<usize>, Error> {
        self.corners
            .iter()
            .map(|c| {
                let key = sorted3(c.map(|s| state[s as usize]));
                self.corner_keys
                    .iter()
                    .position(|k| *k == key)
                    .ok_or_else(unsolvable)
            })
            .collect()
    }

    fn wing_homes(&self, state: &State) -> Result<Vec<usize>, Error> {
        (0..24)
            .map(|wing| {
                let a = state[self.wing_a[wing] as usize] as usize;
                let b = state[self.wing_b[wing] as usize] as usize;
                let home = self.wing_home_by_pair[a * 6 + b];
                if home < 0 {
                    Err(unsolvable())
                } else {
                    Ok(home as usize)
                }
            })
            .collect()
    }

    fn twist_at(&self, state: &State, slot: usize, home: usize) -> u8 {
        let ref_color = face_index_of(self.corner_ref[home] as usize);
        let at = self.corners[slot]
            .iter()
            .find(|&&s| state[s as usize] == ref_color)
            .copied();
        let mut sticker = self.corner_ref[slot];
        for k in 0..3 {
            if Some(sticker) == at {
                return k;
            }
            sticker = self.succ[sticker as usize];
        }
        0
    }

    fn center_homes(&self, state: &State) -> Result<Vec<usize>, Error> {
        let color = |id: usize| state[self.centers[id] as usize];
        let target_face = |id: usize| face_index_of(self.centers[id] as usize);
        let mut home = [usize::MAX; 24];
        let mut taken = [false; 24];
        for id in 0..24 {
            if color(id) == target_face(id) {
                home[id] = id;
                taken[id] = true;
            }
        }
        for (id, slot) in home.iter_mut().enumerate() {
            if *slot != usize::MAX {
                continue;
            }
            let target = (0..24)
                .find(|&o| !taken[o] && target_face(o) == color(id))
                .ok_or_else(unsolvable)?;
            *slot = target;
            taken[target] = true;
        }
        if permutation_sign(&home) == 1 {
            let mut pair = None;
            'outer: for a in 0..24 {
                for b in a + 1..24 {
                    if color(a) == color(b) && home[a] != a && home[b] != b {
                        pair = Some((a, b));
                        break 'outer;
                    }
                }
            }
            if pair.is_none() {
                'outer2: for a in 0..24 {
                    for b in a + 1..24 {
                        if color(a) == color(b) {
                            pair = Some((a, b));
                            break 'outer2;
                        }
                    }
                }
            }
            let (a, b) = pair.ok_or_else(unsolvable)?;
            home.swap(a, b);
        }
        Ok(home.to_vec())
    }

    fn face_at(&self, axis: usize, sign: i32) -> u8 {
        for face in 0..6 {
            let center = *self
                .centers
                .iter()
                .find(|&&s| face_index_of(s as usize) == face)
                .expect("tâm");
            let p = self.positions[center as usize];
            let a = (0..3).find(|&i| p[i].abs() == 3).expect("trục mặt");
            if a == axis && p[a].signum() == sign {
                return FACE_LETTERS[face as usize];
            }
        }
        b'?'
    }

    fn corner_name(&self, id: usize) -> String {
        by_face_order(
            self.corners[id]
                .iter()
                .map(|&s| FACE_LETTERS[face_index_of(s as usize) as usize])
                .collect(),
        )
    }

    fn wing_name(&self, id: usize) -> String {
        let a = self.wing_a[id];
        let p = self.positions[a as usize];
        let along = (0..3).find(|&i| p[i].abs() == 1).unwrap_or(0);
        let faces = [a, self.wing_b[id]]
            .iter()
            .map(|&s| FACE_LETTERS[face_index_of(s as usize) as usize])
            .collect();
        let tail = self.face_at(along, p[along].signum()).to_ascii_lowercase() as char;
        format!("{}{tail}", by_face_order(faces))
    }

    fn center_name(&self, id: usize) -> String {
        let sticker = self.centers[id] as usize;
        let p = self.positions[sticker];
        let face_axis = (0..3).find(|&i| p[i].abs() == 3).unwrap_or(0);
        let face = FACE_LETTERS[face_index_of(sticker) as usize] as char;
        let sides = (0..3)
            .filter(|&axis| axis != face_axis)
            .map(|axis| self.face_at(axis, p[axis].signum()))
            .collect();
        format!("{face}{}", by_face_order(sides).to_ascii_lowercase())
    }

    fn name(&self, kind: Kind, id: usize) -> String {
        match kind {
            Kind::Wing => self.wing_name(id),
            Kind::Corner => self.corner_name(id),
            Kind::Center => self.center_name(id),
        }
    }
}

fn by_face_order(mut letters: Vec<u8>) -> String {
    let rank = |l: &u8| FACE_ORDER.iter().position(|f| f == l).unwrap_or(6);
    crate::sort_by(&mut letters, |a, b| rank(a) < rank(b));
    String::from_utf8(letters).unwrap_or_default()
}

// --- Thư viện 3-cycle -------------------------------------------------------------------------------------

/// Một op xoắn: nước đi, cost và xoắn cộng thêm cho ba góc.
type TwistOp = (Vec<String>, usize, [u8; 3]);

struct Base {
    tokens: Vec<String>,
    roots: [u8; 3],
    next: [usize; 3],
    nodes: Vec<Node>,
}

struct Library {
    bases: Vec<Base>,
    /// Theo lớp chu trình (id nhỏ nhất đứng đầu): (base, nút, cost) rẻ nhất.
    best: Vec<Option<(usize, usize, usize)>>,
    pieces: usize,
}

fn class_index(pieces: usize, a: usize, b: usize, c: usize) -> usize {
    let (x, y, z) = if a <= b && a <= c {
        (a, b, c)
    } else if b <= a && b <= c {
        (b, c, a)
    } else {
        (c, a, b)
    };
    (x * pieces + y) * pieces + z
}

fn setup_moves() -> Vec<String> {
    let mut out = Vec::new();
    for face in [
        "R", "U", "F", "L", "D", "B", "2R", "3R", "2U", "3U", "2F", "3F",
    ] {
        for suffix in ["", "'", "2"] {
            out.push(format!("{face}{suffix}"));
        }
    }
    out
}

struct Kit {
    geo: Geometry,
    setups: Vec<String>,
    inverses: Vec<Vec<u8>>,
    libraries: RefCell<Vec<(Kind, Rc<Library>)>>,
}

thread_local! {
    static KIT: RefCell<Option<Rc<Kit>>> = const { RefCell::new(None) };
}

fn kit() -> Result<Rc<Kit>, Error> {
    if let Some(k) = KIT.with(|k| k.borrow().clone()) {
        return Ok(k);
    }
    let setups = setup_moves();
    let mut inverses = Vec::new();
    for mv in &setups {
        inverses.push(inverse_of(&perm_of(mv)?).to_vec());
    }
    let kit = Rc::new(Kit {
        geo: Geometry::build()?,
        setups,
        inverses,
        libraries: RefCell::new(Vec::new()),
    });
    KIT.with(|k| *k.borrow_mut() = Some(kit.clone()));
    Ok(kit)
}

impl Kit {
    fn build_base(&self, kind: Kind, source: &str) -> Result<Option<Base>, Error> {
        let moves = tokens(source);
        let perm = compose_tokens(&moves)?;
        let ids = self.geo.ids(kind);
        let moved: Vec<usize> = (0..SIZE).filter(|&s| perm[s] as usize != s).collect();
        if moved.is_empty() || moved.iter().any(|&s| ids[s] < 0) {
            return Ok(None);
        }
        let mut id_list: Vec<i16> = Vec::new();
        for &s in &moved {
            if !id_list.contains(&ids[s]) {
                id_list.push(ids[s]);
            }
        }
        crate::sort_by(&mut id_list, |a, b| a < b);
        if id_list.len() != 3 {
            return Ok(None);
        }
        let roots: Vec<u8> = id_list
            .iter()
            .map(|&id| *moved.iter().find(|&&s| ids[s] == id).expect("gốc") as u8)
            .collect();
        let mut next = [0usize; 3];
        for i in 0..3 {
            let image = ids[perm[roots[i] as usize] as usize];
            match id_list.iter().position(|&id| id == image) {
                Some(p) => next[i] = p,
                None => return Ok(None),
            }
        }
        if next[0] == next[1]
            || next[1] == next[2]
            || next[0] == next[2]
            || (0..3).any(|i| next[i] == i)
        {
            return Ok(None);
        }
        let roots = [roots[0], roots[1], roots[2]];
        let nodes = bfs_triples(roots, &self.inverses, SIZE);
        Ok(Some(Base {
            tokens: moves,
            roots,
            next,
            nodes,
        }))
    }

    fn cycle_of(&self, kind: Kind, base: &Base, node: &Node) -> [usize; 3] {
        let ids = node.triple.map(|s| self.geo.ids(kind)[s as usize] as usize);
        [ids[0], ids[base.next[0]], ids[base.next[base.next[0]]]]
    }

    fn library(&self, kind: Kind) -> Result<Rc<Library>, Error> {
        if let Some((_, lib)) = self.libraries.borrow().iter().find(|(k, _)| *k == kind) {
            return Ok(lib.clone());
        }
        let (sources, limit, pieces): (&[&str], usize, usize) = match kind {
            Kind::Corner => (&CORNER_MACROS, 8, 8),
            Kind::Wing => (FOUR_EDGE_MACROS, 6, 24),
            Kind::Center => (FOUR_CENTER_MACROS, 6, 24),
        };
        let mut bases: Vec<Base> = Vec::new();
        'sources: for source in sources {
            let forward = source.to_string();
            let backward = invert_tokens(&tokens(source)).join(" ");
            for text in [forward, backward] {
                let Some(base) = self.build_base(kind, &text)? else {
                    continue;
                };
                if bases
                    .iter()
                    .any(|b| b.roots == base.roots && b.next == base.next)
                {
                    continue;
                }
                bases.push(base);
                if bases.len() >= limit {
                    break 'sources;
                }
            }
        }
        let mut best: Vec<Option<(usize, usize, usize)>> = vec![None; pieces * pieces * pieces];
        for (bi, base) in bases.iter().enumerate() {
            for (ni, node) in base.nodes.iter().enumerate() {
                let [a, b, c] = self.cycle_of(kind, base, node);
                let class = class_index(pieces, a, b, c);
                let cost = node.depth as usize * 2 + base.tokens.len();
                if best[class].is_none_or(|(_, _, current)| cost < current) {
                    best[class] = Some((bi, ni, cost));
                }
            }
        }
        let lib = Rc::new(Library {
            bases,
            best,
            pieces,
        });
        self.libraries.borrow_mut().push((kind, lib.clone()));
        Ok(lib)
    }

    fn op_tokens(&self, base: &Base, node: usize) -> Vec<String> {
        conjugate(&setup_tokens(&base.nodes, node, &self.setups), &base.tokens)
    }

    fn three_cycle(&self, kind: Kind, a: usize, b: usize, c: usize) -> Result<Vec<String>, Error> {
        let lib = self.library(kind)?;
        let (bi, ni, _) = lib.best[class_index(lib.pieces, a, b, c)].ok_or_else(unsolvable)?;
        Ok(self.op_tokens(&lib.bases[bi], ni))
    }

    /// Mọi op của lớp chu trình (a → b → c) kèm xoắn cộng thêm cho góc bắt đầu ở a, b, c.
    fn twist_ops(&self, a: usize, b: usize, c: usize) -> Result<Vec<TwistOp>, Error> {
        let lib = self.library(Kind::Corner)?;
        let target = class_index(8, a, b, c);
        let mut ops = Vec::new();
        for base in &lib.bases {
            for (ni, node) in base.nodes.iter().enumerate() {
                let [x, y, z] = self.cycle_of(Kind::Corner, base, node);
                if class_index(8, x, y, z) != target {
                    continue;
                }
                let moves = self.op_tokens(base, ni);
                let result = apply_tokens(&solved(), &moves)?;
                let homes = self.geo.corner_homes(&result)?;
                let added = [a, b, c].map(|slot| {
                    let landed = homes.iter().position(|&h| h == slot).unwrap_or(0);
                    self.geo.twist_at(&result, landed, slot)
                });
                ops.push((moves, node.depth as usize * 2 + base.tokens.len(), added));
            }
        }
        Ok(ops)
    }

    fn twist_pair(&self, slots: [usize; 3], need: [u8; 3]) -> Result<Option<Vec<String>>, Error> {
        let mut best: Option<(Vec<String>, usize)> = None;
        for [a, b, c] in [
            [slots[0], slots[1], slots[2]],
            [slots[0], slots[2], slots[1]],
        ] {
            let ops = self.twist_ops(a, b, c)?;
            let want =
                [a, b, c].map(|slot| need[slots.iter().position(|&s| s == slot).unwrap_or(0)]);
            for first in &ops {
                for second in &ops {
                    let ok = (0..3).all(|i| (first.2[i] + 3 - second.2[i]) % 3 == want[i]);
                    if !ok {
                        continue;
                    }
                    let cost = first.1 + second.1;
                    if best.as_ref().is_none_or(|(_, c)| cost < *c) {
                        let mut moves = first.0.clone();
                        moves.extend(invert_tokens(&second.0));
                        best = Some((moves, cost));
                    }
                }
            }
        }
        Ok(best.map(|(m, _)| m))
    }

    fn run_orbit(
        &self,
        kind: Kind,
        mut home: Vec<usize>,
        buffer: usize,
        state: &State,
        moves: &mut Vec<String>,
    ) -> Result<(State, String), Error> {
        let mut current = *state;
        let mut targets = Vec::new();
        let steps = plan_cycles(&mut home, buffer).map_err(|_| unsolvable())?;
        for step in steps {
            let ops = self.three_cycle(kind, step.buffer, step.first, step.second)?;
            current = apply_tokens(&current, &ops)?;
            moves.extend(ops);
            targets.push(format!(
                "{} {}",
                self.geo.name(kind, step.first),
                self.geo.name(kind, step.second)
            ));
        }
        let note = if targets.is_empty() {
            String::new()
        } else {
            format!("{}: {}", self.geo.name(kind, buffer), targets.join(", "))
        };
        Ok((current, note))
    }
}

/// Giải 4×4 kiểu BLD từ chuỗi 96 nhãn dán (U R F D L B, 16 mỗi mặt).
pub fn solve_four_bld(facelets: &str) -> Result<Solution, Error> {
    let kit = kit()?;
    let geo = &kit.geo;
    let mut state = to_state(facelets)?;
    let mut phases = Vec::new();

    let rotation = rotation_to_anchor(&state)?;
    state = apply_tokens(&state, &rotation)?;
    phases.push(Phase::new("bldRotate", rotation));

    let mut parity_moves = None;
    for algs in [
        &[][..],
        &[BLD_PARITY_ALG][..],
        &[BLD_WING_PARITY_ALG][..],
        &[BLD_PARITY_ALG, BLD_WING_PARITY_ALG][..],
    ] {
        let moves: Vec<String> = algs.iter().flat_map(|alg| tokens(alg)).collect();
        let tried = apply_tokens(&state, &moves)?;
        if permutation_sign(&geo.corner_homes(&tried)?) == 0
            && permutation_sign(&geo.wing_homes(&tried)?) == 0
        {
            parity_moves = Some(moves);
            break;
        }
    }
    let parity_moves = parity_moves.ok_or_else(unsolvable)?;
    state = apply_tokens(&state, &parity_moves)?;
    phases.push(Phase::new("bldParity", parity_moves));

    let mut wing_moves = Vec::new();
    let (next, note) = kit.run_orbit(
        Kind::Wing,
        geo.wing_homes(&state)?,
        WING_BUFFER,
        &state,
        &mut wing_moves,
    )?;
    state = next;
    phases.push(Phase::with_note("bldWings", wing_moves, note));

    let mut corner_moves = Vec::new();
    let (next, note) = kit.run_orbit(
        Kind::Corner,
        geo.corner_homes(&state)?,
        geo.corner_buffer,
        &state,
        &mut corner_moves,
    )?;
    state = next;
    phases.push(Phase::with_note("bldCorners", corner_moves, note));

    let mut twist_moves = Vec::new();
    let mut twist_labels: Vec<String> = Vec::new();
    let twisted = |s: &State| {
        (0..8)
            .map(|slot| geo.twist_at(s, slot, slot))
            .collect::<Vec<u8>>()
    };
    for _ in 0..8 {
        let twists = twisted(&state);
        let bad: Vec<usize> = (0..8).filter(|&s| twists[s] != 0).collect();
        if bad.is_empty() {
            break;
        }
        let p = bad[0];
        let q = bad
            .iter()
            .copied()
            .find(|&s| s != p && (twists[s] + twists[p]) % 3 == 0)
            .or_else(|| bad.iter().copied().find(|&s| s != p))
            .unwrap_or(if p == 0 { 1 } else { 0 });
        let need = [(3 - twists[p]) % 3, twists[p], 0];
        let before = twists.iter().filter(|&&t| t != 0).count();
        let mut applied = false;
        for third in (0..8).filter(|&s| s != p && s != q) {
            let Some(pair) = kit.twist_pair([p, q, third], need)? else {
                continue;
            };
            let next = apply_tokens(&state, &pair)?;
            if twisted(&next).iter().filter(|&&t| t != 0).count() >= before {
                continue;
            }
            state = next;
            twist_moves.extend(pair);
            twist_labels.push(format!("{} {}", geo.corner_name(p), geo.corner_name(q)));
            applied = true;
            break;
        }
        if !applied {
            return Err(unsolvable());
        }
    }
    phases.push(Phase::with_note(
        "bldTwist",
        twist_moves,
        twist_labels.join(", "),
    ));

    let mut center_moves = Vec::new();
    let (next, note) = kit.run_orbit(
        Kind::Center,
        geo.center_homes(&state)?,
        CENTER_BUFFER,
        &state,
        &mut center_moves,
    )?;
    state = next;
    phases.push(Phase::with_note("bldCenters", center_moves, note));

    if state != solved() {
        return Err(unsolvable());
    }
    Ok(Solution::from_phases(phases))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::four::state_from_scramble;
    use crate::nxn::state_to_string;

    #[test]
    fn solves_scrambles() {
        for scramble in [
            "R U 2F' Rw2 D B' 2U L2 Fw U' 2R F2 Uw' B2 L 2F D' Rw U2 F'",
            "2R",
            "F2 Uw 2L' D R2 Bw' U 3F L' D2",
        ] {
            let start = state_from_scramble(scramble).unwrap();
            let solution = solve_four_bld(&state_to_string(&start)).unwrap();
            assert_eq!(
                apply_tokens(&start, &solution.moves).unwrap(),
                solved(),
                "{scramble}"
            );
        }
    }
}
