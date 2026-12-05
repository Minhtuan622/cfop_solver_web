//! Bộ giải khối lớn qua cầu nối solver-wasm (CFOP thật cho khối 3×3 cuối): lời giải phải đưa khối về trạng thái đã giải.

use std::time::Instant;

use big_cube::model::get_model;
use big_cube::nxn::{solved_state, state_from_str};
use big_cube::state_from_scramble;
use solver_wasm::big::{solve_bld, solve_method};

const FACES: [&str; 6] = ["U", "R", "F", "D", "L", "B"];

/// Cùng bộ sinh scramble với `bigCubeSolver.test.ts`.
fn random_scramble(seed: u32, length: usize) -> String {
    let mut value: u32 = seed.wrapping_mul(7919).wrapping_add(13);
    let mut next = || {
        value = value.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        f64::from(value) / 2f64.powi(32)
    };
    let mut out = Vec::new();
    for _ in 0..length {
        let face = FACES[(next() * 6.0) as usize];
        let kind = next();
        let depth = if kind < 0.25 {
            "2"
        } else if kind < 0.4 {
            "3"
        } else {
            ""
        };
        let wide = if depth.is_empty() && kind > 0.6 {
            "w"
        } else {
            ""
        };
        let suffix = ["", "'", "2"][(next() * 3.0) as usize];
        out.push(format!("{depth}{face}{wide}{suffix}"));
    }
    out.join(" ")
}

fn check(n: usize, scramble: &str, moves: &[String]) {
    let model = get_model(n);
    let start = state_from_str(&state_from_scramble(n, scramble).unwrap()).unwrap();
    let end = model.apply(&start, moves).unwrap();
    assert_eq!(end, solved_state(n), "{n}: {scramble}");
}

#[test]
fn methods_solve_random_scrambles() {
    for n in 5..=7 {
        for method in ["red", "yau", "hoya"] {
            let t = Instant::now();
            for seed in 1..=4 {
                let scramble = random_scramble(seed, 60);
                let facelets = state_from_scramble(n, &scramble).unwrap();
                let solution = solve_method(n, method, &facelets, None).unwrap();
                check(n, &scramble, &solution.moves);
            }
            eprintln!("{n} {method}: {:?} / 4 solves", t.elapsed());
        }
    }
}

#[test]
fn bld_solves_random_scrambles() {
    for n in 5..=7 {
        let mut t = Instant::now();
        for seed in 1..=5 {
            let scramble = random_scramble(seed, 60);
            let facelets = state_from_scramble(n, &scramble).unwrap();
            let solution = solve_bld(n, &facelets).unwrap();
            check(n, &scramble, &solution.moves);
            if seed == 1 {
                eprintln!("{n} bld first: {:?}", t.elapsed());
                t = Instant::now();
            }
        }
        eprintln!("{n} bld warm: {:?} / 4 solves", t.elapsed());
    }
}

#[test]
fn solved_cube_needs_no_moves() {
    for n in 5..=7 {
        let facelets = big_cube::nxn::state_to_string(&solved_state(n));
        assert!(solve_bld(n, &facelets).unwrap().moves.is_empty());
        assert!(solve_method(n, "red", &facelets, None)
            .unwrap()
            .moves
            .is_empty());
    }
}

#[test]
fn rejects_bad_input() {
    assert_eq!(solve_bld(5, "UUU").unwrap_err().code(), "unsolvable");
    assert_eq!(
        solve_method(4, "red", "", None).unwrap_err().code(),
        "unsolvable"
    );
    assert_eq!(
        solve_method(5, "zz", "", None).unwrap_err().code(),
        "invalid_input"
    );
}
