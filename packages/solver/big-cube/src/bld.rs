//! 5×5, 6×6 và 7×7 BLD, port từ `bigCubeBld.ts`: mỗi orbit có một mảnh đệm cố định, lần theo chu trình cho dãy
//! đích (memo), mỗi cặp đích là một 3-cycle. Parity: tổ hợp R, 2R, 3R ít nước nhất làm mọi hoán vị đều chẵn.

use crate::model::{Orbit, State};
use crate::nxn::state_from_str;
use crate::ops::{fix_orientation, permutation_sign, run_plan, simplify_tokens, OrbitStep};
use crate::solver::{center_home, kit_for, Kit};
use crate::{Error, Phase, Solution};

const PARITY_OPTIONS: [&[&str]; 8] = [
    &[],
    &["R"],
    &["3R"],
    &["2R"],
    &["R", "3R"],
    &["R", "2R"],
    &["3R", "2R"],
    &["R", "3R", "2R"],
];

fn buffer_of(kit: &Kit, orbit: &Orbit, name: &str) -> usize {
    (0..orbit.pieces.len())
        .find(|&i| kit.model.name(orbit, i) == name)
        .unwrap_or(0)
}

struct Bld<'k> {
    kit: &'k Kit,
    state: State,
    phases: Vec<Phase>,
}

impl Bld<'_> {
    fn names(&self, orbit: &Orbit, steps: &[OrbitStep]) -> String {
        let model = &self.kit.model;
        steps
            .iter()
            .map(|s| {
                format!(
                    "{} {}",
                    model.name(orbit, s.first),
                    model.name(orbit, s.second)
                )
            })
            .collect::<Vec<_>>()
            .join(", ")
    }

    fn permute(
        &mut self,
        orbits: &[usize],
        label: &str,
        buffer_name: &str,
        name: &str,
    ) -> Result<(), Error> {
        let kit = self.kit;
        let mut moves = Vec::new();
        let mut notes = Vec::new();
        for &o in orbits {
            let orbit = kit.orbit(o);
            let mut home = kit.model.piece_homes(orbit, &self.state)?;
            let buffer = buffer_of(kit, orbit, buffer_name);
            let result = run_plan(kit.n, orbit, &mut self.state, &mut home, Some(buffer), true)?;
            moves.extend(result.moves);
            if !result.steps.is_empty() {
                notes.push(format!(
                    "{label} {}: {}",
                    kit.model.name(orbit, buffer),
                    self.names(orbit, &result.steps)
                ));
            }
        }
        self.phases
            .push(Phase::with_note(name, moves, notes.join(" · ")));
        Ok(())
    }

    fn orient(&mut self, o: usize, name: &str) -> Result<(), Error> {
        let kit = self.kit;
        let orbit = kit.orbit(o);
        let fixed = fix_orientation(kit.n, orbit, &mut self.state, None, None)?;
        let note = fixed
            .pairs
            .iter()
            .map(|&(a, b)| format!("{} {}", kit.model.name(orbit, a), kit.model.name(orbit, b)))
            .collect::<Vec<_>>()
            .join(", ");
        self.phases.push(Phase::with_note(name, fixed.moves, note));
        Ok(())
    }

    fn centers(&mut self, orbits: &[usize], name: &str) -> Result<(), Error> {
        let kit = self.kit;
        let mut moves = Vec::new();
        let mut notes = Vec::new();
        for &o in orbits {
            let orbit = kit.orbit(o);
            let mut home = center_home(kit, orbit, &self.state, &[0, 1, 2, 3, 4, 5])?;
            let result = run_plan(kit.n, orbit, &mut self.state, &mut home, Some(0), true)?;
            moves.extend(result.moves);
            if !result.steps.is_empty() {
                notes.push(format!(
                    "{}: {}",
                    kit.model.name(orbit, 0),
                    self.names(orbit, &result.steps)
                ));
            }
        }
        self.phases
            .push(Phase::with_note(name, moves, notes.join(" · ")));
        Ok(())
    }
}

pub fn solve_bld(n: usize, facelets: &str) -> Result<Solution, Error> {
    if n == 4 {
        return crate::four_bld::solve_four_bld(facelets);
    }
    let kit = kit_for(n)?;
    let model = &kit.model;
    let unsolvable = || Error::Unsolvable("Không giải được trạng thái này".into());
    if facelets.len() != model.size {
        return Err(unsolvable());
    }
    let raw = state_from_str(facelets).ok_or_else(unsolvable)?;
    let rotation = model.rotation_to_fixed_centers(&raw)?;
    let state = model.apply(&raw, &rotation)?;
    let mut bld = Bld {
        kit: &kit,
        state,
        phases: vec![Phase::new("bldRotate", rotation)],
    };

    let mut sign_orbits = vec![kit.corner];
    sign_orbits.extend(kit.midge);
    sign_orbits.extend(kit.wings.iter().copied());
    let mut parity: Option<Vec<String>> = None;
    for option in PARITY_OPTIONS {
        let toks: Vec<String> = option.iter().map(|s| s.to_string()).collect();
        let moved = model.apply(&bld.state, &toks)?;
        let mut even = true;
        for &o in &sign_orbits {
            if permutation_sign(&model.piece_homes(kit.orbit(o), &moved)?) != 0 {
                even = false;
                break;
            }
        }
        if even {
            bld.state = moved;
            parity = Some(toks);
            break;
        }
    }
    let parity = parity.ok_or_else(unsolvable)?;
    let note = parity.join(" ");
    bld.phases.push(Phase::with_note("bldParity", parity, note));

    bld.permute(&kit.wings, "wing", "UFr", "bldWings")?;
    if let Some(m) = kit.midge {
        bld.permute(&[m], "midge", "UF", "bldMidges")?;
        bld.orient(m, "bldFlip")?;
    }
    bld.permute(&[kit.corner], "corner", "UFR", "bldCorners")?;
    bld.orient(kit.corner, "bldTwist")?;
    if n == 5 {
        bld.centers(&[kit.centers[0]], "bldXCenters")?;
        bld.centers(&[kit.centers[1]], "bldTCenters")?;
    } else {
        bld.centers(&kit.centers, "bldCenters")?;
    }
    if !model.is_solved(&bld.state) {
        return Err(unsolvable());
    }
    let kept: Vec<Phase> = bld
        .phases
        .into_iter()
        .filter(|p| !p.moves.is_empty())
        .map(|p| Phase {
            moves: simplify_tokens(&p.moves),
            ..p
        })
        .collect();
    Ok(Solution::from_phases(kept))
}
