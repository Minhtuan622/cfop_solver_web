import { useMemo, useState } from "react";
import { Link } from "wouter";
import { Button, buttonClass } from "@/components/ui/Button";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { CubeNet } from "@/components/common/CubeNet";
import { MoveChip, moveStateAt } from "@/components/common/MoveChip";
import { useLanguage } from "@/contexts/LanguageContext";
import { KEYHOLE_MOVES, KEYHOLE_SETUP, keyholeCheckpoints, type KeyholeSlot } from "../lib/keyholeExercise";

export function KeyholeExercisePage() {
  const { t } = useLanguage();
  const [cursor, setCursor] = useState(0);
  const checkpoints = useMemo(keyholeCheckpoints, []);
  const checkpoint = checkpoints[cursor]!;
  const complete = cursor === KEYHOLE_MOVES.length;
  const slotOrder: KeyholeSlot[] = ["FR", "FL", "BR", "BL"];
  return (
    <div className={pageContainerClass("default", "min-w-0 desk:h-full desk:overflow-y-auto")}>
      <div className="mx-auto flex max-w-4xl min-w-0 flex-col gap-4">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="mb-1 text-xl font-semibold tracking-tight text-ink sm:text-3xl">{t("learn.keyhole.title")}</h2>
            <p className="mb-0 text-sm text-muted">{t("learn.keyhole.hint")}</p>
          </div>
          <Link href="/learn" className={buttonClass("soft", "md") + " min-h-11 whitespace-normal"}>{t("learn.keyhole.back")}</Link>
        </header>
        <section aria-label={t("learn.keyhole.setup")} className="rounded-card bg-surface p-4">
          <h3 className="mb-1 text-sm font-semibold text-ink">{t("learn.keyhole.setup")}</h3>
          <p className="mb-2 text-sm text-muted">{t("learn.keyhole.setupHint")}</p>
          <code className="block break-words font-mono text-sm font-semibold text-ink">{KEYHOLE_SETUP}</code>
        </section>
        <section aria-label={t("learn.keyhole.replay")} className="grid min-w-0 items-start gap-4 rounded-card bg-surface p-3 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <CubeNet state={checkpoint.state} className="mx-auto" />
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("learn.keyhole.moves")}>
              {KEYHOLE_MOVES.map((move, index) => (
                <MoveChip key={index} size="lg" state={moveStateAt(index + 1, cursor)} onClick={() => setCursor(index + 1)}>
                  {move}
                </MoveChip>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label={t("learn.keyhole.replay")}>
              <Button variant="soft" className="min-h-11 min-w-0 whitespace-normal leading-normal" onClick={() => setCursor(0)} disabled={cursor === 0}>{t("guide.reset")}</Button>
              <Button variant="soft" className="min-h-11 min-w-0 whitespace-normal leading-normal" onClick={() => setCursor(value => Math.max(0, value - 1))} disabled={cursor === 0}>{t("guide.previous")}</Button>
              <Button variant="primary" className="min-h-11 min-w-0 whitespace-normal leading-normal" onClick={() => setCursor(value => Math.min(KEYHOLE_MOVES.length, value + 1))} disabled={complete}>{t("solverWizard.follow.next")}</Button>
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <div className="rounded-panel bg-surface-2 p-3" role="status" aria-live="polite">
              <h3 className="mb-1 text-sm font-semibold text-ink">{t("learn.keyhole.stepOf", { step: cursor, total: KEYHOLE_MOVES.length })}</h3>
              <p className="mb-0 text-sm text-ink">{t(`learn.keyhole.checkpoint.${cursor}`)}</p>
            </div>
            <dl className="m-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 text-sm text-ink">
              <dt>{t("learn.keyhole.cross")}</dt>
              <dd className="m-0 font-semibold">{t(checkpoint.cross ? "learn.keyhole.aligned" : "learn.keyhole.offset")}</dd>
              <dt>{t("learn.keyhole.cornerPosition")}</dt>
              <dd className="m-0 font-mono font-semibold">{checkpoint.targetCorner ?? "—"}</dd>
              <dt>{t("learn.keyhole.edgePosition")}</dt>
              <dd className="m-0 font-mono font-semibold">{checkpoint.targetEdge ?? "—"}</dd>
            </dl>
            <table className="w-full text-left text-sm text-ink" style={{ tableLayout: "fixed" }} aria-label={t("learn.keyhole.slotStatus")}>
              <thead>
                <tr><th scope="col" className="py-1.5">{t("learn.keyhole.slot")}</th><th scope="col" className="break-words py-1.5">{t("learn.keyhole.corner")}</th><th scope="col" className="break-words py-1.5">{t("learn.keyhole.edge")}</th></tr>
              </thead>
              <tbody>
                {slotOrder.map(slot => (
                  <tr key={slot} className="align-top">
                    <th scope="row" className="py-1.5 font-medium">{slot}</th>
                    <td className="py-1.5">{t(checkpoint.slots[slot].corner ? "learn.keyhole.correct" : "learn.keyhole.notCorrect")}</td>
                    <td className="py-1.5">{t(checkpoint.slots[slot].edge ? "learn.keyhole.correct" : "learn.keyhole.notCorrect")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {complete ? <p className="mb-0 font-semibold text-success">{t("learn.keyhole.done")}</p> : null}
            <p className="mb-0 text-xs leading-relaxed text-muted">{t("learn.keyhole.limit")}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
