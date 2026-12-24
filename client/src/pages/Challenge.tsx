import { useEffect, useMemo, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Share } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { PuzzleScramblePreview } from "@/components/common/PuzzleScramblePreview";
import { ScrambleMoves } from "@/components/common/ScrambleMoves";
import { SolveTimer, type TimerCompletion } from "@/components/common/SolveTimer";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  MAX_NAME,
  buildChallengePath,
  challengeTime,
  cleanName,
  parseChallengeLink,
  rankResults,
  readChallengeName,
  readMine,
  saveChallengeName,
  saveMine,
  type Challenge as ChallengeData,
  type ChallengeResult,
} from "@/features/challenge/lib/challengeLink";
import { formatSeconds, formatShortSolveTime } from "@/lib/formatShortSolveTime";
import { addSolveHistory } from "@/lib/solveHistory";
import { shareOrCopy } from "@/lib/share";
import { TIMER_EVENTS, generateTimerScramble, timerEventLabel, timerPreviewPuzzleId, type TimerEventId } from "@/lib/timerEvents";
import { cn } from "@/lib/utils";

const EVENTS: readonly TimerEventId[] = ["333", "222", "444", "555", "666", "777", "333oh", "pyram", "skewb", "minx", "sq1", "clock"];

const resultText = (result: Pick<ChallengeResult, "ms" | "penalty">) =>
  result.penalty === "DNF" ? "DNF" : `${formatShortSolveTime(challengeTime(result))}${result.penalty === "+2" ? "+" : ""}`;

function CreateChallenge({ initial, label }: { initial: TimerEventId; label: string }) {
  const { language, t } = useLanguage();
  const [, navigate] = useLocation();
  const [eventId, setEventId] = useState<TimerEventId>(initial);
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    const scramble = await generateTimerScramble(eventId);
    setBusy(false);
    navigate(buildChallengePath({ eventId, scramble: scramble.replace(/\s+/g, " ").trim(), results: [] }));
  };
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Select value={eventId} onChange={event => setEventId(event.target.value as TimerEventId)} aria-label={t("challenge.event")} className="min-w-32">
        {EVENTS.filter(id => TIMER_EVENTS.some(item => item.id === id)).map(id => (
          <option key={id} value={id}>
            {timerEventLabel(id, language)}
          </option>
        ))}
      </Select>
      <Button variant="primary" size="md" loading={busy} onClick={() => void create()}>
        {label}
      </Button>
    </div>
  );
}

function ChallengeBoard({ challenge }: { challenge: ChallengeData }) {
  const { language, t } = useLanguage();
  const [mine, setMine] = useState(() => readMine(challenge));
  const [name, setName] = useState(readChallengeName);
  const myName = cleanName(name);
  // Link mình vừa nhận lại có thể đã có tên mình: thay bằng lượt lưu trên máy, không ghi hai lần.
  const results = useMemo(() => {
    if (!mine) return challenge.results;
    const others = challenge.results.filter(item => item.name !== myName);
    return [...others, { name: myName || t("challenge.name"), ms: mine.ms, penalty: mine.penalty }];
  }, [challenge.results, mine, myName, t]);
  const ranked = rankResults(results);

  const onComplete = (completion: TimerCompletion) => {
    const penalty = completion.automaticPenalty;
    addSolveHistory({
      elapsedMs: completion.elapsedMs,
      inspectionMs: completion.inspectionMs,
      penalty,
      phaseSplits: completion.phaseSplits,
      input: challenge.scramble,
      inputKind: "scramble",
      moves: 0,
      eventId: challenge.eventId,
      source: "manual",
    });
    saveMine(challenge, completion.elapsedMs, penalty);
    setMine(readMine(challenge) ?? { id: "", ms: completion.elapsedMs, penalty });
  };

  const send = async () => {
    saveChallengeName(myName);
    const url = `${window.location.origin}${buildChallengePath({ ...challenge, results: mine ? results : challenge.results })}`;
    const outcome = await shareOrCopy({ title: t("challenge.title"), text: t("challenge.shareText"), url });
    if (outcome === "copied") toast.success(t("challenge.copied"));
    if (outcome === "failed") toast.error(t("challenge.copyFailed"));
  };

  const myTime = mine ? challengeTime(mine) : null;
  const rival = rankResults(challenge.results.filter(item => item.name !== myName))[0];
  const verdict =
    myTime === null || !rival || challengeTime(rival) === Infinity
      ? ""
      : myTime <= challengeTime(rival)
        ? t("challenge.ahead")
        : Number.isFinite(myTime)
          ? t("challenge.behind", { name: rival.name, time: formatSeconds(myTime - challengeTime(rival)) })
          : "";

  return (
    <>
      <section className="flex w-full flex-col items-center gap-3 rounded-card bg-surface p-5 text-center" aria-label="Scramble">
        <p className="m-0 text-xs font-semibold text-muted">{timerEventLabel(challenge.eventId, language)}</p>
        <p className="m-0 max-w-2xl text-balance break-words font-mono text-lg font-semibold leading-relaxed text-ink sm:text-2xl">
          <ScrambleMoves scramble={challenge.scramble} />
        </p>
        {timerPreviewPuzzleId(challenge.eventId) ? (
          /* Khung xem trước cần chiều cao cố định, không thì sơ đồ 2D bị bóp thành một vệt. */
          <div className="h-56 w-full max-w-xs sm:h-64">
            <PuzzleScramblePreview eventId={challenge.eventId} scramble={challenge.scramble} language={language} toggleSideOnPhone />
          </div>
        ) : null}
      </section>

      {mine ? (
        <section className="flex w-full flex-col items-center gap-3 rounded-card bg-surface p-5 text-center" aria-live="polite">
          <p className="m-0 font-display text-3xl font-bold tabular-nums text-ink">{t("challenge.mine", { time: resultText(mine) })}</p>
          {verdict ? <p className="m-0 text-sm font-semibold text-muted">{verdict}</p> : null}
          <Input value={name} maxLength={MAX_NAME} onChange={event => setName(event.target.value)} placeholder={t("challenge.name")} aria-label={t("challenge.name")} className="max-w-xs text-center" />
          <Button variant="primary" size="md" icon={<Share aria-hidden="true" />} disabled={!myName} onClick={() => void send()}>
            {t("challenge.send")}
          </Button>
        </section>
      ) : (
        <section className="w-full rounded-card bg-surface p-5 text-center">
          <SolveTimer key={challenge.scramble} onComplete={onComplete} />
          <Button variant="ghost" size="sm" icon={<Share aria-hidden="true" />} onClick={() => void send()}>
            {t("challenge.invite")}
          </Button>
        </section>
      )}

      <section className="w-full rounded-card bg-surface p-5">
        <h2 className="m-0 mb-2 text-base font-semibold text-ink">{t("challenge.board")}</h2>
        {ranked.length ? (
          <ol className="m-0 flex list-none flex-col gap-1 p-0">
            {ranked.map((item, index) => (
              <li key={`${item.name}-${index}`} className={cn("flex items-center justify-between gap-3 rounded-field px-3 py-2", index === 0 ? "bg-primary-soft" : "bg-surface-2")}>
                <span className="min-w-0 truncate text-sm font-semibold text-ink">
                  {index + 1}. {item.name}
                </span>
                <span className="font-mono text-base font-semibold tabular-nums text-ink">{resultText(item)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="m-0 text-sm text-muted">{t("challenge.empty")}</p>
        )}
      </section>
    </>
  );
}

/** Thách đấu bằng link: cùng scramble, ai nhanh hơn. Không cần tài khoản, không lưu gì ở máy chủ. */
export default function Challenge() {
  const { t } = useLanguage();
  const search = useSearch();
  const challenge = useMemo(() => parseChallengeLink(search), [search]);
  useEffect(() => window.scrollTo?.(0, 0), [challenge?.scramble]);

  return (
    <div className={pageContainerClass("compact", "flex flex-col items-center gap-4")}>
      <PageHeader quiet title={t("challenge.title")} />
      {challenge ? (
        <>
          <ChallengeBoard key={`${challenge.eventId} ${challenge.scramble}`} challenge={challenge} />
          <CreateChallenge initial={challenge.eventId} label={t("challenge.new")} />
        </>
      ) : (
        <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-card bg-surface p-8 text-center">
          <p className="m-0 font-display text-3xl font-bold text-ink">{t("challenge.title")}</p>
          <p className="m-0 text-sm text-muted">{t("challenge.intro")}</p>
          <CreateChallenge initial="333" label={t("challenge.create")} />
        </div>
      )}
    </div>
  );
}
