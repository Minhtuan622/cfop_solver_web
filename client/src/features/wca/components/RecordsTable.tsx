import { formatSeconds } from "@/lib/formatShortSolveTime";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime } from "@/lib/solveHistory";
import { wcaEventName } from "@/lib/wcaEvents";
import {
  formatRatio,
  gapMs,
  ratioToWorld,
  type OwnBest,
  type RecordRow,
} from "../lib/recordsView";
import { formatWcaRecordValue } from "../lib/wcaRecords";
import { wrEntriesFor } from "../lib/wrReconstructions";
import { WrReconstructionDialog } from "./WrReconstructionDialog";
import { RecordDetailDialog, type RecordTarget } from "./RecordDetailDialog";

type Props = {
  rows: readonly RecordRow[];
  world: readonly RecordRow[];
  isWorld: boolean;
  /** "world", a continent id or an ISO2 code: where the holder of a record is looked up. */
  scope?: string;
  ownBests: Readonly<Record<string, OwnBest | null>>;
};

function Cell({
  eventId,
  field,
  value,
  world,
  isWorld,
  ownMs,
  onOpen,
}: {
  eventId: string;
  field: "single" | "average";
  value: number | null;
  world: readonly RecordRow[];
  isWorld: boolean;
  ownMs: number | null | undefined;
  onOpen?: () => void;
}) {
  const { t } = useLanguage();
  const ratio = isWorld ? null : ratioToWorld(eventId, field, value, world);
  const gap = gapMs(ownMs ?? null, value);
  return (
    <div>
      {onOpen && value !== null && value > 0 ? (
        <button
          type="button"
          className="-mx-1.5 rounded-md px-1.5 text-left text-lg font-bold tabular-nums tracking-tight text-ink hover:bg-surface-2 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary"
          aria-label={t("wcax.detail.open", { value: formatWcaRecordValue(eventId, field, value) })}
          onClick={onOpen}
        >
          {formatWcaRecordValue(eventId, field, value)}
        </button>
      ) : (
        <p className="m-0 text-lg font-bold tabular-nums tracking-tight text-ink">
          {formatWcaRecordValue(eventId, field, value)}
        </p>
      )}
      {ratio !== null ? (
        <p className="m-0 text-xs tabular-nums text-muted">
          {t("records.vsWorld", { ratio: formatRatio(ratio) })}
        </p>
      ) : null}
      {gap !== null && ownMs !== null && ownMs !== undefined ? (
        <p className="m-0 text-xs tabular-nums text-primary">
          {t("records.yours", { time: formatSolveTime(ownMs) })}
          {" · "}
          {gap <= 0
            ? t("records.beaten")
            : t("records.behind", { seconds: formatSeconds(gap) })}
        </p>
      ) : null}
    </div>
  );
}

export function RecordsTable({ rows, world, isWorld, ownBests, scope }: Props) {
  const { language, t } = useLanguage();
  const [openEvent, setOpenEvent] = useState<string | null>(null);
  const [detail, setDetail] = useState<RecordTarget | null>(null);
  const openDetail = (eventId: string, kind: "single" | "average", value: number | null) =>
    scope && value !== null && value > 0 ? () => setDetail({ eventId, kind, value, scope }) : undefined;
  const reconstructions = (eventId: string) => {
    if (!isWorld) return [];
    const row = rows.find(item => item.eventId === eventId);
    return [...wrEntriesFor(eventId, "single", row?.single), ...wrEntriesFor(eventId, "average", row?.average)];
  };
  const dialogEntries = openEvent ? reconstructions(openEvent) : [];
  return (
    <>
    <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map(row => {
        const own = ownBests[row.eventId] ?? null;
        const hasWr = reconstructions(row.eventId).length > 0;
        return (
          <li key={row.eventId} className="rounded-2xl bg-surface p-4">
            <div className="mb-3 flex min-h-8 items-center justify-between gap-2">
              <h3 className="m-0 text-sm font-semibold tracking-tight text-ink">
                {wcaEventName(row.eventId, language)}
              </h3>
              {hasWr ? (
                <Button variant="soft" size="xs" onClick={() => setOpenEvent(row.eventId)}>
                  {t("records.wr.open")}
                </Button>
              ) : null}
            </div>
            <dl className="m-0 grid grid-cols-2 gap-4">
              <div>
                <dt className="mb-1 text-xs font-semibold text-muted">
                  {t("wca.records.single")}
                </dt>
                <dd className="m-0">
                  <Cell
                    eventId={row.eventId}
                    field="single"
                    value={row.single}
                    world={world}
                    isWorld={isWorld}
                    ownMs={own?.singleMs}
                    onOpen={openDetail(row.eventId, "single", row.single)}
                  />
                </dd>
              </div>
              <div>
                <dt className="mb-1 text-xs font-semibold text-muted">
                  {t("wca.records.average")}
                </dt>
                <dd className="m-0">
                  <Cell
                    eventId={row.eventId}
                    field="average"
                    value={row.average}
                    world={world}
                    isWorld={isWorld}
                    ownMs={own?.averageMs}
                    onOpen={openDetail(row.eventId, "average", row.average)}
                  />
                </dd>
              </div>
            </dl>
          </li>
        );
      })}
    </ul>
    {openEvent ? (
      <WrReconstructionDialog
        eventId={openEvent}
        eventName={wcaEventName(openEvent, language)}
        entries={dialogEntries}
        open
        onOpenChange={open => {
          if (!open) setOpenEvent(null);
        }}
      />
    ) : null}
    <RecordDetailDialog target={detail} onClose={() => setDetail(null)} />
    </>
  );
}
