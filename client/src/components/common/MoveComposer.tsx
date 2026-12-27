import { useState } from "react";
import { Minus, Plus, RotateCcw, Undo2, X } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/StudioUI";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  CLOCK_AMOUNTS,
  CLOCK_PINS,
  CLOCK_TARGETS,
  solutionNotationFor,
  tokenizeSolution,
  type NotationGroup,
} from "@/lib/solutionNotation";
import { DEFAULT_TIMER_EVENT, type TimerEventId } from "@/lib/timerEvents";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";

const SUFFIX_LABEL: Record<string, string> = { "": "", "'": "′", "2": "2" };

function MovePalette({ groups, onAppend }: { groups: readonly NotationGroup[]; onAppend: (move: string) => void }) {
  const { t } = useLanguage();
  return (
    <div className="mt-2 flex flex-col gap-3">
      {groups.map(group => (
        <section key={group.id} aria-label={t(group.labelKey)}>
          <p className="m-0 mb-1.5 text-xs font-semibold text-muted">{t(group.labelKey)}</p>
          <div className="flex flex-wrap gap-x-3 gap-y-2">
            {group.moves.map(move => (
              <div key={move} className="inline-flex items-center gap-1">
                {group.suffixes.map(suffix => (
                  <Button
                    key={suffix || "base"}
                    variant="secondary"
                    size="sm"
                    type="button"
                    aria-label={`${move}${suffix}`}
                    onClick={() => onAppend(`${move}${suffix}`)}
                  >
                    {suffix === "" ? move : SUFFIX_LABEL[suffix] ?? suffix}
                  </Button>
                ))}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium text-ink">{label}</span>
      <span className="inline-flex items-center gap-1">
        <IconButton
          label={`${label} −`}
          icon={<Minus className="text-lg" aria-hidden="true" />}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          className={buttonClass("secondary", "sm")}
        />
        <output className="min-w-10 text-center font-mono text-base font-semibold tabular-nums" aria-live="polite">
          {value}
        </output>
        <IconButton
          label={`${label} +`}
          icon={<Plus className="text-lg" aria-hidden="true" />}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          className={buttonClass("secondary", "sm")}
        />
      </span>
    </div>
  );
}

/** Square-1: chọn số nấc xoay của lớp trên và lớp dưới rồi thêm `(a,b)/`. */
function SquareOnePad({ onAppend }: { onAppend: (move: string) => void }) {
  const { t } = useLanguage();
  const [top, setTop] = useState(0);
  const [bottom, setBottom] = useState(0);
  const turn = `(${top},${bottom})`;
  return (
    <div className="mt-2 flex flex-col gap-3" role="group" aria-label={t("notation.sq1.title")}>
      <Stepper label={t("notation.sq1.top")} value={top} min={-5} max={6} onChange={setTop} />
      <Stepper label={t("notation.sq1.bottom")} value={bottom} min={-5} max={6} onChange={setBottom} />
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="sm" type="button" onClick={() => onAppend(`${turn}/`)}>
          {t("notation.sq1.addSlice", { turn })}
        </Button>
        <Button variant="secondary" size="sm" type="button" onClick={() => onAppend(turn)}>
          {t("notation.sq1.addTurn", { turn })}
        </Button>
        <Button variant="secondary" size="sm" type="button" onClick={() => onAppend("/")}>
          /
        </Button>
      </div>
    </div>
  );
}

/** Clock: chọn mặt số và độ lớn rồi thêm nước theo chiều + hoặc −; chốt và lật mặt ở hàng riêng. */
function ClockPad({ onAppend }: { onAppend: (move: string) => void }) {
  const { t } = useLanguage();
  const [target, setTarget] = useState<(typeof CLOCK_TARGETS)[number]>("UR");
  const [amount, setAmount] = useState<(typeof CLOCK_AMOUNTS)[number]>(1);
  const chip = (active: boolean) => cn("min-w-11", active ? "!bg-ink !text-canvas" : "");
  return (
    <div className="mt-2 flex flex-col gap-3" role="group" aria-label={t("notation.clock.title")}>
      <div>
        <p className="m-0 mb-1.5 text-xs font-semibold text-muted">{t("notation.clock.dial")}</p>
        <div className="flex flex-wrap gap-1.5">
          {CLOCK_TARGETS.map(item => (
            <Button key={item} variant="secondary" size="sm" type="button" aria-pressed={target === item} className={chip(target === item)} onClick={() => setTarget(item)}>
              {item}
            </Button>
          ))}
        </div>
      </div>
      <div>
        <p className="m-0 mb-1.5 text-xs font-semibold text-muted">{t("notation.clock.amount")}</p>
        <div className="flex flex-wrap gap-1.5">
          {CLOCK_AMOUNTS.map(item => (
            <Button key={item} variant="secondary" size="sm" type="button" aria-pressed={amount === item} className={chip(amount === item)} onClick={() => setAmount(item)}>
              {item}
            </Button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="sm" type="button" onClick={() => onAppend(`${target}${amount}+`)}>
          {`${target}${amount}+`}
        </Button>
        <Button variant="primary" size="sm" type="button" onClick={() => onAppend(`${target}${amount}-`)}>
          {`${target}${amount}−`}
        </Button>
      </div>
      <div>
        <p className="m-0 mb-1.5 text-xs font-semibold text-muted">{t("notation.clock.pins")}</p>
        <div className="flex flex-wrap gap-1.5">
          {CLOCK_PINS.map(pin => (
            <Button key={pin} variant="secondary" size="sm" type="button" onClick={() => onAppend(pin)}>
              {pin}
            </Button>
          ))}
          <Button variant="secondary" size="sm" type="button" onClick={() => onAppend("y2")}>
            y2
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Ô nhập solution: bảng nút đúng ký hiệu của từng event, danh sách nước đã nhập và ô dán nhanh. */
export function MoveComposer({
  value,
  onChange,
  label,
  pasteLabel,
  eventId = DEFAULT_TIMER_EVENT,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  pasteLabel: string;
  eventId?: TimerEventId;
}) {
  const { t } = useLanguage();
  const [pasteValue, setPasteValue] = useState("");
  const notation = solutionNotationFor(eventId);
  const moves = tokenizeSolution(eventId, value);
  const commit = (next: string[]) => onChange(next.join(" "));
  const append = (move: string) => commit([...moves, move]);
  const appendPaste = () => {
    const next = tokenizeSolution(eventId, pasteValue);
    if (next.length) commit([...moves, ...next]);
    setPasteValue("");
  };
  return (
    <section className="rounded-card bg-surface mt-4">
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <label className="mb-1.5 block text-sm font-medium text-ink mb-0">{label}</label>
          <Badge tone="strong" className="gap-1">
            {moves.length} {t("home.turnsUnit")}
          </Badge>
        </div>
        {notation.kind === "none" ? (
          <p className="m-0 mt-3 text-sm text-muted">{t("notation.unsupported")}</p>
        ) : (
          <>
            <div className="rounded-xl p-2 mt-4">
              {moves.length ? (
                <div className="flex flex-wrap gap-1">
                  {moves.map((move, index) => (
                    <Button
                      variant="secondary"
                      size="sm"
                      key={`${move}-${index}`}
                      type="button"
                      onClick={() => commit(moves.filter((_, itemIndex) => itemIndex !== index))}
                    >
                      {move}
                      <X className="text-base ml-1" />
                    </Button>
                  ))}
                </div>
              ) : (
                <span className="text-muted">—</span>
              )}
            </div>
            {notation.kind === "moves" ? <MovePalette groups={notation.groups} onAppend={append} /> : null}
            {notation.kind === "square1" ? <SquareOnePad onAppend={append} /> : null}
            {notation.kind === "clock" ? <ClockPad onAppend={append} /> : null}
            <div className="flex flex-wrap gap-2 mt-4">
              <IconButton
                label="Undo move"
                icon={<Undo2 className="text-lg" />}
                onClick={() => commit(moves.slice(0, -1))}
                disabled={!moves.length}
                className={`${buttonClass("secondary", "sm")}`}
              />
              <IconButton
                label="Clear moves"
                icon={<RotateCcw className="text-lg" />}
                onClick={() => commit([])}
                disabled={!moves.length}
                className={`${buttonClass("secondary", "sm")}`}
              />
            </div>
            <div className="flex w-full items-stretch mt-4">
              <Input
                value={pasteValue}
                onChange={event => setPasteValue(event.target.value)}
                onKeyDown={event => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  appendPaste();
                }}
                placeholder={pasteLabel}
              />
              <Button variant="primary" size="md" type="button" onClick={appendPaste} disabled={!tokenizeSolution(eventId, pasteValue).length}>
                {t("notation.add")}
              </Button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
