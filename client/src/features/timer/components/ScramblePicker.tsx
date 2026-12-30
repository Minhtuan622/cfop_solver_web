import { ErrorNote } from "@/components/ui/ErrorNote";
import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { useLanguage } from "@/contexts/LanguageContext";
import { cleanScramble } from "@/lib/timerLink";
import { isSquareOneAlgorithm } from "@/lib/squareOneModel";
import { isPlayableAlgorithm } from "@/features/puzzle-solver/components/SolutionStage";

/** Quay lại scramble trước, hoặc dùng scramble tự nhập (đề của bạn bè, đề thi cũ). */
export function ScramblePicker({
  canGoBack,
  onBack,
  onUse,
  extra,
  squareOne = false,
}: {
  /** Nút đứng cùng hàng với "Scramble trước". */
  extra?: ReactNode;
  /** Square-1 có ký hiệu riêng "(x, y) /", không lẫn với các khối khác. */
  squareOne?: boolean;
  canGoBack: boolean;
  onBack: () => void;
  onUse: (scramble: string) => void;
}) {
  const { t } = useLanguage();
  const [value, setValue] = useState("");
  const scramble = cleanScramble(value);
  // Ký tự hợp lệ chưa đủ: "R Q X" không phải nước xoay nào nên không nhận.
  const playable =
    Boolean(scramble) &&
    (squareOne ? isSquareOneAlgorithm(scramble) : isPlayableAlgorithm(scramble.replace(/[()]/g, " ")));
  const [rejected, setRejected] = useState(false);
  const errorId = useId();
  const invalid = rejected || Boolean(value.trim() && !scramble);
  return (
    <div className="flex w-full flex-col items-start gap-3">
      <div className="flex flex-wrap gap-2">
        {extra}
        <Button variant="soft" size="sm" type="button" disabled={!canGoBack} onClick={onBack}>
          {t("timer.scramblePrevious")}
        </Button>
      </div>
      <form
        className="flex w-full gap-2"
        onSubmit={event => {
          event.preventDefault();
          if (!playable) {
            setRejected(Boolean(value.trim()));
            return;
          }
          onUse(scramble);
          setValue("");
        }}
      >
        <Input
          className="min-w-0 flex-1"
          value={value}
          aria-label={t("timer.scrambleOwn")}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          placeholder={t("timer.scrambleOwn")}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          onChange={event => {
            setValue(event.target.value);
            setRejected(false);
          }}
        />
        <Button variant="secondary" size="md" type="submit" disabled={!value.trim()}>
          {t("timer.scrambleUse")}
        </Button>
      </form>
      {invalid ? <ErrorNote id={errorId}>{t("timer.scrambleOwnInvalid")}</ErrorNote> : null}
    </div>
  );
}
