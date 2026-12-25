import { BarChart3, Flame, Heart, Medal, Puzzle, Sparkles, Swords, Timer, Trophy, UsersRound } from "@/components/ui/Icon";

export const AWARD_ICONS: Record<string, typeof Trophy> = {
  fastest: Timer,
  diligent: Flame,
  improved: BarChart3,
  roomWins: Swords,
  topPost: Heart,
  cuber: Trophy,
  vncuber: Medal,
  breakthrough: BarChart3,
  female: Medal,
  creator: Sparkles,
  contributor: UsersRound,
  moment: Flame,
  cube3x3: Puzzle,
  cubeBudget: Puzzle,
  cube2x2: Puzzle,
  cubePyraminx: Puzzle,
};
