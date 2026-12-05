//! Mô hình mảnh và orbit cho khối N×N, port từ `bigCubeModel.ts`. Orbit (góc, từng loại wing, cạnh giữa, từng
//! loại tâm) được nhận ra bằng cách gộp các mảnh đổi chỗ được cho nhau qua mọi nước đi, nên không gắn cứng theo N.
//! Thứ tự orbit, nhãn và thứ tự mảnh khớp bản TypeScript để hai bản cho cùng lời giải.

use std::cell::RefCell;
use std::collections::{HashMap, VecDeque};

fn first_seen<K: PartialEq + Copy>(list: &mut Vec<(K, Vec<usize>)>, key: K) -> &mut Vec<usize> {
    let at = match list.iter().position(|(k, _)| *k == key) {
        Some(at) => at,
        None => {
            list.push((key, Vec::new()));
            list.len() - 1
        }
    };
    &mut list[at].1
}
use std::rc::Rc;

use crate::nxn::{move_perm, sticker_positions, Vec3, FACE_LETTERS};
use crate::Error;

pub type Perm = Rc<[u16]>;
pub type State = Vec<u8>;

const FACE_ORDER: &[u8; 6] = b"UDFBRL";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum OrbitKind {
    Corner,
    Edge,
    Center,
}

#[derive(Clone, Debug)]
pub struct Orbit {
    pub index: usize,
    pub kind: OrbitKind,
    pub label: String,
    pub pieces: Vec<Vec<u16>>,
    pub chiral: bool,
    pub edge_order: Vec<(u16, u16)>,
    /// Góc: nhãn dán kế tiếp theo chiều vòng quanh góc (-1 nếu không thuộc góc).
    pub succ: Vec<i16>,
    pub refs: Vec<u16>,
}

pub struct Model {
    pub n: usize,
    pub size: usize,
    pub orbits: Vec<Orbit>,
    pub orbit_of: Vec<i16>,
    pub id_of: Vec<i16>,
    pub positions: Vec<Vec3>,
    pub fixed_centers: Vec<u16>,
    pub corner: usize,
    perms: RefCell<HashMap<String, Perm>>,
    face_direction: [(usize, i32); 6],
}

thread_local! {
    static MODELS: RefCell<Vec<(usize, Rc<Model>)>> = const { RefCell::new(Vec::new()) };
}

pub fn get_model(n: usize) -> Rc<Model> {
    if let Some(m) = MODELS.with(|m| {
        m.borrow()
            .iter()
            .find(|(k, _)| *k == n)
            .map(|(_, m)| m.clone())
    }) {
        return m;
    }
    let model = Rc::new(Model::build(n));
    MODELS.with(|m| m.borrow_mut().push((n, model.clone())));
    model
}

pub fn inverse_perm(perm: &[u16]) -> Vec<u16> {
    let mut inv = vec![0u16; perm.len()];
    for (i, &p) in perm.iter().enumerate() {
        inv[p as usize] = i as u16;
    }
    inv
}

impl Model {
    pub fn face_of(&self, sticker: usize) -> u8 {
        (sticker / (self.n * self.n)) as u8
    }

    pub fn perm(&self, token: &str) -> Result<Perm, Error> {
        if let Some(p) = self.perms.borrow().get(token) {
            return Ok(p.clone());
        }
        let raw = move_perm(self.n, token)
            .ok_or_else(|| Error::Invalid(format!("Nước đi không hợp lệ: {token}")))?;
        let p: Perm = raw.into();
        self.perms.borrow_mut().insert(token.to_owned(), p.clone());
        Ok(p)
    }

    pub fn apply_perm(&self, state: &[u8], perm: &[u16]) -> State {
        let mut out = vec![0u8; self.size];
        for (i, &p) in perm.iter().enumerate() {
            out[p as usize] = state[i];
        }
        out
    }

    pub fn apply_in_place(&self, state: &mut State, tokens: &[String]) -> Result<(), Error> {
        let mut buffer = vec![0u8; self.size];
        for token in tokens {
            let p = self.perm(token)?;
            for (i, &d) in p.iter().enumerate() {
                buffer[d as usize] = state[i];
            }
            std::mem::swap(state, &mut buffer);
        }
        Ok(())
    }

    pub fn apply(&self, state: &[u8], tokens: &[String]) -> Result<State, Error> {
        let mut s = state.to_vec();
        self.apply_in_place(&mut s, tokens)?;
        Ok(s)
    }

    pub fn compose(&self, tokens: &[String]) -> Result<Vec<u16>, Error> {
        let mut total: Vec<u16> = (0..self.size as u16).collect();
        for token in tokens {
            let p = self.perm(token)?;
            for value in total.iter_mut() {
                *value = p[*value as usize];
            }
        }
        Ok(total)
    }

    pub fn solved(&self) -> State {
        (0..self.size).map(|i| self.face_of(i)).collect()
    }

    pub fn is_solved(&self, state: &[u8]) -> bool {
        state.iter().enumerate().all(|(i, &c)| c == self.face_of(i))
    }

    pub fn orbit_by_label(&self, label: &str) -> Result<&Orbit, Error> {
        self.orbits
            .iter()
            .find(|o| o.label == label)
            .ok_or_else(|| Error::Invalid(format!("Không có orbit {label}")))
    }

    fn build(n: usize) -> Model {
        let size = 6 * n * n;
        let face_of = |s: usize| (s / (n * n)) as u8;
        let positions = sticker_positions(n);
        let mut model = Model {
            n,
            size,
            orbits: Vec::new(),
            orbit_of: vec![-1; size],
            id_of: vec![-1; size],
            positions: positions.clone(),
            fixed_centers: Vec::new(),
            corner: 0,
            perms: RefCell::new(HashMap::new()),
            face_direction: [(0, 0); 6],
        };

        // Gom nhãn dán thành mảnh theo vị trí (thứ tự lần đầu gặp, như Map của JS).
        let mut by_position: Vec<(Vec3, Vec<usize>)> = Vec::new();
        for (sticker, &p) in positions.iter().enumerate() {
            first_seen(&mut by_position, p).push(sticker);
        }
        let cubies: Vec<Vec<usize>> = by_position.into_iter().map(|(_, v)| v).collect();
        let mut cubie_of = vec![0usize; size];
        for (index, stickers) in cubies.iter().enumerate() {
            for &s in stickers {
                cubie_of[s] = index;
            }
        }

        let mut generators: Vec<Perm> = Vec::new();
        for face in "RUFLDB".chars() {
            for suffix in ["", "'", "2"] {
                generators.push(model.perm(&format!("{face}{suffix}")).expect("face move"));
            }
        }
        for face in "RUF".chars() {
            for depth in 2..n {
                generators.push(model.perm(&format!("{depth}{face}")).expect("slice move"));
            }
        }
        let mut parent: Vec<usize> = (0..cubies.len()).collect();
        fn find(parent: &mut [usize], x: usize) -> usize {
            if parent[x] == x {
                x
            } else {
                let root = find(parent, parent[x]);
                parent[x] = root;
                root
            }
        }
        for g in &generators {
            for (index, stickers) in cubies.iter().enumerate() {
                let target = cubie_of[g[stickers[0]] as usize];
                let a = find(&mut parent, index);
                let b = find(&mut parent, target);
                parent[a] = b;
            }
        }
        let mut groups: Vec<(usize, Vec<usize>)> = Vec::new();
        for index in 0..cubies.len() {
            let root = find(&mut parent, index);
            first_seen(&mut groups, root).push(index);
        }
        let mut orbit_cubies: Vec<Vec<usize>> = groups.into_iter().map(|(_, v)| v).collect();
        crate::sort_by(&mut orbit_cubies, |a, b| {
            let (la, lb) = (cubies[a[0]].len(), cubies[b[0]].len());
            la > lb || (la == lb && a[0] < b[0])
        });

        let mut orbits: Vec<Orbit> = Vec::new();
        for (index, list) in orbit_cubies.iter().enumerate() {
            let pieces: Vec<Vec<u16>> = list
                .iter()
                .map(|&c| cubies[c].iter().map(|&s| s as u16).collect())
                .collect();
            for (id, stickers) in pieces.iter().enumerate() {
                for &s in stickers {
                    model.orbit_of[s as usize] = index as i16;
                    model.id_of[s as usize] = id as i16;
                }
            }
            let kind = match pieces[0].len() {
                3 => OrbitKind::Corner,
                2 => OrbitKind::Edge,
                _ => OrbitKind::Center,
            };
            orbits.push(Orbit {
                index,
                kind,
                label: String::new(),
                pieces,
                chiral: false,
                edge_order: Vec::new(),
                succ: Vec::new(),
                refs: Vec::new(),
            });
        }

        let coord = |s: u16| positions[s as usize];
        for orbit in orbits.iter_mut() {
            let p = coord(orbit.pieces[0][0]);
            orbit.label = match orbit.kind {
                OrbitKind::Corner => "corner".into(),
                OrbitKind::Edge => {
                    let along = p.iter().map(|v| v.abs()).min().unwrap_or(0);
                    if along == 0 {
                        "midge".into()
                    } else {
                        format!("wing{along}")
                    }
                }
                OrbitKind::Center => {
                    let mut abs: Vec<i32> = p.iter().map(|v| v.abs()).collect();
                    crate::sort_by(&mut abs, |a, b| a < b);
                    if orbit.pieces.len() == 6 {
                        "fixed".into()
                    } else {
                        format!("center:{},{}", abs[0], abs[1])
                    }
                }
            };
        }
        let mut used: Vec<String> = Vec::new();
        for orbit in orbits.iter_mut() {
            let seen = used.iter().filter(|l| **l == orbit.label).count();
            used.push(orbit.label.clone());
            if seen > 0 {
                orbit.label = format!("{}#{}", orbit.label, seen + 1);
            }
        }

        let orbit_of = model.orbit_of.clone();
        let id_of = model.id_of.clone();
        for orbit in orbits.iter_mut() {
            match orbit.kind {
                OrbitKind::Edge => {
                    let mut order: Vec<Option<(u16, u16)>> = vec![None; orbit.pieces.len()];
                    let mut known_count = 1;
                    let first = &orbit.pieces[0];
                    order[0] = Some((first[0], first[1]));
                    let mut queue = VecDeque::from([0usize]);
                    let mut consistent = true;
                    'outer: while let Some(id) = queue.pop_front() {
                        let (a, b) = order[id].expect("queued piece has an order");
                        for g in &generators {
                            let na = g[a as usize];
                            let nb = g[b as usize];
                            if orbit_of[na as usize] != orbit.index as i16 {
                                continue;
                            }
                            let target = id_of[na as usize] as usize;
                            if let Some(known) = order[target] {
                                if known != (na, nb) {
                                    consistent = false;
                                    break 'outer;
                                }
                            } else {
                                order[target] = Some((na, nb));
                                known_count += 1;
                                queue.push_back(target);
                            }
                        }
                    }
                    orbit.chiral = consistent && known_count == orbit.pieces.len();
                    let face_rank = |s: u16| {
                        let letter = FACE_LETTERS[face_of(s as usize) as usize];
                        FACE_ORDER.iter().position(|&l| l == letter).unwrap_or(0)
                    };
                    orbit.edge_order = orbit
                        .pieces
                        .iter()
                        .enumerate()
                        .map(|(id, stickers)| match order[id] {
                            Some(given) if orbit.chiral => given,
                            _ => {
                                let mut sorted = stickers.clone();
                                crate::sort_by(&mut sorted, |&a, &b| face_rank(a) < face_rank(b));
                                (sorted[0], sorted[1])
                            }
                        })
                        .collect();
                    orbit.refs = orbit.edge_order.iter().map(|&(a, _)| a).collect();
                }
                OrbitKind::Corner => {
                    let mut succ = vec![-1i16; size];
                    let mut done = vec![false; orbit.pieces.len()];
                    let first = &orbit.pieces[0];
                    succ[first[0] as usize] = first[1] as i16;
                    succ[first[1] as usize] = first[2] as i16;
                    succ[first[2] as usize] = first[0] as i16;
                    done[0] = true;
                    let mut queue = VecDeque::from([0usize]);
                    while let Some(id) = queue.pop_front() {
                        let stickers = orbit.pieces[id].clone();
                        for g in &generators {
                            let image0 = g[stickers[0] as usize] as usize;
                            let target = id_of[image0] as usize;
                            if orbit_of[image0] != orbit.index as i16 || target == id {
                                continue;
                            }
                            for &s in &stickers {
                                let image = g[s as usize] as usize;
                                let image_next = g[succ[s as usize] as usize] as i16;
                                if !done[target] {
                                    succ[image] = image_next;
                                }
                            }
                            if !done[target] {
                                done[target] = true;
                                queue.push_back(target);
                            }
                        }
                    }
                    orbit.succ = succ;
                    orbit.refs = orbit
                        .pieces
                        .iter()
                        .map(|stickers| {
                            *stickers
                                .iter()
                                .find(|&&s| face_of(s as usize) == 0 || face_of(s as usize) == 3)
                                .expect("corner has U or D sticker")
                        })
                        .collect();
                }
                OrbitKind::Center => orbit.refs = orbit.pieces.iter().map(|s| s[0]).collect(),
            }
        }

        let mut face_direction = [(0usize, 0i32); 6];
        for (face, slot) in face_direction.iter_mut().enumerate() {
            let sticker = face * n * n + (n >> 1) * n + (n >> 1);
            let p = positions[sticker];
            let axis = p.iter().position(|v| v.abs() == n as i32 - 1).unwrap_or(0);
            *slot = (axis, p[axis].signum());
        }
        model.face_direction = face_direction;
        model.fixed_centers = orbits
            .iter()
            .find(|o| o.label == "fixed")
            .map(|o| o.pieces.iter().map(|s| s[0]).collect())
            .unwrap_or_default();
        model.corner = orbits
            .iter()
            .position(|o| o.kind == OrbitKind::Corner)
            .unwrap_or(0);
        model.orbits = orbits;
        model
    }

    fn face_at(&self, axis: usize, sign: i32) -> u8 {
        let face = self
            .face_direction
            .iter()
            .position(|&(a, s)| a == axis && s == sign)
            .unwrap_or(0);
        FACE_LETTERS[face]
    }

    fn by_face_order(letters: &[u8]) -> String {
        let mut v = letters.to_vec();
        let rank = |l: &u8| FACE_ORDER.iter().position(|x| x == l).unwrap_or(0);
        crate::sort_by(&mut v, |a, b| rank(a) < rank(b));
        String::from_utf8(v).unwrap_or_default()
    }

    /// Tên mảnh theo ký hiệu BLD (UFR, UFr, Ubl...), khớp `name` trong TypeScript.
    pub fn name(&self, orbit: &Orbit, id: usize) -> String {
        let stickers = &orbit.pieces[id];
        let position = self.positions[stickers[0] as usize];
        let letters: Vec<u8> = stickers
            .iter()
            .map(|&s| FACE_LETTERS[self.face_of(s as usize) as usize])
            .collect();
        let edge = self.n as i32 - 1;
        match orbit.kind {
            OrbitKind::Corner => Self::by_face_order(&letters),
            OrbitKind::Edge => {
                let along = position.iter().position(|v| v.abs() != edge).unwrap_or(0);
                let base = Self::by_face_order(&letters);
                if position[along] == 0 {
                    base
                } else {
                    let c = self
                        .face_at(along, position[along].signum())
                        .to_ascii_lowercase() as char;
                    format!("{base}{c}")
                }
            }
            OrbitKind::Center => {
                let face = FACE_LETTERS[self.face_of(stickers[0] as usize) as usize] as char;
                let face_axis = position.iter().position(|v| v.abs() == edge).unwrap_or(0);
                let sides: Vec<u8> = (0..3)
                    .filter(|&axis| axis != face_axis && position[axis] != 0)
                    .map(|axis| self.face_at(axis, position[axis].signum()))
                    .collect();
                format!("{face}{}", Self::by_face_order(&sides).to_ascii_lowercase())
            }
        }
    }

    /// `home[id]` = vị trí đúng của mảnh đang ở `id` (góc và cạnh).
    pub fn piece_homes(&self, orbit: &Orbit, state: &[u8]) -> Result<Vec<usize>, Error> {
        if orbit.kind == OrbitKind::Center {
            return Err(Error::Invalid("pieceHomes chỉ cho góc và cạnh".into()));
        }
        let what = if orbit.kind == OrbitKind::Corner {
            "góc"
        } else {
            "cạnh"
        };
        (0..orbit.pieces.len())
            .map(|id| {
                self.piece_home(orbit, state, id)
                    .ok_or_else(|| Error::Invalid(format!("Trạng thái không hợp lệ ({what})")))
            })
            .collect()
    }

    /// Vị trí đúng của mảnh đang ở `id` (một mảnh của `piece_homes`), `None` nếu màu không hợp lệ.
    pub fn piece_home(&self, orbit: &Orbit, state: &[u8], id: usize) -> Option<usize> {
        match orbit.kind {
            OrbitKind::Corner => {
                let colors = |stickers: &[u16], from_state: bool| {
                    let mut c: Vec<u8> = stickers
                        .iter()
                        .map(|&s| {
                            if from_state {
                                state[s as usize]
                            } else {
                                self.face_of(s as usize)
                            }
                        })
                        .collect();
                    crate::sort_by(&mut c, |a, b| a < b);
                    c
                };
                let want = colors(&orbit.pieces[id], true);
                orbit.pieces.iter().position(|p| colors(p, false) == want)
            }
            OrbitKind::Edge => {
                let key = |a: u8, b: u8| {
                    if orbit.chiral || a <= b {
                        (a, b)
                    } else {
                        (b, a)
                    }
                };
                let (a, b) = orbit.edge_order[id];
                let want = key(state[a as usize], state[b as usize]);
                orbit.edge_order.iter().position(|&(x, y)| {
                    key(self.face_of(x as usize), self.face_of(y as usize)) == want
                })
            }
            OrbitKind::Center => None,
        }
    }

    /// Xoắn (góc, 0..2) hoặc lật (cạnh, 0..1) của mảnh ở `id` khi đã về đúng chỗ `home`.
    pub fn piece_twist(&self, orbit: &Orbit, state: &[u8], id: usize, home: usize) -> u8 {
        let ref_color = self.face_of(orbit.refs[home] as usize);
        if orbit.kind == OrbitKind::Corner {
            let at = orbit.pieces[id]
                .iter()
                .find(|&&s| state[s as usize] == ref_color)
                .copied();
            let mut sticker = orbit.refs[id];
            for k in 0..3 {
                if Some(sticker) == at {
                    return k;
                }
                sticker = orbit.succ[sticker as usize] as u16;
            }
            return 0;
        }
        u8::from(state[orbit.refs[id] as usize] != ref_color)
    }

    /// Xoay cả khối để sáu tâm cố định về đúng mặt (khối chẵn: góc DLB về đúng chỗ, đúng hướng).
    pub fn rotation_to_fixed_centers(&self, state: &[u8]) -> Result<Vec<String>, Error> {
        if self.fixed_centers.is_empty() {
            return self.rotation_to_corner_home(state);
        }
        let fixed = self.fixed_centers.clone();
        self.rotation_until(state, |s| {
            fixed
                .iter()
                .all(|&x| s[x as usize] == self.face_of(x as usize))
        })
    }

    pub fn rotation_to_corner_home(&self, state: &[u8]) -> Result<Vec<String>, Error> {
        let corner = &self.orbits[self.corner];
        let home = corner
            .pieces
            .iter()
            .find(|piece| {
                let mut f: Vec<u8> = piece.iter().map(|&s| self.face_of(s as usize)).collect();
                crate::sort_by(&mut f, |a, b| a < b);
                f == [3, 4, 5]
            })
            .ok_or_else(|| Error::Invalid("Không có góc DLB".into()))?
            .clone();
        self.rotation_until(state, |s| {
            home.iter()
                .all(|&x| s[x as usize] == self.face_of(x as usize))
        })
    }

    fn rotation_until(
        &self,
        state: &[u8],
        done: impl Fn(&[u8]) -> bool,
    ) -> Result<Vec<String>, Error> {
        if done(state) {
            return Ok(Vec::new());
        }
        let rotations = ["x", "x'", "x2", "y", "y'", "y2", "z", "z'", "z2"];
        let mut frontier: Vec<(State, Vec<String>)> = vec![(state.to_vec(), Vec::new())];
        let mut seen: Vec<State> = vec![state.to_vec()];
        for _ in 1..=3 {
            let mut next = Vec::new();
            for (s, path) in &frontier {
                for mv in rotations {
                    let moved = self.apply_perm(s, &self.perm(mv)?);
                    if seen.contains(&moved) {
                        continue;
                    }
                    seen.push(moved.clone());
                    let mut p = path.clone();
                    p.push(mv.to_owned());
                    if done(&moved) {
                        return Ok(p);
                    }
                    next.push((moved, p));
                }
            }
            frontier = next;
        }
        Err(Error::Invalid("Không xoay được khối về hướng chuẩn".into()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn orbit_labels_match_typescript() {
        let labels = |n| {
            get_model(n)
                .orbits
                .iter()
                .map(|o| o.label.clone())
                .collect::<Vec<_>>()
        };
        let five = labels(5);
        for l in [
            "corner",
            "wing2",
            "midge",
            "center:2,2",
            "center:0,2",
            "fixed",
        ] {
            assert!(five.contains(&l.to_string()), "{five:?}");
        }
        let seven = labels(7);
        for l in ["wing4", "wing2", "center:2,4", "center:2,4#2"] {
            assert!(seven.contains(&l.to_string()), "{seven:?}");
        }
        let six = labels(6);
        for l in ["wing1", "wing3", "center:1,3#2"] {
            assert!(six.contains(&l.to_string()), "{six:?}");
        }
    }

    #[test]
    fn names_look_like_bld_letters() {
        let m = get_model(5);
        let corner = &m.orbits[m.corner];
        let names: Vec<String> = (0..8).map(|i| m.name(corner, i)).collect();
        assert!(names.contains(&"UFR".to_string()), "{names:?}");
        let wing = m.orbit_by_label("wing2").unwrap();
        assert!((0..24).any(|i| m.name(wing, i) == "UFr"));
    }
}
