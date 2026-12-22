import { ErrorNote } from "@/components/ui/ErrorNote";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Select } from "@/components/ui/Select";
import { Field } from "@/components/ui/StudioForm";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  CELL_COUNT,
  cellName,
  cellPiece,
  defaultLetterScheme,
  isSchemeLetter,
  normalizeLetterScheme,
  SPEFFZ_CORNER_CELLS,
  SPEFFZ_EDGE_CELLS,
  type BldPieceKind,
  type LetterScheme,
} from "../lib/bldMemoCheck";

const KINDS: BldPieceKind[] = ["edge", "corner"];

/** Lỗi của một bộ (cạnh hoặc góc); bộ trống, có ký tự không dùng được hoặc trùng thì chưa lưu được. */
export function schemeDraftError(letters: string[]) {
  const filled = letters.map(letter => letter.trim());
  if (filled.some(letter => !letter)) return "empty";
  if (filled.some(letter => !isSchemeLetter(letter.toUpperCase()))) return "invalid";
  return new Set(filled.map(letter => letter.toUpperCase())).size === filled.length ? null : "duplicate";
}

export function BldLetterSchemeEditor({ scheme, onSave }: { scheme: LetterScheme; onSave: (scheme: LetterScheme) => void }) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState(() => ({ edge: [...scheme.edgeLetters], corner: [...scheme.cornerLetters], edgeBuffer: scheme.edgeBuffer, cornerBuffer: scheme.cornerBuffer }));
  const errors = { edge: schemeDraftError(draft.edge), corner: schemeDraftError(draft.corner) };
  const dirty = JSON.stringify(normalizeLetterScheme({ edgeLetters: draft.edge, cornerLetters: draft.corner, edgeBuffer: draft.edgeBuffer, cornerBuffer: draft.cornerBuffer })) !== JSON.stringify(scheme);

  const setLetter = (kind: BldPieceKind, cell: number, value: string) => {
    const letter = Array.from(value.trim().toUpperCase()).at(-1) ?? "";
    setDraft(current => ({ ...current, [kind]: current[kind].map((item, index) => (index === cell ? letter : item)) }));
  };
  const reset = () => {
    const base = defaultLetterScheme();
    setDraft({ edge: [...base.edgeLetters], corner: [...base.cornerLetters], edgeBuffer: base.edgeBuffer, cornerBuffer: base.cornerBuffer });
    onSave(base);
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">{t("bld.scheme.help")}</p>
      {KINDS.map(kind => {
        const names = kind === "edge" ? SPEFFZ_EDGE_CELLS : SPEFFZ_CORNER_CELLS;
        const bufferKey = kind === "edge" ? "edgeBuffer" : "cornerBuffer";
        const bufferPiece = cellPiece(kind, draft[bufferKey]);
        const error = errors[kind];
        return (
          <section key={kind} aria-label={t(`bld.scheme.${kind}`)}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h4 className="text-sm font-semibold text-ink">{t(`bld.scheme.${kind}`)}</h4>
              <Field id={`bld-scheme-buffer-${kind}`} label={t("bld.scheme.buffer")} className="w-40">
                <Select id={`bld-scheme-buffer-${kind}`} value={String(draft[bufferKey])} onChange={event => setDraft(current => ({ ...current, [bufferKey]: Number(event.target.value) }))}>
                  {Array.from({ length: CELL_COUNT }, (_, cell) => (
                    <option key={cell} value={cell}>{`${names[cell]} (${draft[kind][cell] || "?"})`}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
              {Array.from({ length: CELL_COUNT }, (_, cell) => {
                const inBuffer = cellPiece(kind, cell) === bufferPiece;
                return (
                  <label key={cell} className="flex flex-col gap-1 text-xs text-muted">
                    <span className="font-mono">{cellName(kind, cell)}{inBuffer ? " ★" : ""}</span>
                    <Input
                      aria-label={`${t(`bld.scheme.${kind}`)} ${cellName(kind, cell)}`}
                      value={draft[kind][cell]}
                      maxLength={2}
                      autoCapitalize="characters"
                      inputMode="text"
                      className="text-center font-mono uppercase"
                      onChange={event => setLetter(kind, cell, event.target.value)}
                      onFocus={event => event.currentTarget.select()}
                    />
                  </label>
                );
              })}
            </div>
            {error ? <ErrorNote className="mt-2">{t(`bld.scheme.${error}`)}</ErrorNote> : null}
          </section>
        );
      })}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="primary"
          disabled={Boolean(errors.edge || errors.corner) || !dirty}
          onClick={() => onSave(normalizeLetterScheme({ edgeLetters: draft.edge, cornerLetters: draft.corner, edgeBuffer: draft.edgeBuffer, cornerBuffer: draft.cornerBuffer }))}
        >
          {t("bld.scheme.save")}
        </Button>
        <Button type="button" variant="secondary" onClick={reset}>{t("bld.scheme.reset")}</Button>
      </div>
    </div>
  );
}
