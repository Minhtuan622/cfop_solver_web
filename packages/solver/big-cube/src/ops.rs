//! Thư viện 3-cycle, lập kế hoạch chu trình với buffer và sửa xoắn/lật, port từ `bigCubeOps.ts`.
//!
//! Mỗi macro gốc chỉ đổi đúng ba mảnh cùng orbit, nên "T, macro, T⁻¹" cũng chỉ đổi ba mảnh. BFS trên bộ ba nhãn
//! dán gốc cho chuỗi T ngắn nhất tới mọi bộ ba. Khác bản TypeScript: các cách làm một lớp chu trình được đánh
//! chỉ mục sẵn (`by_class`) và cache, thay vì duyệt lại toàn bộ thư viện mỗi lần sửa xoắn. Thứ tự duyệt giữ nguyên
//! nên kết quả giống hệt.

use std::cell::RefCell;
use std::rc::Rc;

use crate::macros::macros_for;
use crate::model::{get_model, inverse_perm, Model, Orbit, OrbitKind, Perm, State};
use crate::Error;

pub fn invert_token(token: &str) -> String {
    if let Some(stripped) = token.strip_suffix('\'') {
        stripped.to_owned()
    } else if token.ends_with('2') {
        token.to_owned()
    } else {
        format!("{token}'")
    }
}

pub fn invert_tokens(tokens: &[String]) -> Vec<String> {
    tokens.iter().rev().map(|t| invert_token(t)).collect()
}

fn split_turns(token: &str) -> (&str, u8) {
    if let Some(base) = token.strip_suffix('\'') {
        (base, 3)
    } else if let Some(base) = token.strip_suffix('2') {
        (base, 2)
    } else {
        (token, 1)
    }
}

/// Gộp các nước liên tiếp cùng lớp (R R → R2, R R' → bỏ), như `simplifyTokens`.
pub fn simplify_tokens(tokens: &[String]) -> Vec<String> {
    let mut out: Vec<(&str, u8)> = Vec::new();
    for token in tokens {
        let (base, turns) = split_turns(token);
        if let Some(last) = out.last_mut() {
            if last.0 == base {
                last.1 = (last.1 + turns) % 4;
                if last.1 == 0 {
                    out.pop();
                }
                continue;
            }
        }
        out.push((base, turns));
    }
    out.into_iter()
        .map(|(base, turns)| match turns {
            1 => base.to_owned(),
            2 => format!("{base}2"),
            _ => format!("{base}'"),
        })
        .collect()
}

pub fn tokens(text: &str) -> Vec<String> {
    text.split(' ').map(str::to_owned).collect()
}

struct Base {
    tokens: Vec<String>,
    /// Hoán vị của macro: nhãn dán `i` sang `perm[i]`.
    perm: Vec<u16>,
    next: [usize; 3],
    /// Nhãn dán của orbit; key của bộ ba là `(a·m + b)·m + c` theo chỉ số cục bộ trong danh sách này.
    stickers: Vec<u16>,
    /// Theo key: key cha (`ROOT` ở gốc, `UNSEEN` nếu chưa gặp), chỉ số nước chuẩn bị, độ sâu.
    parent: Vec<u32>,
    via: Vec<u16>,
    depth: Vec<u16>,
    /// Các key theo thứ tự BFS gặp (như thứ tự chèn của Map trong JS).
    order: Vec<u32>,
}

const ROOT: u32 = u32::MAX - 1;
const UNSEEN: u32 = u32::MAX;

struct Entry {
    base: usize,
    key: u32,
    depth: u16,
}

pub struct Library {
    model: Rc<Model>,
    setups: Vec<String>,
    forward: Vec<Perm>,
    inverses: Vec<Vec<u16>>,
    bases: Vec<Base>,
    pieces: usize,
    /// Theo chỉ số lớp chu trình: cách rẻ nhất (base, key, cost).
    best: Vec<Option<(usize, u32, u32)>>,
    /// Mọi cách làm từng lớp chu trình, theo thứ tự duyệt của bản TS; dựng khi cần sửa xoắn/lật.
    by_class: RefCell<Option<Rc<Vec<Vec<Entry>>>>>,
    /// Theo bộ ba có thứ tự (a, b, c): các cách làm chu trình đó, đã tính xoắn/lật.
    ops_cache: RefCell<Vec<Option<Rc<Vec<OrientationOp>>>>>,
}

fn setup_moves_for(n: usize) -> Vec<String> {
    let mut out = Vec::new();
    for face in "RUFLDB".chars() {
        for suffix in ["", "'", "2"] {
            out.push(format!("{face}{suffix}"));
        }
    }
    for face in "RUF".chars() {
        for depth in 2..n {
            for suffix in ["", "'", "2"] {
                out.push(format!("{depth}{face}{suffix}"));
            }
        }
    }
    out
}

fn class_index(pieces: usize, [a, b, c]: [usize; 3]) -> usize {
    (a * pieces + b) * pieces + c
}

fn class_key(a: usize, b: usize, c: usize) -> [usize; 3] {
    let min = a.min(b).min(c);
    if a == min {
        [a, b, c]
    } else if b == min {
        [b, c, a]
    } else {
        [c, a, b]
    }
}

fn build_base(
    model: &Model,
    orbit: &Orbit,
    inverses: &[Vec<u16>],
    source: &str,
) -> Result<Option<Base>, Error> {
    let toks = tokens(source);
    let perm = model.compose(&toks)?;
    let moved: Vec<usize> = (0..model.size).filter(|&s| perm[s] as usize != s).collect();
    if moved.is_empty()
        || moved
            .iter()
            .any(|&s| model.orbit_of[s] != orbit.index as i16)
    {
        return Ok(None);
    }
    let mut ids: Vec<i16> = moved.iter().map(|&s| model.id_of[s]).collect();
    crate::sort_by(&mut ids, |a, b| a < b);
    ids.dedup();
    if ids.len() != 3 {
        return Ok(None);
    }
    let roots: Vec<usize> = ids
        .iter()
        .map(|&id| {
            *moved
                .iter()
                .find(|&&s| model.id_of[s] == id)
                .expect("moved sticker")
        })
        .collect();
    let mut next = [0usize; 3];
    for (i, &root) in roots.iter().enumerate() {
        let target = model.id_of[perm[root] as usize];
        match ids.iter().position(|&id| id == target) {
            Some(p) if p != i => next[i] = p,
            _ => return Ok(None),
        }
    }
    if next[0] == next[1] || next[1] == next[2] || next[0] == next[2] {
        return Ok(None);
    }
    let stickers: Vec<u16> = orbit.pieces.iter().flatten().copied().collect();
    let mut local = vec![u32::MAX; model.size];
    for (i, &s) in stickers.iter().enumerate() {
        local[s as usize] = i as u32;
    }
    let m = stickers.len() as u32;
    // Nước chuẩn bị theo chỉ số cục bộ (orbit đóng với mọi nước đi).
    let moves: Vec<Vec<u32>> = inverses
        .iter()
        .map(|inv| {
            stickers
                .iter()
                .map(|&s| local[inv[s as usize] as usize])
                .collect()
        })
        .collect();
    let total = (m * m * m) as usize;
    let mut parent = vec![UNSEEN; total];
    let mut via = vec![0u16; total];
    let mut depth = vec![0u16; total];
    let key_of = |a: u32, b: u32, c: u32| (a * m + b) * m + c;
    let r = roots.iter().map(|&s| local[s]).collect::<Vec<_>>();
    let start = key_of(r[0], r[1], r[2]);
    parent[start as usize] = ROOT;
    let mut order = vec![start];
    let mut head = 0;
    while head < order.len() {
        let from = order[head];
        head += 1;
        let (x, y, z) = (from / (m * m), (from / m) % m, from % m);
        let d = depth[from as usize] + 1;
        for (index, mv) in moves.iter().enumerate() {
            let key = key_of(mv[x as usize], mv[y as usize], mv[z as usize]) as usize;
            if parent[key] != UNSEEN {
                continue;
            }
            parent[key] = from;
            via[key] = index as u16;
            depth[key] = d;
            order.push(key as u32);
        }
    }
    Ok(Some(Base {
        tokens: toks,
        perm,
        next,
        stickers,
        parent,
        via,
        depth,
        order,
    }))
}

impl Library {
    fn build(n: usize, orbit: &Orbit) -> Result<Library, Error> {
        let model = get_model(n);
        let setups = setup_moves_for(n);
        let inverses: Vec<Vec<u16>> = setups
            .iter()
            .map(|t| model.perm(t).map(|p| inverse_perm(&p)))
            .collect::<Result<_, _>>()?;
        let mut sources = Vec::new();
        for source in macros_for(n, &orbit.label) {
            sources.push(source.to_string());
            sources.push(invert_tokens(&tokens(source)).join(" "));
        }
        let mut bases: Vec<Base> = Vec::new();
        let mut seen: Vec<(u32, [usize; 3])> = Vec::new();
        for source in &sources {
            let Some(base) = build_base(&model, orbit, &inverses, source)? else {
                continue;
            };
            let signature = (base.order[0], base.next);
            if seen.contains(&signature) {
                continue;
            }
            seen.push(signature);
            bases.push(base);
        }
        let pieces = orbit.pieces.len();
        let mut best: Vec<Option<(usize, u32, u32)>> = vec![None; pieces * pieces * pieces];
        for (bi, base) in bases.iter().enumerate() {
            for &key in &base.order {
                let depth = base.depth[key as usize];
                let cls = class_index(pieces, cycle_class(&model, base, key));
                let cost = u32::from(depth) * 2 + base.tokens.len() as u32;
                match best[cls] {
                    Some((_, _, c)) if c <= cost => {}
                    _ => best[cls] = Some((bi, key, cost)),
                }
            }
        }
        let forward = setups
            .iter()
            .map(|t| model.perm(t))
            .collect::<Result<_, _>>()?;
        Ok(Library {
            model,
            setups,
            forward,
            inverses,
            bases,
            pieces,
            best,
            by_class: RefCell::new(None),
            ops_cache: RefCell::new(vec![None; pieces * pieces * pieces]),
        })
    }

    fn by_class(&self) -> Rc<Vec<Vec<Entry>>> {
        if let Some(index) = self.by_class.borrow().as_ref() {
            return index.clone();
        }
        let p = self.pieces;
        let mut index: Vec<Vec<Entry>> = (0..p * p * p).map(|_| Vec::new()).collect();
        for (bi, base) in self.bases.iter().enumerate() {
            for &key in &base.order {
                let cls = class_index(p, cycle_class(&self.model, base, key));
                index[cls].push(Entry {
                    base: bi,
                    key,
                    depth: base.depth[key as usize],
                });
            }
        }
        let index = Rc::new(index);
        *self.by_class.borrow_mut() = Some(index.clone());
        index
    }

    fn op_tokens(&self, base: usize, key: u32) -> Vec<String> {
        let base = &self.bases[base];
        let mut setup: Vec<String> = Vec::new();
        let mut at = key;
        while base.parent[at as usize] != ROOT {
            setup.push(self.setups[base.via[at as usize] as usize].clone());
            at = base.parent[at as usize];
        }
        let mut all = setup.clone();
        all.extend(base.tokens.iter().cloned());
        all.extend(invert_tokens(&setup));
        simplify_tokens(&all)
    }
}

fn cycle_class(model: &Model, base: &Base, key: u32) -> [usize; 3] {
    let m = base.stickers.len() as u32;
    let ids = [key / (m * m), (key / m) % m, key % m]
        .map(|i| model.id_of[base.stickers[i as usize] as usize] as usize);
    class_key(ids[0], ids[base.next[0]], ids[base.next[base.next[0]]])
}

type LibraryEntry = ((usize, String), Rc<Library>);

thread_local! {
    static LIBRARIES: RefCell<Vec<LibraryEntry>> = const { RefCell::new(Vec::new()) };
}

pub fn get_library(n: usize, orbit: &Orbit) -> Result<Rc<Library>, Error> {
    let id = (n, orbit.label.clone());
    if let Some(lib) = LIBRARIES.with(|l| {
        l.borrow()
            .iter()
            .find(|(k, _)| *k == id)
            .map(|(_, v)| v.clone())
    }) {
        return Ok(lib);
    }
    let lib = Rc::new(Library::build(n, orbit)?);
    LIBRARIES.with(|l| l.borrow_mut().push((id, lib.clone())));
    Ok(lib)
}

/// Chuỗi nước thực hiện 3-cycle a → b → c (nội dung ở a sang b, b sang c, c sang a).
pub fn three_cycle_moves(
    n: usize,
    orbit: &Orbit,
    a: usize,
    b: usize,
    c: usize,
) -> Result<Vec<String>, Error> {
    let lib = get_library(n, orbit)?;
    let (base, key, _) = lib.best[class_index(lib.pieces, class_key(a, b, c))]
        .ok_or_else(|| Error::Unsolvable(format!("Thiếu 3-cycle {}: {a},{b},{c}", orbit.label)))?;
    Ok(lib.op_tokens(base, key))
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct CycleStep {
    pub buffer: usize,
    pub first: usize,
    pub second: usize,
}

pub fn permutation_sign(home: &[usize]) -> usize {
    let mut seen = vec![false; home.len()];
    let mut transpositions = 0;
    for start in 0..home.len() {
        if seen[start] {
            continue;
        }
        let mut length = 0;
        let mut at = start;
        while !seen[at] {
            seen[at] = true;
            length += 1;
            at = home[at];
        }
        transpositions += length - 1;
    }
    transpositions % 2
}

/// Lần theo `home` bằng 3-cycle buffer → x → y; sửa `home` tại chỗ tới khi mọi mảnh đúng chỗ.
pub fn plan_cycles(home: &mut [usize], buffer: usize) -> Result<Vec<CycleStep>, Error> {
    let mut steps = Vec::new();
    let unsolved = |home: &[usize], except: &[usize]| {
        (0..home.len()).find(|&i| home[i] != i && !except.contains(&i))
    };
    for _ in 0..400 {
        let (x, y);
        if home[buffer] != buffer {
            x = home[buffer];
            let mut yy = home[x];
            if yy == buffer {
                yy = unsolved(home, &[buffer, x]).ok_or_else(|| Error::Parity("plan".into()))?;
            }
            y = yy;
        } else {
            match unsolved(home, &[buffer]) {
                None => return Ok(steps),
                Some(v) => {
                    x = v;
                    y = home[x];
                }
            }
        }
        steps.push(CycleStep {
            buffer,
            first: x,
            second: y,
        });
        let (hb, hx, hy) = (home[buffer], home[x], home[y]);
        home[x] = hb;
        home[y] = hx;
        home[buffer] = hy;
    }
    Err(Error::Unsolvable("Không giải được trạng thái này".into()))
}

pub fn pick_buffer(home: &[usize], preferred: Option<usize>) -> usize {
    match preferred {
        Some(p) if home[p] != p => p,
        _ => (0..home.len()).find(|&i| home[i] != i).unwrap_or(0),
    }
}

pub struct OrbitStep {
    pub first: usize,
    pub second: usize,
    pub moves: Vec<String>,
}

pub struct PlanResult {
    pub moves: Vec<String>,
    pub steps: Vec<OrbitStep>,
    pub buffer: usize,
}

/// Thực hiện kế hoạch trên trạng thái thật (sửa `state` tại chỗ).
pub fn run_plan(
    n: usize,
    orbit: &Orbit,
    state: &mut State,
    home: &mut [usize],
    buffer: Option<usize>,
    fixed_buffer: bool,
) -> Result<PlanResult, Error> {
    let model = get_model(n);
    let chosen = if fixed_buffer {
        buffer.unwrap_or(0)
    } else {
        pick_buffer(home, buffer)
    };
    let mut moves = Vec::new();
    let mut steps = Vec::new();
    for step in plan_cycles(home, chosen)? {
        let toks = three_cycle_moves(n, orbit, step.buffer, step.first, step.second)?;
        model.apply_in_place(state, &toks)?;
        moves.extend(toks.iter().cloned());
        steps.push(OrbitStep {
            first: step.first,
            second: step.second,
            moves: toks,
        });
    }
    Ok(PlanResult {
        moves,
        steps,
        buffer: chosen,
    })
}

pub fn orientation_modulus(orbit: &Orbit) -> u8 {
    if orbit.kind == OrbitKind::Corner {
        3
    } else {
        2
    }
}

pub struct OrientationOp {
    base: usize,
    key: u32,
    cost: u32,
    added: [u8; 3],
}

fn orientation_ops(
    n: usize,
    orbit: &Orbit,
    a: usize,
    b: usize,
    c: usize,
) -> Result<Rc<Vec<OrientationOp>>, Error> {
    let lib = get_library(n, orbit)?;
    let cache_key = class_index(lib.pieces, [a, b, c]);
    if let Some(ops) = &lib.ops_cache.borrow()[cache_key] {
        return Ok(ops.clone());
    }
    let model = &lib.model;
    let solved = model.solved();
    let tracked: Vec<u16> = [a, b, c]
        .iter()
        .flat_map(|&id| orbit.pieces[id].iter().copied())
        .collect();
    let mut ops = Vec::new();
    let index = lib.by_class();
    let mut setup: Vec<usize> = Vec::new();
    for entry in &index[class_index(lib.pieces, class_key(a, b, c))] {
        let base = &lib.bases[entry.base];
        setup.clear();
        let mut at = entry.key;
        while base.parent[at as usize] != ROOT {
            setup.push(base.via[at as usize] as usize);
            at = base.parent[at as usize];
        }
        // Lần theo nhãn dán của ba mảnh qua "chuẩn bị, macro, chuẩn bị⁻¹" (op chỉ đổi đúng ba mảnh này).
        let mut result = solved.clone();
        for &sticker in &tracked {
            let mut pos = sticker as usize;
            for &s in &setup {
                pos = lib.forward[s][pos] as usize;
            }
            pos = base.perm[pos] as usize;
            for &s in setup.iter().rev() {
                pos = lib.inverses[s][pos] as usize;
            }
            result[pos] = model.face_of(sticker as usize);
        }
        let mut added = [0u8; 3];
        for (i, &slot) in [a, b, c].iter().enumerate() {
            if let Some(landed) = [a, b, c]
                .into_iter()
                .find(|&x| model.piece_home(orbit, &result, x) == Some(slot))
            {
                added[i] = model.piece_twist(orbit, &result, landed, slot);
            }
        }
        ops.push(OrientationOp {
            cost: u32::from(entry.depth) * 2 + base.tokens.len() as u32,
            base: entry.base,
            key: entry.key,
            added,
        });
    }
    let ops = Rc::new(ops);
    lib.ops_cache.borrow_mut()[cache_key] = Some(ops.clone());
    Ok(ops)
}

fn orientation_pair(
    n: usize,
    orbit: &Orbit,
    slots: [usize; 3],
    need: [u8; 3],
) -> Result<Option<Vec<String>>, Error> {
    let modulus = orientation_modulus(orbit);
    let mut best: Option<((usize, u32, usize, u32), u32)> = None;
    let mut lib = None;
    for [a, b, c] in [
        [slots[0], slots[1], slots[2]],
        [slots[0], slots[2], slots[1]],
    ] {
        lib.get_or_insert(get_library(n, orbit)?);
        let ops = orientation_ops(n, orbit, a, b, c)?;
        let want = [a, b, c].map(|slot| need[slots.iter().position(|&s| s == slot).unwrap_or(0)]);
        // Với mỗi `first`, `second` phải có `added` = first.added - want. Gom `second` theo `added`, giữ cái rẻ nhất
        // gặp trước: cùng kết quả với vòng lặp đôi của bản TS (ưu tiên cặp gặp trước khi bằng giá).
        let slot = |added: [u8; 3]| {
            usize::from(added[0]) * 9 + usize::from(added[1]) * 3 + usize::from(added[2])
        };
        let mut cheapest: [Option<usize>; 27] = [None; 27];
        for (index, op) in ops.iter().enumerate() {
            let at = &mut cheapest[slot(op.added)];
            if at.is_none_or(|best| op.cost < ops[best].cost) {
                *at = Some(index);
            }
        }
        for first in ops.iter() {
            let target = [0, 1, 2].map(|i| (first.added[i] + 2 * modulus - want[i]) % modulus);
            let Some(second) = cheapest[slot(target)] else {
                continue;
            };
            let second = &ops[second];
            let cost = first.cost + second.cost;
            if best.as_ref().is_none_or(|(_, c)| cost < *c) {
                best = Some(((first.base, first.key, second.base, second.key), cost));
            }
        }
    }
    Ok(best.map(|((b1, k1, b2, k2), _)| {
        let lib = lib.expect("library loaded");
        let mut toks = lib.op_tokens(b1, k1);
        toks.extend(invert_tokens(&lib.op_tokens(b2, k2)));
        toks
    }))
}

pub struct OrientationResult {
    pub moves: Vec<String>,
    pub pairs: Vec<(usize, usize)>,
}

/// Sửa xoắn (góc) hoặc lật (cạnh giữa) cho các mảnh đã về đúng chỗ. `only`: chỉ sửa những vị trí này.
pub fn fix_orientation(
    n: usize,
    orbit: &Orbit,
    state: &mut State,
    only: Option<&[usize]>,
    avoid: Option<&[usize]>,
) -> Result<OrientationResult, Error> {
    let model = get_model(n);
    let modulus = orientation_modulus(orbit);
    let total = orbit.pieces.len();
    let mut moves = Vec::new();
    let mut pairs = Vec::new();
    let read = |s: &[u8]| -> Result<Vec<u8>, Error> {
        let homes = model.piece_homes(orbit, s)?;
        Ok(homes
            .iter()
            .enumerate()
            .map(|(id, &home)| {
                if home == id {
                    model.piece_twist(orbit, s, id, home)
                } else {
                    0
                }
            })
            .collect())
    };
    let allowed = |slot: usize| only.is_none_or(|o| o.contains(&slot));
    let bad_count = |list: &[u8]| {
        list.iter()
            .enumerate()
            .filter(|&(slot, &v)| v != 0 && allowed(slot))
            .count()
    };
    for _ in 0..total {
        let twists = read(state)?;
        let Some(p) = (0..total).find(|&slot| twists[slot] != 0 && allowed(slot)) else {
            break;
        };
        let others: Vec<usize> = (0..total)
            .filter(|&slot| slot != p && !avoid.is_some_and(|a| a.contains(&slot)))
            .collect();
        let q = others
            .iter()
            .copied()
            .find(|&slot| twists[slot] != 0 && (twists[slot] + twists[p]) % modulus == 0)
            .or_else(|| others.iter().copied().find(|&slot| twists[slot] != 0))
            .unwrap_or(others[0]);
        let need = [(modulus - twists[p]) % modulus, twists[p], 0];
        let mut applied = false;
        for &third in others.iter().filter(|&&slot| slot != q) {
            let Some(pair) = orientation_pair(n, orbit, [p, q, third], need)? else {
                continue;
            };
            let next = model.apply(state, &pair)?;
            if bad_count(&read(&next)?) >= bad_count(&twists) {
                continue;
            }
            *state = next;
            moves.extend(pair);
            pairs.push((p, q));
            applied = true;
            break;
        }
        if !applied {
            return Err(Error::Unsolvable(format!(
                "Không sửa được xoắn/lật ở {}",
                orbit.label
            )));
        }
    }
    Ok(OrientationResult { moves, pairs })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn simplify_merges_same_layer() {
        let t = |s: &str| tokens(s);
        assert_eq!(simplify_tokens(&t("R R")), t("R2"));
        assert_eq!(simplify_tokens(&t("R R'")), Vec::<String>::new());
        assert_eq!(simplify_tokens(&t("2R 2R2 U")), t("2R' U"));
    }

    #[test]
    fn every_three_cycle_exists_for_each_orbit() {
        for n in 5..=7 {
            let model = get_model(n);
            for orbit in &model.orbits {
                if orbit.label == "fixed" || macros_for(n, &orbit.label).is_empty() {
                    continue;
                }
                let count = orbit.pieces.len();
                let lib = get_library(n, orbit).unwrap();
                for a in 0..count {
                    for b in 0..count {
                        for c in 0..count {
                            if a != b && b != c && a != c {
                                assert!(
                                    lib.best[class_index(count, class_key(a, b, c))].is_some(),
                                    "{n} {} {a} {b} {c}",
                                    orbit.label
                                );
                            }
                        }
                    }
                }
            }
        }
    }
}
