//! Bộ giải layer-by-layer cho người mới trên 54 nhãn dán (port từ `lblSolver.ts`): daisy, cross, góc tầng 1,
//! tầng giữa, chữ thập vàng, Sune, A-perm, U-perm. Dùng cho bước 3×3 cuối của 4×4 Reduction và làm dự phòng khi
//! CFOP không chạy được.

use std::cell::RefCell;
use std::collections::HashSet;

use crate::nxn::move_perm;
use crate::{Error, Phase, Solution};

type State = [u8; 54];

const FACES: &[u8; 6] = b"URFDLB";
pub const SOLVED: &State = b"UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";

pub const CORNERS: [[usize; 3]; 8] = [
    [8, 9, 20],
    [6, 18, 38],
    [0, 36, 47],
    [2, 45, 11],
    [29, 26, 15],
    [27, 44, 24],
    [33, 53, 42],
    [35, 17, 51],
];
pub const EDGES: [[usize; 2]; 12] = [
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

const SEXY: &str = "R U R' U'";
const RIGHT_INSERT: &str = "U R U' R' U' F' U F";
const LEFT_INSERT: &str = "U' L' U L U F U' F'";
const LINE_ALG: &str = "F R U R' U' F'";
const L_ALG: &str = "F U R U' R' F'";
const SUNE: &str = "R U R' U R U2 R'";
const ANTI_SUNE: &str = "R U2 R' U' R U' R'";
const A_PERM: &str = "R' F R' B2 R F' R' B2 R2";
const U_PERM_A: &str = "R U' R U R U R U' R' U' R2";
const U_PERM_B: &str = "R2 U R U R' U' R' U' R' U R'";
const TURN_U: [&str; 4] = ["", "U", "U2", "U'"];
const RING: [u8; 4] = *b"FRBL";

fn unsolvable() -> Error {
    Error::Unsolvable("Không giải được trạng thái này bằng phương pháp cơ bản.".into())
}

pub fn face_of(index: usize) -> u8 {
    FACES[index / 9]
}

thread_local! {
    static PERMS: RefCell<Vec<(String, Vec<u16>)>> = const { RefCell::new(Vec::new()) };
}

fn apply_move(state: &State, mv: &str) -> State {
    let perm = PERMS.with(|p| {
        if let Some((_, perm)) = p.borrow().iter().find(|(k, _)| k == mv) {
            return perm.clone();
        }
        let perm = move_perm(3, mv).expect("lbl move");
        p.borrow_mut().push((mv.to_owned(), perm.clone()));
        perm
    });
    let mut out = [0u8; 54];
    for (i, &d) in perm.iter().enumerate() {
        out[d as usize] = state[i];
    }
    out
}

pub fn apply_alg(state: &State, alg: &str) -> State {
    let mut s = *state;
    for mv in alg.split_whitespace() {
        s = apply_move(&s, mv);
    }
    s
}

/// Quay công thức quanh trục dọc: `k` bước F→R→B→L.
fn turn_frame(alg: &str, k: usize) -> String {
    alg.split_whitespace()
        .map(|mv| {
            let first = mv.as_bytes()[0];
            match RING.iter().position(|&r| r == first) {
                Some(i) => format!("{}{}", RING[(i + k) % 4] as char, &mv[1..]),
                None => mv.to_owned(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

struct Cube {
    state: State,
    moves: Vec<String>,
}

impl Cube {
    fn apply(&mut self, alg: &str) {
        for mv in alg.split_whitespace() {
            self.state = apply_move(&self.state, mv);
            self.moves.push(mv.to_owned());
        }
    }
}

fn slot_solved(state: &State, facelets: &[usize]) -> bool {
    facelets.iter().all(|&i| state[i] == face_of(i))
}

fn corner_solved(state: &State, slot: usize) -> bool {
    slot_solved(state, &CORNERS[slot])
}

fn edge_solved(state: &State, slot: usize) -> bool {
    slot_solved(state, &EDGES[slot])
}

fn sorted(mut letters: Vec<u8>) -> Vec<u8> {
    crate::sort_by(&mut letters, |a, b| a < b);
    letters
}

fn locate_corner(state: &State, home: usize) -> Result<usize, Error> {
    let want = sorted(CORNERS[home].iter().map(|&i| face_of(i)).collect());
    (0..8)
        .find(|&slot| sorted(CORNERS[slot].iter().map(|&i| state[i]).collect()) == want)
        .ok_or_else(unsolvable)
}

fn locate_edge(state: &State, home: usize) -> Result<usize, Error> {
    let want = sorted(EDGES[home].iter().map(|&i| face_of(i)).collect());
    (0..12)
        .find(|&slot| sorted(EDGES[slot].iter().map(|&i| state[i]).collect()) == want)
        .ok_or_else(unsolvable)
}

fn turned(state: &State, turn: &str) -> State {
    if turn.is_empty() {
        *state
    } else {
        apply_alg(state, turn)
    }
}

fn turn_until(state: &State, accept: impl Fn(&State) -> bool) -> Option<&'static str> {
    TURN_U.into_iter().find(|turn| accept(&turned(state, turn)))
}

fn daisy_count(state: &State) -> usize {
    (0..4).filter(|&slot| state[EDGES[slot][0]] == b'D').count()
}

fn opposite(face: u8) -> u8 {
    match face {
        b'U' => b'D',
        b'D' => b'U',
        b'R' => b'L',
        b'L' => b'R',
        b'F' => b'B',
        _ => b'F',
    }
}

fn search_moves(
    start: &State,
    goal: impl Fn(&State) -> bool,
    max_depth: usize,
) -> Result<Vec<String>, Error> {
    if goal(start) {
        return Ok(Vec::new());
    }
    let face_moves: Vec<String> = FACES
        .iter()
        .flat_map(|&f| ["", "'", "2"].map(|s| format!("{}{s}", f as char)))
        .collect();
    let mut frontier: Vec<(State, Vec<String>)> = vec![(*start, Vec::new())];
    let mut seen: HashSet<State> = HashSet::from([*start]);
    for _ in 1..=max_depth {
        let mut next = Vec::new();
        for (state, path) in &frontier {
            let last = path.last().map(|m| m.as_bytes()[0]);
            for mv in &face_moves {
                let first = mv.as_bytes()[0];
                if let Some(l) = last {
                    if l == first || (opposite(l) == first && l > first) {
                        continue;
                    }
                }
                let s = apply_move(state, mv);
                if !seen.insert(s) {
                    continue;
                }
                let mut p = path.clone();
                p.push(mv.clone());
                if goal(&s) {
                    return Ok(p);
                }
                next.push((s, p));
            }
        }
        frontier = next;
    }
    Err(unsolvable())
}

fn solve_daisy(cube: &mut Cube) -> Result<(), Error> {
    let mut have = daisy_count(&cube.state);
    while have < 4 {
        let target = have + 1;
        let path = search_moves(&cube.state, |s| daisy_count(s) >= target, 6)?;
        cube.apply(&path.join(" "));
        have = daisy_count(&cube.state);
    }
    Ok(())
}

fn solve_cross(cube: &mut Cube) -> Result<(), Error> {
    for _ in 0..12 {
        if (4..8).all(|slot| edge_solved(&cube.state, slot)) {
            return Ok(());
        }
        let mut done = false;
        'turns: for turn in TURN_U {
            let state = turned(&cube.state, turn);
            for edge in EDGES.iter().take(4) {
                let [up, side] = *edge;
                if state[up] != b'D' {
                    continue;
                }
                let side_face = face_of(side);
                if state[side] != side_face {
                    continue;
                }
                cube.apply(turn);
                cube.apply(&format!("{}2", side_face as char));
                done = true;
                break 'turns;
            }
        }
        if !done {
            return Err(unsolvable());
        }
    }
    Err(unsolvable())
}

/// Ô góc ở tầng D → (khung công thức, ô góc tầng U nằm ngay trên).
fn corner_frame(slot: usize) -> (usize, usize) {
    match slot {
        4 => (0, 0),
        7 => (1, 3),
        6 => (2, 2),
        _ => (3, 1),
    }
}

fn solve_corners(cube: &mut Cube) -> Result<(), Error> {
    for _ in 0..60 {
        let Some(slot) = (4..8).find(|&c| !corner_solved(&cube.state, c)) else {
            return Ok(());
        };
        let at = locate_corner(&cube.state, slot)?;
        if at >= 4 {
            cube.apply(&turn_frame(SEXY, corner_frame(at).0));
            continue;
        }
        let (frame, above) = corner_frame(slot);
        let mut found = None;
        for turn in TURN_U {
            if locate_corner(&turned(&cube.state, turn), slot)? == above {
                found = Some(turn);
                break;
            }
        }
        cube.apply(found.ok_or_else(unsolvable)?);
        let mut repeat = 0;
        while repeat < 6 && !corner_solved(&cube.state, slot) {
            cube.apply(&turn_frame(SEXY, frame));
            repeat += 1;
        }
        if !corner_solved(&cube.state, slot) {
            return Err(unsolvable());
        }
    }
    Err(unsolvable())
}

fn middle_frame(slot: usize) -> usize {
    match slot {
        8 => 0,
        11 => 1,
        10 => 2,
        _ => 3,
    }
}

fn solve_middle(cube: &mut Cube) -> Result<(), Error> {
    for _ in 0..40 {
        let Some(slot) = (8..12).find(|&c| !edge_solved(&cube.state, c)) else {
            return Ok(());
        };
        let at = locate_edge(&cube.state, slot)?;
        if at >= 4 {
            cube.apply(&turn_frame(RIGHT_INSERT, middle_frame(at)));
            continue;
        }
        let mut inserted = false;
        for turn in TURN_U {
            let state = turned(&cube.state, turn);
            let now = locate_edge(&state, slot)?;
            if now >= 4 {
                continue;
            }
            let [top, side] = EDGES[now];
            let side_color = state[side];
            if face_of(side) != side_color {
                continue;
            }
            let top_color = state[top];
            let frame = RING.iter().position(|&r| r == side_color).unwrap_or(0);
            let right = RING[(frame + 1) % 4];
            cube.apply(turn);
            cube.apply(&turn_frame(
                if top_color == right {
                    RIGHT_INSERT
                } else {
                    LEFT_INSERT
                },
                frame,
            ));
            inserted = true;
            break;
        }
        if !inserted {
            return Err(unsolvable());
        }
    }
    Err(unsolvable())
}

fn top_edge_count(state: &State) -> usize {
    [1, 3, 5, 7].iter().filter(|&&i| state[i] == b'U').count()
}

fn top_corner_count(state: &State) -> usize {
    [0, 2, 6, 8].iter().filter(|&&i| state[i] == b'U').count()
}

fn solve_top_cross(cube: &mut Cube) -> Result<(), Error> {
    for _ in 0..6 {
        let have = top_edge_count(&cube.state);
        if have == 4 {
            return Ok(());
        }
        let mut best: Option<(&str, &str, usize, usize)> = None;
        for turn in TURN_U {
            for alg in [LINE_ALG, L_ALG] {
                let state = apply_alg(&cube.state, &format!("{turn} {alg}"));
                let count = top_edge_count(&state);
                let cost = turn.split_whitespace().count();
                if count > have && best.is_none_or(|b| count > b.2 || (count == b.2 && cost < b.3))
                {
                    best = Some((turn, alg, count, cost));
                }
            }
        }
        let (turn, alg, _, _) = best.ok_or_else(unsolvable)?;
        cube.apply(turn);
        cube.apply(alg);
    }
    Err(unsolvable())
}

#[derive(Clone)]
struct Op {
    turn: &'static str,
    alg: String,
}

fn search_ops(
    start: &State,
    ops: &[Op],
    goal: impl Fn(&State) -> bool,
    depth: usize,
) -> Result<Vec<Op>, Error> {
    if goal(start) {
        return Ok(Vec::new());
    }
    let mut frontier: Vec<(State, Vec<Op>)> = vec![(*start, Vec::new())];
    let mut seen: HashSet<State> = HashSet::from([*start]);
    for _ in 1..=depth {
        let mut next = Vec::new();
        for (state, path) in &frontier {
            for op in ops {
                let s = apply_alg(&apply_alg(state, op.turn), &op.alg);
                if !seen.insert(s) {
                    continue;
                }
                let mut p = path.clone();
                p.push(op.clone());
                if goal(&s) {
                    return Ok(p);
                }
                next.push((s, p));
            }
        }
        frontier = next;
    }
    Err(unsolvable())
}

fn apply_ops(cube: &mut Cube, ops: &[Op]) {
    for op in ops {
        cube.apply(op.turn);
        cube.apply(&op.alg);
    }
}

fn aligned_after(state: &State, accept: impl Fn(&State) -> bool) -> bool {
    TURN_U.iter().any(|turn| accept(&turned(state, turn)))
}

fn top_corners_solved(state: &State) -> bool {
    (0..4).all(|slot| corner_solved(state, slot))
}

fn solve_top_orient(cube: &mut Cube) -> Result<(), Error> {
    let ops: Vec<Op> = TURN_U
        .iter()
        .flat_map(|&turn| {
            [SUNE, ANTI_SUNE].map(|alg| Op {
                turn,
                alg: alg.into(),
            })
        })
        .collect();
    let path = search_ops(&cube.state, &ops, |s| top_corner_count(s) == 4, 4)?;
    apply_ops(cube, &path);
    Ok(())
}

fn solve_top_corners(cube: &mut Cube) -> Result<(), Error> {
    let ops: Vec<Op> = TURN_U
        .iter()
        .flat_map(|&turn| {
            (0..4).map(move |frame| Op {
                turn,
                alg: turn_frame(A_PERM, frame),
            })
        })
        .collect();
    let path = search_ops(
        &cube.state,
        &ops,
        |s| aligned_after(s, top_corners_solved),
        3,
    )?;
    apply_ops(cube, &path);
    let turn = turn_until(&cube.state, top_corners_solved).ok_or_else(unsolvable)?;
    cube.apply(turn);
    Ok(())
}

fn solve_top_edges(cube: &mut Cube) -> Result<(), Error> {
    let ops: Vec<Op> = (0..4)
        .flat_map(|frame| {
            [U_PERM_A, U_PERM_B].map(|alg| Op {
                turn: "",
                alg: turn_frame(alg, frame),
            })
        })
        .collect();
    let solved = |s: &State| s == SOLVED;
    let path = search_ops(&cube.state, &ops, |s| aligned_after(s, solved), 3)?;
    apply_ops(cube, &path);
    let turn = turn_until(&cube.state, solved).ok_or_else(unsolvable)?;
    cube.apply(turn);
    Ok(())
}

/// Gộp các nước liên tiếp cùng mặt (U U → U2, U U' → bỏ), như `simplifyMoves`.
fn simplify_moves(moves: &[String]) -> Vec<String> {
    let mut out: Vec<(u8, u8)> = Vec::new();
    for mv in moves {
        let face = mv.as_bytes()[0];
        let turns = if mv.ends_with('\'') {
            3
        } else if mv.ends_with('2') {
            2
        } else {
            1
        };
        if let Some(last) = out.last_mut() {
            if last.0 == face {
                last.1 = (last.1 + turns) % 4;
                if last.1 == 0 {
                    out.pop();
                }
                continue;
            }
        }
        out.push((face, turns));
    }
    out.into_iter()
        .map(|(face, turns)| {
            let f = face as char;
            match turns {
                1 => f.to_string(),
                2 => format!("{f}2"),
                _ => format!("{f}'"),
            }
        })
        .collect()
}

type Stage = fn(&mut Cube) -> Result<(), Error>;

/// Giải trạng thái 54 nhãn dán (tầng 1 là mặt U); lời giải gồm hai `x2` đầu và cuối.
pub fn solve_beginner(facelets: &[u8]) -> Result<Solution, Error> {
    let state: State = facelets.try_into().map_err(|_| unsolvable())?;
    if &state == SOLVED {
        return Ok(Solution {
            moves: Vec::new(),
            phases: Vec::new(),
        });
    }
    let swap = |l: u8| match l {
        b'U' => b'D',
        b'D' => b'U',
        b'F' => b'B',
        b'B' => b'F',
        other => other,
    };
    let flipped = apply_alg(&state, "x2").map(swap);
    let mut cube = Cube {
        state: flipped,
        moves: Vec::new(),
    };
    let mut phases = vec![Phase::new("lblFlip", vec!["x2".into()])];
    let stages: [(&str, Stage); 8] = [
        ("lblDaisy", solve_daisy),
        ("lblCross", solve_cross),
        ("lblCorners", solve_corners),
        ("lblMiddle", solve_middle),
        ("lblTopCross", solve_top_cross),
        ("lblTopOrient", solve_top_orient),
        ("lblTopCorners", solve_top_corners),
        ("lblTopEdges", solve_top_edges),
    ];
    for (name, run) in stages {
        cube.moves.clear();
        run(&mut cube)?;
        phases.push(Phase::new(name, simplify_moves(&cube.moves)));
    }
    phases.push(Phase::new("lblFlipBack", vec!["x2".into()]));
    let solution = Solution::from_phases(phases);
    if &apply_alg(&state, &solution.moves.join(" ")) != SOLVED {
        return Err(unsolvable());
    }
    Ok(solution)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn solves_scrambles() {
        for scramble in [
            "R U F' L2 D B' R2 U' F D2",
            "F2 L' U B R' D2 L F' U2 R B2",
            "U",
        ] {
            let state = apply_alg(SOLVED, scramble);
            let solution = solve_beginner(&state).unwrap();
            assert_eq!(
                &apply_alg(&state, &solution.moves.join(" ")),
                SOLVED,
                "{scramble}"
            );
        }
        assert!(solve_beginner(SOLVED).unwrap().moves.is_empty());
    }
}
