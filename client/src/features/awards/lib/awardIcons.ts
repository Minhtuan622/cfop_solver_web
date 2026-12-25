import type { AwardCategory } from "@shared/awards";
import { BarChart3, Flame, Heart, Sparkles, Swords, Timer, Trophy, UsersRound, Medal } from "@/components/ui/Icon";

export const AWARD_ICONS: Record<AwardCategory, typeof Trophy> = {
  fastest333: Timer,
  fastest333oh: Timer,
  diligent: Flame,
  improved: BarChart3,
  roomWins: Swords,
  topPost: Heart,
  inspire: Sparkles,
  helper: UsersRound,
  newcomer: Medal,
};
