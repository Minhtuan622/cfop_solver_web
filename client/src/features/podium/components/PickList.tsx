import { useState, type Ref } from "react";
import { samePerson, type PodiumPerson } from "@shared/podium";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Search } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatWcaRecordValue } from "@/features/wca";

/** Mỗi lần hiện thêm từng này người. */
const SHOWN = 8;

export type Competitor = PodiumPerson & {
  single: { best: number | null };
  average: { best: number | null };
};

const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function PickList({ eventId, sortBy, competitors, chosen, onPick, searchRef }: {
  eventId: string;
  sortBy: "single" | "average";
  competitors: readonly Competitor[];
  chosen: readonly PodiumPerson[];
  /** `keyboard`: chọn bằng bàn phím, nơi gọi cần đặt focus sang chỗ kế tiếp. */
  onPick: (person: PodiumPerson, keyboard: boolean) => void;
  searchRef?: Ref<HTMLInputElement>;
}) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(SHOWN);
  const needle = normalize(query.trim());
  const open = competitors.filter(person => !chosen.some(other => samePerson(other, person)));
  const found = needle ? open.filter(person => normalize(`${person.name} ${person.wcaId ?? ""}`).includes(needle)) : open;
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-sm font-semibold text-ink">{t("podium.pickFor", { place: chosen.length + 1 })}</p>
      <Input ref={searchRef} icon={<Search />} aria-label={t("podium.search")} placeholder={t("podium.search")} value={query} onChange={event => { setQuery(event.target.value); setLimit(SHOWN); }} />
      {found.length === 0 ? <p className="m-0 text-center text-sm text-muted">{t("podium.noMatch")}</p> : null}
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {found.slice(0, limit).map(person => {
          const best = person[sortBy].best;
          return (
            <li key={`${person.wcaId ?? ""}-${person.name}`}>
              <button
                type="button"
                onClick={event => {
                  onPick({ name: person.name, wcaId: person.wcaId }, event.detail === 0);
                  setQuery("");
                  setLimit(SHOWN);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-surface-2 coarse:min-h-11 focus-visible:ring-4 focus-visible:ring-primary/20"
              >
                {/* WCA ID phân biệt những người trùng tên. */}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{person.name}</span>
                  {person.wcaId ? <span className="block text-xs tabular-nums text-muted">{person.wcaId}</span> : null}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted">
                  {person.wcaId ? (best ? formatWcaRecordValue(eventId, sortBy, best) : "—") : t("podium.firstTimer")}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {found.length > SHOWN ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <p role="status" className="m-0 text-xs text-muted">{t("podium.shown", { shown: Math.min(limit, found.length), total: found.length })}</p>
          {found.length > limit ? (
            <Button type="button" variant="soft" size="sm" className="coarse:min-h-11" onClick={() => setLimit(value => value + SHOWN)}>
              {t("podium.showMore")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
