import { copyText } from "@/lib/copyText";
import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { Check, Copy, Dices, MoreHorizontal, Timer } from "@/components/ui/Icon";
import { RoundButton } from "@/components/ui/DesignSystem";
import { OptionsGroup, OptionsRow, OptionsSheet } from "@/components/common/OptionsSheet";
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
  /** Scramble đưa sang đồng hồ, khi `scramble` hiển thị bằng ký hiệu riêng của bộ công thức. */
  timerScramble?: string;
};

export function CaseScrambleRow({ eventId, scramble, timerScramble }: CasePractice) {
  const { t } = useLanguage();
  const [, navigate] = useLocation();
  const [auf, setAuf] = useState(false);
  const [roll, setRoll] = useState(0);
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const canAuf = eventId === "333";
  const text = useMemo(
    () => (auf && canAuf ? withRandomAuf(scramble) : scramble),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scramble, auf, canAuf, roll]
  );
  const copy = async () => {
    if (!(await copyText(text))) {
      window.prompt(t("caseScramble.manual"), text);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1_500);
  };
  return (
    <div className="mt-3 flex items-center gap-2 rounded-xl bg-surface-2 py-2 pl-3 pr-2" data-testid="case-scramble">
      <div className="min-w-0 flex-1">
        <span className="block text-xs text-muted">{t("caseScramble.label")}</span>
        <p
          data-testid="case-scramble-text"
          className="m-0 break-words font-mono text-sm text-ink"
          aria-label={t("caseScramble.title")}
        >
          {text}
        </p>
      </div>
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
          <p className="m-0 px-1 text-xs text-muted">{t("caseScramble.hint")}</p>
          <OptionsRow
            icon={copied ? <Check /> : <Copy />}
            label={copied ? t("caseScramble.copied") : t("caseScramble.copy")}
            onClick={() => void copy()}
          />
          <OptionsRow
            icon={<Timer />}
            label={t("caseScramble.openTimer")}
            onClick={() => navigate(buildTimerPath(eventId, timerScramble ?? text))}
          />
          {canAuf ? (
            <OptionsRow
              icon={<Dices />}
              label={auf ? t("caseScramble.aufAgain") : t("caseScramble.auf")}
              onClick={() => {
                if (auf) setRoll(value => value + 1);
                else setAuf(true);
              }}
            />
          ) : null}
          {auf && canAuf ? (
            <OptionsRow icon={<Check />} label={t("caseScramble.aufOff")} onClick={() => setAuf(false)} />
          ) : null}
        </OptionsGroup>
      </OptionsSheet>
    </div>
  );
}
