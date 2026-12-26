import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { wcaEventShortName } from "@/lib/wcaEvents";

export function EventPicker({ eventIds, value, marked, onChange }: {
  eventIds: readonly string[];
  value: string;
  /** Nội dung đã có dự đoán của mình. */
  marked: ReadonlySet<string>;
  onChange: (eventId: string) => void;
}) {
  const { language, t } = useLanguage();
  return (
    <div role="group" aria-label={t("podium.event")} className="flex flex-wrap justify-center gap-2">
      {eventIds.map(id => (
        <Button key={id} size="sm" variant={id === value ? "selected" : "soft"} aria-pressed={id === value} onClick={() => onChange(id)}>
          {wcaEventShortName(id, language)}
          {marked.has(id) ? <span aria-hidden="true">✓</span> : null}
        </Button>
      ))}
    </div>
  );
}
