import { useEffect, useRef } from "react";
import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { readStoredValue } from "@/lib/browserStorage";
import { normalizeTimerEventId } from "@/lib/timerEvents";
import { PracticeCaseTrendCard } from "./PracticeCaseTrendCard";

/** A standalone read-only view: no timer, scramble generation, relay or session changes. */
export default function PracticeCaseTrendView() {
  const { t } = useLanguage();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return (
    <div className={pageContainerClass("narrow", "min-w-0 flex flex-col gap-4")}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 ref={heading} tabIndex={-1} className="m-0 min-w-0 break-words text-2xl font-display font-bold tracking-tight text-ink sm:text-3xl">{t("timer.practiceTrend.title")}</h1>
        <Link href="/timer" className={`${buttonClass("soft")} min-h-11`}>{t("timer.practiceTrend.back")}</Link>
      </header>
      <PracticeCaseTrendCard eventId={normalizeTimerEventId(readStoredValue("cfop-timer-event"))} />
    </div>
  );
}
