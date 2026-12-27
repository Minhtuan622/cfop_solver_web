//! Cầu nối bộ giải khối lớn (`big-cube`) với CFOP cho khối 3×3 sau khi reduce.

use big_cube::{Error, Method, Phase, Solution};
use cfop::ClockFn;
use serde::{Deserialize, Serialize};
use tsify::Tsify;

use crate::studio::{solve_stickers, SolveOptions};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, Tsify)]
pub struct BigCubePhase {
    pub name: String,
    pub moves: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub note: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, Tsify)]
pub struct BigCubeSolution {
    pub moves: Vec<String>,
    pub phases: Vec<BigCubePhase>,
}

impl From<Solution> for BigCubeSolution {
    fn from(solution: Solution) -> Self {
        BigCubeSolution {
            moves: solution.moves,
            phases: solution
                .phases
                .into_iter()
                .map(|p| BigCubePhase {
                    name: p.name,
                    moves: p.moves,
                    note: p.note,
                })
                .collect(),
        }
    }
}

/// Tuỳ chọn CFOP giống `cfopThreeByThree` của bản TS: cross ở D, OLL/PLL hai bước.
fn cfop_options() -> SolveOptions {
    SolveOptions {
        cross_color: Some("D".into()),
        opening: Some("cross".into()),
        last_layer: Some("oll_pll".into()),
        opening_depth: Some(8),
        opening_find_result: Some(false),
        direct_node_budget: Some(5000),
        preferred_slot: None,
        f2l_slot_order: None,
        excluded_slots: Some(Vec::new()),
        time_budget_sec: Some(40.0),
        node_budget: Some(400_000),
    }
}

pub fn cfop_three_by_three(
    clock: Option<ClockFn>,
) -> impl FnMut(&str) -> Result<Vec<Phase>, Error> {
    move |facelets: &str| {
        let result = solve_stickers(facelets, &cfop_options(), clock, None)
            .map_err(|e| Error::ThreeByThree(e.message))?;
        Ok(result
            .phases
            .into_iter()
            .map(|p| Phase::new(&p.name, p.moves))
            .collect())
    }
}

pub fn solve_method(
    n: usize,
    method: &str,
    facelets: &str,
    clock: Option<ClockFn>,
) -> Result<BigCubeSolution, Error> {
    let method =
        Method::parse(method).ok_or_else(|| Error::Invalid(format!("unknown method: {method}")))?;
    let mut three = cfop_three_by_three(clock);
    big_cube::solve_method(n, method, facelets, &mut three).map(Into::into)
}

pub fn solve_bld(n: usize, facelets: &str) -> Result<BigCubeSolution, Error> {
    big_cube::solve_bld(n, facelets).map(Into::into)
}
