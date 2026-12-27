import { formatSeconds } from "./formatShortSolveTime";
import type { Translate } from "./i18n";
import type { PeriodSampleEvidence } from "./observedPeriodStats";

const time = (ms: number | null) => ms === null ? "—" : `${formatSeconds(ms)}s`;

/** Same factual current/prior labels in both existing compare surfaces. */
export function periodEvidenceLabels(current: PeriodSampleEvidence | null, previous: PeriodSampleEvidence | null, t: Translate) {
  if (!current || !previous) return null;
  return {
    count: t("history.period.validDnfPair", { valid: current.validCount, priorValid: previous.validCount, dnf: current.dnfCount, priorDnf: previous.dnfCount }),
    median: t("history.period.medianPair", { current: time(current.medianMs), previous: time(previous.medianMs) }),
    iqr: t("history.period.iqrPair", { current: time(current.iqrMs), previous: time(previous.iqrMs) }),
  };
}
