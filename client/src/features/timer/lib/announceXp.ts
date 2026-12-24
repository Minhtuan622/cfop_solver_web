import { toast } from "sonner";
import { levelOf, solveXp, solvesXp, studyXp } from "@/lib/mascotXp";

type Translate = (key: string, params?: Record<string, string | number>) => string;
type Solve = Parameters<typeof solveXp>[0];

/** Báo ngắn số kinh nghiệm vừa được sau một lượt giải, và chúc mừng khi lên cấp. */
export function announceXp(item: Solve, previous: readonly Solve[], t: Translate): void {
  const gained = solveXp(item);
  if (!gained) return;
  const total = solvesXp(previous) + gained + studyXp();
  const level = levelOf(total);
  const message = t("timer.xp.gain", { xp: gained });
  if (level > levelOf(total - gained)) toast.success(t("timer.xp.levelUp", { level }), { id: "mascot-xp", description: message });
  else toast(message, { id: "mascot-xp", duration: 2000 });
}
