import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/StudioForm";
import { useLanguage } from "@/contexts/LanguageContext";
import type { LiveRound } from "../lib/types";

export type LiveOptions = {
  roundId: string | null;
  notify: boolean;
  vnOnly: boolean;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rounds: LiveRound[];
  liveRoundId: string | null;
  options: LiveOptions;
  onChange: (next: LiveOptions) => void;
};

export function LiveOptionsDialog({ open, onOpenChange, rounds, liveRoundId, options, onChange }: Props) {
  const { t } = useLanguage();
  const selected = options.roundId ?? liveRoundId;
  return (
    <Dialog open={open} onOpenChange={onOpenChange} dialogClassName="sm:max-w-md">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("live.options")}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-6 overflow-y-auto px-4 pb-6 sm:px-6">
          <div>
            <p className="m-0 mb-3 text-xs font-semibold text-muted">{t("live.options.round")}</p>
            <div className="flex flex-wrap gap-2">
              {rounds.map(round => (
                <Button
                  key={round.id}
                  size="sm"
                  variant={selected === round.id ? "selected" : "soft"}
                  onClick={() => onChange({ ...options, roundId: round.id === liveRoundId ? null : round.id })}
                >
                  {round.eventLabel} · {round.roundLabel}
                  {round.status === "live" ? ` · ${t("live.now")}` : round.status === "upcoming" ? ` · ${round.startsAt}` : ""}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <Switch
              id="live-notify"
              checked={options.notify}
              onChange={notify => onChange({ ...options, notify })}
              label={t("live.options.notify")}
            />
            <Switch
              id="live-vn"
              checked={options.vnOnly}
              onChange={vnOnly => onChange({ ...options, vnOnly })}
              label={t("live.options.vnOnly")}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
