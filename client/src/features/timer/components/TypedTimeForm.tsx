import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { useLanguage } from "@/contexts/LanguageContext";
import { parseTypedTime } from "../lib/typedTime";

/** Ghi lượt giải bấm bằng đồng hồ ngoài (Stackmat, đồng hồ bạn bè). */
export function TypedTimeForm({ onAdd }: { onAdd: (result: { elapsedMs: number; dnf: boolean }) => void }) {
  const { t } = useLanguage();
  const [value, setValue] = useState("");
  const dnf = /^dnf$/i.test(value.trim());
  const ms = dnf ? 0 : parseTypedTime(value);
  return (
    <form
      className="flex w-full flex-col gap-2"
      onSubmit={event => {
        event.preventDefault();
        if (ms === null) return;
        onAdd({ elapsedMs: ms, dnf });
        setValue("");
      }}
    >
      <div className="flex gap-2">
        <Input
          className="min-w-0 flex-1 tabular-nums"
          value={value}
          aria-label={t("timer.typed.title")}
          placeholder={t("timer.typed.placeholder")}
          autoComplete="off"
          onChange={event => setValue(event.target.value)}
        />
        <Button variant="secondary" size="md" type="submit" disabled={ms === null}>
          {t("timer.typed.add")}
        </Button>
      </div>
      {value.trim() && ms === null ? <p className="m-0 text-xs text-danger">{t("timer.typed.invalid")}</p> : null}
    </form>
  );
}
