import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { customRelayId, isCustomRelay, relaySet, RELAY_EVENTS, RELAY_SETS, type RelayId } from "../lib/relay";

const EDIT_OPTION = "relay-custom-edit";

/** Chọn bộ relay dựng sẵn, hoặc tự ghép bộ từ các khối. */
export function RelayPicker({ relayId, onSelect }: { relayId: RelayId; onSelect: (value: string) => void }) {
  const { language, t } = useLanguage();
  const custom = isCustomRelay(relayId);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<readonly TimerEventId[]>([]);
  const next = customRelayId(picked);
  return (
    <>
      <label className="min-w-0 flex-1 sm:w-48 sm:flex-none">
        <span className="sr-only">{t("timer.relay.set")}</span>
        <Select
          className="rounded-full py-2 sm:px-3.5"
          buttonClassName="whitespace-nowrap"
          value={relayId}
          onChange={event => {
            if (event.target.value !== EDIT_OPTION) return onSelect(event.target.value);
            // Mở ra với đúng các khối đang dùng để thêm bớt cho nhanh.
            setPicked(relaySet(relayId).events);
            setOpen(true);
          }}
        >
          {RELAY_SETS.map(set => <option key={set.id} value={set.id}>{set.short}</option>)}
          {custom ? <option value={relayId}>{t("timer.relay.custom")}</option> : null}
          <option value={EDIT_OPTION}>{custom ? t("timer.relay.customEdit") : t("timer.relay.customPick")}</option>
        </Select>
      </label>
      <Sheet open={open} onOpenChange={setOpen} title={t("timer.relay.customTitle")}>
        <div className="flex flex-col gap-4 px-2 pb-2">
          <div role="group" aria-label={t("timer.relay.puzzles")} className="grid grid-cols-3 gap-1.5">
            {RELAY_EVENTS.map(id => {
              const on = picked.includes(id);
              return (
                <Button
                  key={id}
                  type="button"
                  size="md"
                  className="!px-1.5"
                  variant={on ? "selected" : "soft"}
                  aria-pressed={on}
                  onClick={() => setPicked(on ? picked.filter(item => item !== id) : [...picked, id])}
                >
                  {timerEventLabel(id, language)}
                </Button>
              );
            })}
          </div>
          <Button
            type="button"
            variant="primary"
            disabled={!next}
            onClick={() => {
              if (!next) return;
              setOpen(false);
              onSelect(next);
            }}
          >
            {next ? t("timer.relay.customUse", { count: picked.length }) : t("timer.relay.customNeedTwo")}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
