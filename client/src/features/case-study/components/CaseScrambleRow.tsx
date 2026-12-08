import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/Button";
import { Check, Copy, Dices, MoreHorizontal, Timer } from "@/components/ui/Icon";
import { RoundButton } from "@/components/ui/DesignSystem";
import { OptionsGroup, OptionsRow, OptionsSheet } from "@/components/common/OptionsSheet";
import { useMediaQuery } from "@/features/play/lib/useMediaQuery";
import { useLanguage } from "@/contexts/LanguageContext";
import type { TimerEventId } from "@/lib/timerEvents";
import { buildTimerPath } from "@/lib/timerLink";

const AUF = ["", "U ", "U2 ", "U' "] as const;

export function withRandomAuf(scramble: string, random: () => number = Math.random) {
  const pre = AUF[Math.floor(random() * AUF.length)];
  const post = AUF[Math.floor(random() * AUF.length)];
  return `${pre}${scramble} ${post}`.replace(/\s+/g, " ").trim();
}

export type CasePractice = {
  eventId: TimerEventId;
  scramble: string;
};

export function CaseScrambleRow({ eventId, scramble }: CasePractice) {
  const { t } = useLanguage();
  const [, navigate] = useLocation();
  const [auf, setAuf] = useState(false);
  const [roll, setRoll] = useState(0);
  const [copied, setCopied] = useState(false);
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const [menuOpen, setMenuOpen] = useState(false);
  const canAuf = eventId === "333";
  const text = useMemo(
    () => (auf && canAuf ? withRandomAuf(scramble) : scramble),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scramble, auf, canAuf, roll]
  );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1_500);
    } catch {
      window.prompt(t("caseScramble.manual"), text);
    }
  };
  if (phone) {
    return (
      <div className="mt-3 flex items-center gap-2 rounded-xl bg-surface-2 py-2 pl-3 pr-2" data-testid="case-scramble">
        <p
          data-testid="case-scramble-text"
          className="m-0 min-w-0 flex-1 break-words font-mono text-sm text-ink"
          aria-label={t("caseScramble.title")}
        >
          {text}
        </p>
        <RoundButton
          size="sm"
          tone="plain"
          label={t("caseScramble.title")}
          icon={<MoreHorizontal />}
          onClick={() => setMenuOpen(true)}
        />
        <OptionsSheet open={menuOpen} onOpenChange={setMenuOpen} title={t("caseScramble.title")}>
          <OptionsGroup title={t("caseScramble.title")}>
            <p className="m-0 break-words px-1 font-mono text-sm text-ink">{text}</p>
            <OptionsRow
              icon={copied ? <Check /> : <Copy />}
              label={copied ? t("caseScramble.copied") : t("caseScramble.copy")}
              onClick={() => void copy()}
            />
            <OptionsRow
              icon={<Timer />}
              label={t("caseScramble.openTimer")}
              onClick={() => navigate(buildTimerPath(eventId, text))}
            />
            {canAuf ? (
              <OptionsRow
                icon={<Dices />}
                label={auf ? `${t("caseScramble.auf")} · ${t("caseScramble.aufAgain")}` : t("caseScramble.auf")}
                onClick={() => {
                  if (auf) setRoll(value => value + 1);
                  else setAuf(true);
                }}
              />
            ) : null}
          </OptionsGroup>
        </OptionsSheet>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-xl bg-surface-2 p-3 sm:mt-4" data-testid="case-scramble">
      <p className="mb-1 text-xs font-semibold text-muted">
        {t("caseScramble.title")}
      </p>
      <p
        data-testid="case-scramble-text"
        className="mb-2 break-words font-mono text-sm text-ink"
      >
        {text}
      </p>
      <p className="mb-3 text-xs text-muted max-sm:hidden">{t("caseScramble.hint")}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2 sm:mt-0">
        <Button variant="soft" size="sm" onClick={() => void copy()}>
          {copied ? t("caseScramble.copied") : t("caseScramble.copy")}
        </Button>
        <Button
          variant="soft"
          size="sm"
          onClick={() => navigate(buildTimerPath(eventId, text))}
        >
          <Timer className="mr-1 text-base" aria-hidden="true" />
          {t("caseScramble.openTimer")}
        </Button>
        {canAuf ? (
          <>
            <Button
              variant={auf ? "selected" : "soft"}
              size="sm"
              aria-pressed={auf}
              onClick={() => setAuf(value => !value)}
            >
              {t("caseScramble.auf")}
            </Button>
            {auf ? (
              <Button
                variant="soft"
                size="sm"
                onClick={() => setRoll(value => value + 1)}
              >
                <Dices className="mr-1 text-base" aria-hidden="true" />
                {t("caseScramble.aufAgain")}
              </Button>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
