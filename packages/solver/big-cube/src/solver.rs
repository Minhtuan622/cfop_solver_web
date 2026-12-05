//! Reduction, Yau và Hoya cho 5×5, 6×6, 7×7, port từ `bigCubeSolver.ts`. Mọi bước dùng 3-cycle thuần theo orbit
//! nên các mảnh đã xong không bị phá. Khối 3×3 cuối do `ThreeSolver` (CFOP Rust) giải.

use std::rc::Rc;

use crate::model::{get_model, Model, Orbit, State};
use crate::nxn::{parse_moves, solved_state, state_from_str, FACE_LETTERS};
use crate::ops::{fix_orientation, permutation_sign, run_plan, simplify_tokens};
use crate::three::three_by_three_parity;
use crate::{Error, Phase, Solution};

const U: u8 = 0;
const R: u8 = 1;
const F: u8 = 2;
const D: u8 = 3;
const L: u8 = 4;
const B: u8 = 5;

/// Giải khối 3×3 (54 nhãn dán, cross ở D), trả về các giai đoạn CFOP thô (`cross`, `f2l...`, `oll`, `pll`).
pub type ThreeSolver<'a> = dyn FnMut(&str) -> Result<Vec<Phase>, Error> + 'a;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Method {
    Red,
    Yau,
    Hoya,
}

impl Method {
    pub fn parse(text: &str) -> Option<Method> {
        match text {
            "red" => Some(Method::Red),
            "yau" => Some(Method::Yau),
            "hoya" => Some(Method::Hoya),
            _ => None,
        }
    }
}

pub struct Kit {
    pub n: usize,
    pub model: Rc<Model>,
    pub corner: usize,
    pub wings: Vec<usize>,
    pub midge: Option<usize>,
    pub centers: Vec<usize>,
}

impl Kit {
    pub fn orbit(&self, index: usize) -> &Orbit {
        &self.model.orbits[index]
    }
}

pub fn kit_for(n: usize) -> Result<Kit, Error> {
    if !(5..=7).contains(&n) {
        return Err(Error::Unsolvable(format!("Chưa hỗ trợ {n}×{n}")));
    }
    let model = get_model(n);
    let by = |labels: &[&str]| -> Result<Vec<usize>, Error> {
        labels
            .iter()
            .map(|l| model.orbit_by_label(l).map(|o| o.index))
            .collect()
    };
    let (wings, midge, centers) = match n {
        5 => (
            by(&["wing2"])?,
            Some(model.orbit_by_label("midge")?.index),
            by(&["center:2,2", "center:0,2"])?,
        ),
        7 => (
            by(&["wing4", "wing2"])?,
            Some(model.orbit_by_label("midge")?.index),
            by(&[
                "center:4,4",
                "center:2,2",
                "center:0,4",
                "center:0,2",
                "center:2,4",
                "center:2,4#2",
            ])?,
        ),
        _ => (
            by(&["wing1", "wing3"])?,
            None,
            by(&["center:1,1", "center:3,3", "center:1,3", "center:1,3#2"])?,
        ),
    };
    Ok(Kit {
        n,
        corner: model.corner,
        model,
        wings,
        midge,
        centers,
    })
}

fn face_set(model: &Model, orbit: &Orbit, id: usize) -> Vec<u8> {
    let mut faces: Vec<u8> = orbit.pieces[id]
        .iter()
        .map(|&s| model.face_of(s as usize))
        .collect();
    crate::sort_by(&mut faces, |a, b| a < b);
    faces
}

fn edge_ids(model: &Model, orbit: &Orbit, a: u8, b: u8) -> Vec<usize> {
    let key = if a < b { vec![a, b] } else { vec![b, a] };
    (0..orbit.pieces.len())
        .filter(|&id| face_set(model, orbit, id) == key)
        .collect()
}

fn fix_free_parity(
    home: &mut [usize],
    movable: impl Fn(usize) -> bool,
    label: &str,
) -> Result<(), Error> {
    if permutation_sign(home) == 0 {
        return Ok(());
    }
    let free: Vec<usize> = (0..home.len())
        .filter(|&id| home[id] == id && movable(id))
        .collect();
    if free.len() < 2 {
        return Err(Error::Parity(label.into()));
    }
    home.swap(free[0], free[1]);
    Ok(())
}

/// Mục tiêu cho tâm của các mặt `faces`; mọi mảnh cùng màu như nhau nên gán chẵn.
pub fn center_home(
    kit: &Kit,
    orbit: &Orbit,
    state: &[u8],
    faces: &[u8],
) -> Result<Vec<usize>, Error> {
    let model = &kit.model;
    let total = orbit.pieces.len();
    let face_of_id = |id: usize| model.face_of(orbit.pieces[id][0] as usize);
    let color_of = |id: usize| state[orbit.pieces[id][0] as usize];
    let goals: Vec<bool> = (0..total)
        .map(|id| faces.contains(&face_of_id(id)))
        .collect();
    let wrong: Vec<usize> = (0..total)
        .filter(|&id| goals[id] && color_of(id) != face_of_id(id))
        .collect();
    let is_wrong = |id: usize| wrong.contains(&id);
    let mut home: Vec<usize> = (0..total).collect();
    let mut sources: Vec<usize> = Vec::new();
    for &face in faces {
        let need: Vec<usize> = wrong
            .iter()
            .copied()
            .filter(|&id| face_of_id(id) == face)
            .collect();
        let mut candidates: Vec<usize> = (0..total)
            .filter(|&id| color_of(id) == face && !(goals[id] && !is_wrong(id)))
            .collect();
        crate::sort_by(&mut candidates, |&a, &b| is_wrong(a) && !is_wrong(b));
        for (index, &goal) in need.iter().enumerate() {
            let &source = candidates
                .get(index)
                .ok_or_else(|| Error::Unsolvable("Thiếu mảnh tâm".into()))?;
            home[source] = goal;
            if !sources.contains(&source) {
                sources.push(source);
            }
        }
    }
    let displaced: Vec<usize> = wrong
        .iter()
        .copied()
        .filter(|id| !sources.contains(id))
        .collect();
    let vacated: Vec<usize> = sources
        .iter()
        .copied()
        .filter(|&id| !is_wrong(id))
        .collect();
    for (index, &id) in displaced.iter().enumerate() {
        home[id] = vacated[index];
    }
    if permutation_sign(&home) == 1 {
        let mut pair = None;
        'a: for a in 0..total {
            for b in a + 1..total {
                if color_of(a) == color_of(b) && home[a] != a && home[b] != b {
                    pair = Some((a, b));
                    break 'a;
                }
            }
        }
        if pair.is_none() {
            'b: for a in 0..total {
                for b in a + 1..total {
                    if color_of(a) == color_of(b) {
                        pair = Some((a, b));
                        break 'b;
                    }
                }
            }
        }
        let (a, b) = pair.ok_or_else(|| Error::Unsolvable("Không đổi được chẵn lẻ tâm".into()))?;
        home.swap(a, b);
    }
    Ok(home)
}

/// Mảnh `g` phải về vị trí `g`; mảnh bị đẩy ra về chỗ trống.
fn exact_home(
    identity_at: &[usize],
    goals: &[usize],
    movable: impl Fn(usize) -> bool,
    label: &str,
) -> Result<Vec<usize>, Error> {
    let total = identity_at.len();
    let mut home: Vec<usize> = (0..total).collect();
    let mut sources: Vec<usize> = Vec::new();
    let wrong: Vec<usize> = goals
        .iter()
        .copied()
        .filter(|&g| identity_at[g] != g)
        .collect();
    for &goal in &wrong {
        let source = identity_at
            .iter()
            .position(|&i| i == goal)
            .ok_or_else(|| Error::Invalid("Trạng thái không hợp lệ (cạnh)".into()))?;
        home[source] = goal;
        if !sources.contains(&source) {
            sources.push(source);
        }
    }
    let displaced: Vec<usize> = wrong
        .iter()
        .copied()
        .filter(|g| !sources.contains(g))
        .collect();
    let vacated: Vec<usize> = sources
        .iter()
        .copied()
        .filter(|id| !goals.contains(id) || !wrong.contains(id))
        .collect();
    for (index, &id) in displaced.iter().enumerate() {
        home[id] = vacated[index];
    }
    if permutation_sign(&home) == 1 {
        if displaced.len() >= 2 {
            let (a, b) = (displaced[0], displaced[1]);
            home.swap(a, b);
        } else {
            fix_free_parity(&mut home, |id| movable(id) && !goals.contains(&id), label)?;
        }
    }
    Ok(home)
}

fn pairing_home(kit: &Kit, wing: &Orbit, state: &[u8]) -> Result<Vec<usize>, Error> {
    let model = &kit.model;
    let midge = kit.orbit(
        kit.midge
            .ok_or_else(|| Error::Unsolvable("Không có cạnh giữa".into()))?,
    );
    let identity_at = model.piece_homes(wing, state)?;
    let mut required = Vec::with_capacity(wing.pieces.len());
    for id in 0..wing.pieces.len() {
        let faces = face_set(model, wing, id);
        let slot = (0..midge.pieces.len())
            .find(|&m| face_set(model, midge, m) == faces)
            .ok_or_else(|| Error::Unsolvable("Cạnh giữa không hợp lệ".into()))?;
        let color_on = |face: u8| {
            let sticker = midge.pieces[slot]
                .iter()
                .find(|&&s| model.face_of(s as usize) == face)
                .copied()
                .unwrap_or(0);
            state[sticker as usize]
        };
        let (a, b) = wing.edge_order[id];
        let wanted = (
            color_on(model.face_of(a as usize)),
            color_on(model.face_of(b as usize)),
        );
        let identity = wing
            .edge_order
            .iter()
            .position(|&(x, y)| (model.face_of(x as usize), model.face_of(y as usize)) == wanted)
            .ok_or_else(|| Error::Unsolvable("Cạnh giữa không hợp lệ".into()))?;
        required.push(identity);
    }
    let mut position_of = vec![usize::MAX; required.len()];
    for (position, &identity) in required.iter().enumerate() {
        if position_of[identity] != usize::MAX {
            return Err(Error::Unsolvable("Hai cạnh trùng nhau".into()));
        }
        position_of[identity] = position;
    }
    let home: Vec<usize> = identity_at.iter().map(|&i| position_of[i]).collect();
    if permutation_sign(&home) == 1 {
        return Err(Error::Parity("wing".into()));
    }
    Ok(home)
}

type Sigma = Vec<(u8, u8)>;

/// Khối chẵn: chọn cặp màu cho từng cạnh sao cho mỗi orbit wing chẵn và khối 3×3 sau đó hợp lệ.
fn even_pairing_homes(
    kit: &Kit,
    state: &[u8],
    locked_sides: &[u8],
) -> Result<Vec<Vec<usize>>, Error> {
    let model = &kit.model;
    let n = kit.n;
    let wings: Vec<&Orbit> = kit.wings.iter().map(|&w| kit.orbit(w)).collect();
    let identity_at: Vec<Vec<usize>> = wings
        .iter()
        .map(|o| model.piece_homes(o, state))
        .collect::<Result<_, _>>()?;
    let identity_of = |w: usize, colors: (u8, u8)| {
        wings[w]
            .edge_order
            .iter()
            .position(|&(a, b)| (model.face_of(a as usize), model.face_of(b as usize)) == colors)
            .unwrap_or(usize::MAX)
    };
    let slot_of_position: Vec<Vec<(u8, u8)>> = wings
        .iter()
        .map(|o| {
            (0..o.pieces.len())
                .map(|id| {
                    let f = face_set(model, o, id);
                    (f[0], f[1])
                })
                .collect()
        })
        .collect();
    let mut keys: Vec<(u8, u8)> = slot_of_position[0].clone();
    crate::sort_by(&mut keys, |a, b| a < b);
    keys.dedup();
    let slot_index = |key: (u8, u8)| keys.iter().position(|&k| k == key).unwrap_or(0);
    let locked: Vec<(u8, u8)> = locked_sides
        .iter()
        .map(|&s| if D < s { (D, s) } else { (s, D) })
        .collect();
    let free: Vec<usize> = (0..keys.len())
        .filter(|&k| !locked.contains(&keys[k]))
        .collect();
    let positions: Vec<Vec<(usize, usize)>> = keys
        .iter()
        .map(|&key| {
            (0..wings.len())
                .flat_map(|w| {
                    slot_of_position[w]
                        .iter()
                        .enumerate()
                        .filter(move |&(_, &slot)| slot == key)
                        .map(move |(id, _)| (w, id))
                })
                .collect()
        })
        .collect();

    let wanted = |key: (u8, u8), w: usize, id: usize, colors: (u8, u8)| {
        let (a, b) = wings[w].edge_order[id];
        let color_on = |face: u8| if face == key.0 { colors.0 } else { colors.1 };
        identity_of(
            w,
            (
                color_on(model.face_of(a as usize)),
                color_on(model.face_of(b as usize)),
            ),
        )
    };
    let placed_at = |k: usize, colors: (u8, u8)| {
        positions[k]
            .iter()
            .filter(|&&(w, id)| wanted(keys[k], w, id, colors) == identity_at[w][id])
            .count()
    };

    let mut base: Sigma = vec![(0, 0); keys.len()];
    for (k, key) in keys.iter().enumerate() {
        if locked.contains(key) {
            base[k] = *key;
        }
    }
    struct Option_ {
        slot: usize,
        pair: usize,
        colors: (u8, u8),
        score: usize,
    }
    let mut options: Vec<Option_> = Vec::new();
    for &slot in &free {
        for &pair in &free {
            let (p0, p1) = keys[pair];
            for colors in [(p0, p1), (p1, p0)] {
                options.push(Option_ {
                    slot,
                    pair,
                    colors,
                    score: placed_at(slot, colors),
                });
            }
        }
    }
    crate::sort_by(&mut options, |x, y| x.score > y.score);
    let mut slot_used = vec![false; keys.len()];
    let mut pair_used = vec![false; keys.len()];
    for option in &options {
        if slot_used[option.slot] || pair_used[option.pair] {
            continue;
        }
        slot_used[option.slot] = true;
        pair_used[option.pair] = true;
        base[option.slot] = option.colors;
    }

    let homes_of = |sigma: &Sigma| -> Vec<Vec<usize>> {
        (0..wings.len())
            .map(|w| {
                let required: Vec<usize> = (0..wings[w].pieces.len())
                    .map(|id| {
                        let key = slot_of_position[w][id];
                        wanted(key, w, id, sigma[slot_index(key)])
                    })
                    .collect();
                let mut position_of = vec![usize::MAX; required.len()];
                for (position, &identity) in required.iter().enumerate() {
                    if identity < position_of.len() {
                        position_of[identity] = position;
                    }
                }
                identity_at[w].iter().map(|&i| position_of[i]).collect()
            })
            .collect()
    };
    let half = n - 1;
    let three_by_three = |sigma: &Sigma| -> Vec<u8> {
        let at = |index: usize| match index {
            0 => 0,
            2 => half,
            _ => 1,
        };
        let mut out = Vec::with_capacity(54);
        for face in 0..6u8 {
            for row in 0..3 {
                for col in 0..3 {
                    let sticker = face as usize * n * n + at(row) * n + at(col);
                    if row != 1 && col != 1 {
                        out.push(FACE_LETTERS[state[sticker] as usize]);
                    } else if row == 1 && col == 1 {
                        out.push(FACE_LETTERS[face as usize]);
                    } else {
                        let orbit = model.orbit_of[sticker] as usize;
                        let w = kit.wings.iter().position(|&x| x == orbit).unwrap_or(0);
                        let key = slot_of_position[w][model.id_of[sticker] as usize];
                        let colors = sigma[slot_index(key)];
                        out.push(
                            FACE_LETTERS[if face == key.0 { colors.0 } else { colors.1 } as usize],
                        );
                    }
                }
            }
        }
        out
    };
    let evaluate = |sigma: &Sigma| -> Option<(Vec<Vec<usize>>, usize)> {
        let homes = homes_of(sigma);
        if homes
            .iter()
            .any(|h| h.contains(&usize::MAX) || permutation_sign(h) != 0)
        {
            return None;
        }
        let (oll, pll) = three_by_three_parity(&three_by_three(sigma));
        if oll || pll {
            return None;
        }
        let placed = (0..keys.len()).map(|k| placed_at(k, sigma[k])).sum();
        Some((homes, placed))
    };
    let flip = |sigma: &Sigma, k: usize| {
        let mut next = sigma.clone();
        next[k] = (sigma[k].1, sigma[k].0);
        next
    };
    let swap = |sigma: &Sigma, a: usize, b: usize| {
        let mut next = sigma.clone();
        next.swap(a, b);
        next
    };
    let mut candidates: Vec<Sigma> = vec![base.clone()];
    for &a in &free {
        candidates.push(flip(&base, a));
    }
    for i in 0..free.len() {
        for j in i + 1..free.len() {
            candidates.push(swap(&base, free[i], free[j]));
        }
    }
    for &a in &free {
        for i in 0..free.len() {
            for j in i + 1..free.len() {
                candidates.push(swap(&flip(&base, a), free[i], free[j]));
            }
        }
    }
    let mut best: Option<(Vec<Vec<usize>>, usize)> = None;
    for sigma in &candidates {
        if let Some(result) = evaluate(sigma) {
            if best.as_ref().is_none_or(|b| result.1 > b.1) {
                best = Some(result);
            }
        }
    }
    best.map(|b| b.0)
        .ok_or_else(|| Error::Parity("wing".into()))
}

struct Run<'k> {
    kit: &'k Kit,
    state: State,
    phases: Vec<Phase>,
}

impl Run<'_> {
    fn execute(&mut self, orbit: usize, mut home: Vec<usize>) -> Result<Vec<String>, Error> {
        if home.iter().enumerate().all(|(i, &h)| i == h) {
            return Ok(Vec::new());
        }
        Ok(run_plan(
            self.kit.n,
            self.kit.orbit(orbit),
            &mut self.state,
            &mut home,
            None,
            false,
        )?
        .moves)
    }

    fn centers(&mut self, faces: &[u8], name: &str) -> Result<(), Error> {
        let mut moves = Vec::new();
        for &orbit in &self.kit.centers {
            let home = center_home(self.kit, self.kit.orbit(orbit), &self.state, faces)?;
            moves.extend(self.execute(orbit, home)?);
        }
        self.phases.push(Phase::new(name, simplify_tokens(&moves)));
        Ok(())
    }

    fn cross(&mut self, sides: &[u8], preserved: &[u8], name: &str) -> Result<(), Error> {
        let kit = self.kit;
        let model = &kit.model;
        let cross_ids = |orbit: &Orbit, list: &[u8]| {
            list.iter()
                .flat_map(|&side| edge_ids(model, orbit, D, side))
                .collect::<Vec<_>>()
        };
        let mut moves = Vec::new();
        let goal_for = |state: &[u8],
                        orbit: &Orbit,
                        goals: &[usize],
                        keep: &[usize]|
         -> Result<Vec<usize>, Error> {
            let mut all = goals.to_vec();
            all.extend_from_slice(keep);
            exact_home(
                &model.piece_homes(orbit, state)?,
                &all,
                |id| !keep.contains(&id),
                &orbit.label,
            )
        };
        let mut midge_all = Vec::new();
        if let Some(m) = kit.midge {
            let orbit = kit.orbit(m);
            let goals = cross_ids(orbit, sides);
            let keep = cross_ids(orbit, preserved);
            let home = goal_for(&self.state, orbit, &goals, &keep)?;
            moves.extend(self.execute(m, home)?);
            midge_all = goals;
            midge_all.extend(keep);
        }
        for &w in &kit.wings {
            let orbit = kit.orbit(w);
            let home = goal_for(
                &self.state,
                orbit,
                &cross_ids(orbit, sides),
                &cross_ids(orbit, preserved),
            )?;
            moves.extend(self.execute(w, home)?);
        }
        if let Some(m) = kit.midge {
            let flips = fix_orientation(
                kit.n,
                kit.orbit(m),
                &mut self.state,
                Some(&midge_all),
                Some(&midge_all),
            )?;
            moves.extend(flips.moves);
        }
        self.phases.push(Phase::new(name, simplify_tokens(&moves)));
        Ok(())
    }

    fn edges(&mut self, name: &str, locked_sides: &[u8]) -> Result<(), Error> {
        let kit = self.kit;
        let mut moves = Vec::new();
        if kit.midge.is_some() {
            for &w in &kit.wings {
                let home = pairing_home(kit, kit.orbit(w), &self.state)?;
                moves.extend(self.execute(w, home)?);
            }
        } else {
            let homes = even_pairing_homes(kit, &self.state, locked_sides)?;
            for (index, home) in homes.into_iter().enumerate() {
                moves.extend(self.execute(kit.wings[index], home)?);
            }
        }
        self.phases.push(Phase::new(name, simplify_tokens(&moves)));
        Ok(())
    }
}

/// Trạng thái 54 nhãn dán của khối 3×3 tương ứng khi tâm và cạnh đã ghép.
pub fn reduce_to_three_by_three(n: usize, state: &[u8]) -> Vec<u8> {
    let at = |index: usize| match index {
        0 => 0,
        2 => n - 1,
        _ if n % 2 == 1 => (n - 1) / 2,
        _ => 1,
    };
    let mut out = Vec::with_capacity(54);
    for face in 0..6 {
        for row in 0..3 {
            for col in 0..3 {
                out.push(FACE_LETTERS[state[face * n * n + at(row) * n + at(col)] as usize]);
            }
        }
    }
    out
}

/// Gộp các giai đoạn CFOP thô thành cfopCross / cfopF2l / cfopOll / cfopPll (như `mapCfopPhases`).
pub fn map_cfop_phases(phases: &[Phase]) -> Vec<Phase> {
    let mut out: Vec<Phase> = Vec::new();
    for phase in phases {
        if phase.moves.is_empty() {
            continue;
        }
        let name = match phase.name.as_str() {
            "cross" => "cfopCross",
            "oll" => "cfopOll",
            "pll" => "cfopPll",
            _ => "cfopF2l",
        };
        match out.last_mut() {
            Some(last) if last.name == name => last.moves.extend(phase.moves.iter().cloned()),
            _ => out.push(Phase::new(name, phase.moves.clone())),
        }
    }
    out
}

const PARITY_PREFIXES: [&[&str]; 4] = [&[], &["2R"], &["3R"], &["2R", "3R"]];

fn plan(run: &mut Run, method: Method) -> Result<(), Error> {
    match method {
        Method::Red => {
            run.centers(&[U, R, F, D, L, B], "redCenters")?;
            run.edges("redEdges", &[])
        }
        Method::Yau => {
            run.centers(&[D, U], "yauCenters2")?;
            run.cross(&[F, R, L], &[], "yauCross3")?;
            run.centers(&[D, U, F, B, R, L], "yauCenters4")?;
            run.cross(&[B], &[F, R, L], "yauCross4")?;
            run.edges("yauEdges", &[F, R, L, B])
        }
        Method::Hoya => {
            run.centers(&[R, L, D, B], "hoyaCenters4")?;
            run.cross(&[F, R, L, B], &[], "hoyaCross")?;
            run.centers(&[R, L, D, B, U, F], "hoyaCenters2")?;
            run.edges("hoyaEdges", &[F, R, L, B])
        }
    }
}

fn attempt(
    kit: &Kit,
    method: Method,
    start: &[u8],
    prefix: &[String],
    three: &mut ThreeSolver,
) -> Result<Vec<Phase>, Error> {
    let model = &kit.model;
    let mut run = Run {
        kit,
        state: model.apply(start, prefix)?,
        phases: Vec::new(),
    };
    if !prefix.is_empty() {
        run.phases.push(Phase::new("bigParity", prefix.to_vec()));
    }
    if let Some(m) = kit.midge {
        let corner_sign = permutation_sign(&model.piece_homes(kit.orbit(kit.corner), &run.state)?);
        let midge_sign = permutation_sign(&model.piece_homes(kit.orbit(m), &run.state)?);
        if corner_sign != midge_sign {
            return Err(Error::Parity("midge".into()));
        }
    }
    plan(&mut run, method)?;
    let reduced = reduce_to_three_by_three(kit.n, &run.state);
    let reduced: [u8; 54] = reduced
        .try_into()
        .map_err(|_| Error::Unsolvable("Không giải được trạng thái này".into()))?;
    // Như `solveThreeByThree`: CFOP lỗi thì rơi về layer-by-layer; LBL cũng lỗi thì dừng hẳn (không thử tiền tố khác).
    let three_solution = crate::four::solve_three(kit.n, &reduced, three).map_err(|e| match e {
        Error::Unsolvable(m) | Error::Parity(m) => Error::ThreeByThree(m),
        other => other,
    })?;
    let three_phases = three_solution.phases;
    let all = three_solution.moves;
    let final_state = model.apply(&run.state, &all)?;
    if !model.is_solved(&final_state) {
        return Err(Error::Unsolvable("Không giải được trạng thái này".into()));
    }
    run.phases.extend(three_phases);
    Ok(run.phases)
}

/// Giải trạng thái 4×4–7×7 (chuỗi URFDLB) bằng Reduction, Yau hoặc Hoya.
pub fn solve_method(
    n: usize,
    method: Method,
    facelets: &str,
    three: &mut ThreeSolver,
) -> Result<Solution, Error> {
    if n == 4 {
        return match method {
            Method::Red => crate::four::solve_reduction(facelets),
            Method::Yau => {
                crate::four::solve_yau_hoya(crate::four::FourMethod::Yau, facelets, three)
            }
            Method::Hoya => {
                crate::four::solve_yau_hoya(crate::four::FourMethod::Hoya, facelets, three)
            }
        };
    }
    let kit = kit_for(n)?;
    if facelets.len() != kit.model.size {
        return Err(Error::Unsolvable("Không giải được trạng thái này".into()));
    }
    let raw = state_from_str(facelets)
        .ok_or_else(|| Error::Unsolvable("Không giải được trạng thái này".into()))?;
    let rotation = kit.model.rotation_to_fixed_centers(&raw)?;
    let start = kit.model.apply(&raw, &rotation)?;
    let mut last_error = Error::Unsolvable("Không giải được trạng thái này".into());
    for prefix in PARITY_PREFIXES {
        let prefix: Vec<String> = prefix.iter().map(|s| s.to_string()).collect();
        match attempt(&kit, method, &start, &prefix, three) {
            Ok(phases) => {
                let mut all = vec![Phase::new("redRotate", rotation.clone())];
                all.extend(phases);
                return Ok(Solution::from_phases(all));
            }
            Err(e @ (Error::Unsolvable(_) | Error::Parity(_))) => last_error = e,
            Err(e) => return Err(e),
        }
    }
    Err(last_error)
}

/// Trạng thái sau khi đánh scramble lên khối đã giải.
pub fn state_from_scramble(n: usize, scramble: &str) -> Result<String, Error> {
    let tokens = parse_moves(scramble);
    if tokens.is_empty() {
        return Err(Error::Invalid("empty".into()));
    }
    let model = get_model(n);
    let state = model.apply(&solved_state(n), &tokens)?;
    Ok(crate::nxn::state_to_string(&state))
}
