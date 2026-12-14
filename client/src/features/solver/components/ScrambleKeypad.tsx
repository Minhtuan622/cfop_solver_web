import { Button } from "@/components/ui/Button";
import { Trash2, Undo2 } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { appendMove, removeLastMove } from "../lib/scrambleKeys";

const FACES = ["R", "U", "F", "L", "D", "B"] as const;
const SUFFIXES = ["", "'", "2"] as const;

/** Bàn phím nước xoay cho điện thoại: bấm là thêm nước, khỏi gõ dấu ' trên bàn phím máy. */
export function ScrambleKeypad({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <div role="group" aria-label={t("home.keypad.label")} className="mt-3 flex flex-col gap-2">
      <div className="grid grid-cols-6 gap-1.5">
        {SUFFIXES.map(suffix =>
          FACES.map(face => {
            const move = `${face}${suffix}`;
            return (
              <Button
                key={move}
                variant="soft"
                size="sm"
                type="button"
                className="h-11 min-w-0 px-0 font-mono text-base font-semibold"
                disabled={disabled}
                onClick={() => onChange(appendMove(value, move))}
              >
                {move}
              </Button>
            );
          })
        )}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <Button
          variant="ghost"
          size="sm"
          type="button"
          className="h-11"
          disabled={disabled || !value.trim()}
          onClick={() => onChange(removeLastMove(value))}
        >
          <Undo2 className="mr-1 text-base" aria-hidden="true" />
          {t("home.keypad.undo")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          type="button"
          className="h-11"
          disabled={disabled || !value.trim()}
          onClick={() => onChange("")}
        >
          <Trash2 className="mr-1 text-base" aria-hidden="true" />
          {t("home.keypad.clear")}
        </Button>
      </div>
    </div>
  );
}
