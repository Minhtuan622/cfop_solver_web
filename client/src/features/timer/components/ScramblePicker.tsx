import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { useLanguage } from "@/contexts/LanguageContext";
import { cleanScramble } from "@/lib/timerLink";

/** Quay lại scramble trước, hoặc dùng scramble tự nhập (đề của bạn bè, đề thi cũ). */
export function ScramblePicker({
  canGoBack,
  onBack,
  onUse,
  extra,
}: {
  /** Nút đứng cùng hàng với "Scramble trước". */
  extra?: ReactNode;
  canGoBack: boolean;
  onBack: () => void;
  onUse: (scramble: string) => void;
}) {
  const { t } = useLanguage();
  const [value, setValue] = useState("");
  const scramble = cleanScramble(value);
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
          if (!scramble) return;
          onUse(scramble);
          setValue("");
        }}
      >
        <Input
          className="min-w-0 flex-1"
          value={value}
          aria-label={t("timer.scrambleOwn")}
          placeholder={t("timer.scrambleOwn")}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          onChange={event => setValue(event.target.value)}
        />
        <Button variant="secondary" size="md" type="submit" disabled={!scramble}>
          {t("timer.scrambleUse")}
        </Button>
      </form>
      {value.trim() && !scramble ? <p className="m-0 text-xs text-danger">{t("timer.scrambleInvalid")}</p> : null}
    </div>
  );
}
