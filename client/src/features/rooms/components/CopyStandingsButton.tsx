import { copyText } from "@/lib/copyText";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { competitionResultLabel } from "@/features/competition";
import type { TimerEventId } from "@/lib/timerEvents";
import { useAsync } from "@/lib/useAsync";
import type { RoomStanding } from "../lib/roomTypes";
import { standingsText } from "../lib/standingsText";

export function CopyStandingsButton({ eventId, standings, title }: { eventId: TimerEventId; standings: RoomStanding[]; title: string }) {
  const { t } = useLanguage();
  const text = standingsText(title, standings, eventId === "333mbf" ? player => competitionResultLabel(player.lastResult, eventId, t) : undefined);
  const [copiedText, setCopiedText] = useState("");
  const copy = useAsync(async () => {
    if (await copyText(text)) setCopiedText(text);
  });
  return (
    <Button variant="ghost" size="sm" type="button" className="mt-2" onClick={() => void copy.run()}>
      {t(copiedText === text ? "rooms.sidebar.copied" : "rooms.sidebar.copyStandings")}
    </Button>
  );
}
