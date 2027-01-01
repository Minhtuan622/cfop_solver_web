import { useSearch } from "wouter";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { Select } from "@/components/ui/Select";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CubeNet } from "@/components/common/CubeNet";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/FormControls";
import { StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { randomThreeByThreeScramble } from "@/lib/cubeScramble";
import { CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import { formatSolveTime as formatDuration } from "@/lib/solveHistory";
import {
  analyzeScramble,
  checkMemo,
  formatMemo,
  memoToCells,
  parseMemoLetters,
  schemeBuffer,
  toLetters,
  type BldMemoSet,
  type BldPieceKind,
  type MemoVerdict,
} from "../lib/bldMemoCheck";
import {
  gradeMemo,
  practiceStats,
  readBldProfile,
  recordPracticeAttempt,
  setLetterScheme,
  writeBldProfile,
  type BldPracticeMode,
  type BldProfile,
} from "../lib/bldProfile";
import { BldLetterSchemeEditor } from "./BldLetterSchemeEditor";

const MODES: BldPracticeMode[] = ["memo", "execution", "review"];
const KINDS: BldPieceKind[] = ["edge", "corner"];
const MAX_PAIR_RECORDS = 6;

type KindResult = { verdict: MemoVerdict; typed: string[]; reference: string[] };
type Result = { edge: KindResult; corner: KindResult; ok: boolean; durationMs: number };

function safeAnalyze(scramble: string, scheme: BldProfile["letterScheme"]) {
  try {
    return analyzeScramble(scramble, scheme);
  } catch {
    return null;
  }
}

export function BldMemoPractice() {
  const { t } = useLanguage();
  const [profile, setProfile] = useState<BldProfile>(() => readBldProfile());
  const [mode, setMode] = useState<BldPracticeMode>("memo");
  const [showScheme, setShowScheme] = useState(false);
  const [scramble, setScramble] = useState(() => randomThreeByThreeScramble());
  const [edgeText, setEdgeText] = useState("");
  const [cornerText, setCornerText] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [executing, setExecuting] = useState(false);
  const [executionMs, setExecutionMs] = useState(0);
  const [scrambleError, setScrambleError] = useState(false);
  const firstInput = useRef<HTMLInputElement>(null);
  const anchor = useRef<HTMLElement>(null);
  const search = useSearch();

  // Lối tắt từ Bấm giờ (?memo): đưa thẳng tới phần này. Chờ một nhịp cho các khối phía trên dàn xong.
  useEffect(() => {
    if (!new URLSearchParams(search).has("memo")) return undefined;
    // Danh mục phía dưới nạp muộn: lúc đầu trang còn ngắn nên cuộn chưa tới, cuộn lại một lần nữa.
    const timers = [400, 1500].map(delay => window.setTimeout(() => anchor.current?.scrollIntoView({ block: "start" }), delay));
    return () => timers.forEach(window.clearTimeout);
  }, [search]);

  useEffect(() => {
    const reload = () => setProfile(readBldProfile());
    window.addEventListener(CFOP_CLOUD_SYNC_EVENT, reload);
    return () => window.removeEventListener(CFOP_CLOUD_SYNC_EVENT, reload);
  }, []);

  const scheme = profile.letterScheme;
  const analysis = useMemo(() => safeAnalyze(scramble, scheme), [scramble, scheme]);
  const stats = practiceStats(profile, mode);

  const commit = useCallback((next: BldProfile) => {
    setProfile(next);
    writeBldProfile(next);
  }, []);

  const reset = (nextScramble?: string) => {
    setScramble(nextScramble ?? randomThreeByThreeScramble());
    setEdgeText("");
    setCornerText("");
    setResult(null);
    setExecuting(false);
    setStartedAt(Date.now());
  };

  const switchMode = (next: BldPracticeMode) => {
    setMode(next);
    reset(next === "review" ? "" : undefined);
    setScrambleError(false);
  };

  const referenceLetters = (set: BldMemoSet) => toLetters(set.reference, scheme, set.kind);

  const check = () => {
    // Đã chấm bài này rồi (chưa sửa memo, chưa đổi scramble) thì không ghi thêm lượt nữa.
    if (result) return;
    if (!analysis) {
      setScrambleError(true);
      return;
    }
    const durationMs = Date.now() - startedAt;
    const texts = { edge: edgeText, corner: cornerText };
    const sets = { edge: analysis.edge, corner: analysis.corner };
    const results = {} as Record<BldPieceKind, KindResult>;
    let next = profile;
    for (const kind of KINDS) {
      const typed = parseMemoLetters(texts[kind]);
      const verdict = checkMemo(sets[kind].initial, kind, schemeBuffer(scheme, kind), memoToCells(typed, scheme, kind));
      const reference = referenceLetters(sets[kind]);
      results[kind] = { verdict, typed, reference };
      // Cặp sai đưa vào ôn tập; memo đúng thì ghi nhận các cặp chuẩn là đã nhớ.
      const pairIndex = verdict.ok ? -1 : Math.min(Math.floor(Math.max(verdict.wrongIndex, 0) / 2), Math.max(0, Math.ceil(reference.length / 2) - 1));
      const pairs = formatMemo(reference).split(" ").filter(Boolean);
      if (!verdict.ok && pairs[pairIndex]) {
        next = gradeMemo(next, { key: `memo:${kind}:${pairs[pairIndex]}`, memo: pairs[pairIndex], kind }, "again");
      } else if (verdict.ok) {
        for (const pair of pairs.slice(0, MAX_PAIR_RECORDS)) next = gradeMemo(next, { key: `memo:${kind}:${pair}`, memo: pair, kind }, "good");
      }
    }
    const ok = results.edge.verdict.ok && results.corner.verdict.ok;
    next = recordPracticeAttempt(next, { mode, ok, durationMs: mode === "review" ? 0 : durationMs, memoLength: results.edge.reference.length + results.corner.reference.length });
    commit(next);
    setResult({ ...results, ok, durationMs });
  };

  const finishExecution = (ok: boolean) => {
    const ms = Date.now() - executionMs;
    if (analysis) commit(recordPracticeAttempt(profile, { mode: "execution", ok, durationMs: ms, memoLength: analysis.edge.reference.length + analysis.corner.reference.length }));
    setExecuting(false);
    setResult({ edge: { verdict: { ok, wrongIndex: -1, reason: ok ? "ok" : "wrongLetter" }, typed: [], reference: [] }, corner: { verdict: { ok, wrongIndex: -1, reason: ok ? "ok" : "wrongLetter" }, typed: [], reference: [] }, ok, durationMs: ms });
  };

  const message = (kind: BldPieceKind, item: KindResult) => {
    const { verdict } = item;
    if (verdict.ok) return t("bld.practice.kindOk", { kind: t(`bld.scheme.${kind}`) });
    const letter = item.typed[verdict.wrongIndex] ?? "";
    const kindLabel = t(`bld.scheme.${kind}`);
    // Thiếu chữ: wrongIndex là số chữ đã gõ, nên "sau chữ thứ" chính là số đó, không cộng thêm 1.
    if (verdict.reason === "incomplete")
      return verdict.wrongIndex === 0 ? t("bld.practice.reason.empty", { kind: kindLabel }) : t("bld.practice.reason.incomplete", { kind: kindLabel, position: verdict.wrongIndex });
    return t(`bld.practice.reason.${verdict.reason}`, { kind: kindLabel, position: verdict.wrongIndex + 1, letter });
  };

  const renderReference = () => analysis ? (
    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
      {KINDS.map(kind => (
        <div key={kind}>
          <dt className="text-muted">{t(`bld.scheme.${kind}`)}</dt>
          <dd className="font-mono text-ink" data-testid={`bld-reference-${kind}`}>{formatMemo(referenceLetters(analysis[kind])) || t("bld.practice.solved")}</dd>
        </div>
      ))}
    </dl>
  ) : null;

  const scrambleReady = mode !== "review" || scramble.trim().length > 0;

  return (
    <section ref={anchor} className="scroll-mt-4 rounded-card bg-surface p-4 sm:p-6" aria-label={t("bld.practice.title")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-ink">{t("bld.practice.title")}</h3>
          <p className="mt-1 text-sm text-muted">{t("bld.practice.subtitle")}</p>
        </div>
        <Button type="button" variant="secondary" size="sm" aria-expanded={showScheme} onClick={() => setShowScheme(value => !value)}>
          {t("bld.scheme.title")}
        </Button>
      </div>

      {showScheme ? (
        <div className="mt-4 rounded-card bg-surface-2 p-4">
          <BldLetterSchemeEditor key={profile.letterSchemeUpdatedAt} scheme={scheme} onSave={next => { commit(setLetterScheme(profile, next)); reset(); }} />
        </div>
      ) : null}

      <Select aria-label={t("bld.practice.modes")} className="mt-4 sm:w-60" value={mode} onChange={event => switchMode(event.target.value as typeof mode)}>
        {MODES.map(item => (
          <option key={item} value={item}>
            {t(`bld.practice.mode.${item}`)}
          </option>
        ))}
      </Select>
      <p className="mt-2 text-sm text-muted">{t(`bld.practice.modeHelp.${mode}`)}</p>

      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted" aria-label={t("bld.practice.stats")}>
        <span>{t("bld.practice.statsTotal", { count: stats.total })}</span>
        <span>{t("bld.practice.statsRate", { rate: Math.round(stats.rate * 100) })}</span>
        {stats.bestMs ? <span>{t("bld.practice.statsBest", { time: formatDuration(stats.bestMs) })}</span> : null}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div>
          {mode === "review" ? (
            <div>
              <label htmlFor="bld-review-scramble" className="mb-1.5 block text-sm font-medium text-ink">{t("bld.practice.scrambleLabel")}</label>
              <Textarea id="bld-review-scramble" rows={2} value={scramble} className="font-mono" onChange={event => { setScramble(event.target.value); setResult(null); setScrambleError(false); }} placeholder="R U R' U' …" />
            </div>
          ) : (
            <p className="rounded-field bg-surface-2 px-3.5 py-2.5 font-mono text-sm text-ink" aria-label={t("bld.practice.scrambleLabel")}>{scramble}</p>
          )}
          {analysis && scrambleReady ? <div className="mt-3 max-w-xs"><CubeNet whiteTop state={analysis.state} compact /></div> : null}
          {scrambleError || (mode === "review" && scramble.trim() && !analysis) ? <ErrorNote className="mt-2">{t("bld.practice.scrambleError")}</ErrorNote> : null}
        </div>

        <div className="space-y-3">
          {mode === "execution" ? (
            <>
              <p className="text-sm text-muted">{t("bld.practice.executionHint")}</p>
              {renderReference()}
              {analysis?.parity ? <p className="text-sm text-warning">{t("bld.practice.parity")}</p> : null}
              <div className="flex flex-wrap gap-2">
                {executing ? (
                  <>
                    <Button type="button" variant="success" onClick={() => finishExecution(true)}>{t("bld.practice.executedOk")}</Button>
                    <Button type="button" variant="danger" onClick={() => finishExecution(false)}>{t("bld.practice.executedDnf")}</Button>
                  </>
                ) : (
                  <Button type="button" variant="primary" disabled={!analysis} onClick={() => { setExecutionMs(Date.now()); setExecuting(true); setResult(null); }}>{t("bld.practice.startExecution")}</Button>
                )}
              </div>
            </>
          ) : (
            <>
              {KINDS.map(kind => (
                <div key={kind}>
                  <label htmlFor={`bld-memo-${kind}`} className="mb-1.5 block text-sm font-medium text-ink">
                    {t("bld.practice.memoLabel", { kind: t(`bld.scheme.${kind}`), buffer: scheme[`${kind}Letters`][schemeBuffer(scheme, kind)] })}
                  </label>
                  <Input
                    id={`bld-memo-${kind}`}
                    ref={kind === "edge" ? firstInput : undefined}
                    value={kind === "edge" ? edgeText : cornerText}
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint={kind === "edge" ? "next" : "done"}
                    className="font-mono uppercase"
                    placeholder="AB CD EF"
                    onFocus={event => event.currentTarget.scrollIntoView({ block: "center", behavior: "smooth" })}
                    onChange={event => { (kind === "edge" ? setEdgeText : setCornerText)(event.target.value); setResult(null); }}
                    onKeyDown={event => { if (event.key === "Enter" && kind === "corner") check(); }}
                  />
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="primary" disabled={!analysis || !scrambleReady || Boolean(result)} onClick={check}>{t("bld.practice.check")}</Button>
                {mode === "memo" ? <Button type="button" variant="secondary" onClick={() => reset()}>{t("bld.practice.newScramble")}</Button> : null}
              </div>
            </>
          )}
        </div>
      </div>

      {result ? (
        <div className="mt-4" aria-live="polite">
          <StatusFeedback tone={result.ok ? "success" : "danger"} title={t(result.ok ? "bld.practice.correct" : "bld.practice.incorrect")}>
            {mode === "execution" ? (
              <span>{t("bld.practice.executionTime", { time: formatDuration(result.durationMs) })}</span>
            ) : (
              <span className="block space-y-1">
                {KINDS.map(kind => <span key={kind} className="block">{message(kind, result[kind])}</span>)}
                {mode === "memo" ? <span className="block">{t("bld.practice.memoTime", { time: formatDuration(result.durationMs) })}</span> : null}
              </span>
            )}
          </StatusFeedback>
          {mode !== "execution" && !result.ok ? (
            <div className="mt-3">
              <p className="text-sm font-medium text-ink">{t("bld.practice.referenceTitle")}</p>
              {renderReference()}
              <p className="mt-2 text-sm text-muted">{t("bld.practice.wrongPairsSaved")}</p>
            </div>
          ) : null}
          {mode === "memo" ? <div className="mt-3"><Button type="button" variant="primary" size="sm" onClick={() => reset()}>{t("bld.practice.next")}</Button></div> : null}
          {mode === "execution" ? <div className="mt-3"><Button type="button" variant="primary" size="sm" onClick={() => reset()}>{t("bld.practice.next")}</Button></div> : null}
        </div>
      ) : null}
    </section>
  );
}
