/** Các mốc tổng số lượt giải đáng chúc mừng. */
export const SOLVE_MILESTONES = [100, 500, 1_000, 2_000, 3_000, 5_000, 7_500, 10_000] as const;

/** Trả về mốc nếu lượt vừa giải là lượt thứ đúng bằng một mốc, không thì null. */
export function solveMilestone(totalAfterSolve: number): number | null {
  return (SOLVE_MILESTONES as readonly number[]).includes(totalAfterSolve) ? totalAfterSolve : null;
}
