import { ErrorNote } from "@/components/ui/ErrorNote";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { useReviewReminders } from "../lib/useReviewReminders";
import { SettingRow } from "./SettingRow";
import { SettingSheetRow } from "./SettingSheetRow";
import { useMediaQuery } from "@/lib/useMediaQuery";

export function ReviewReminderSetting() {
  const { t } = useLanguage();
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const reminders = useReviewReminders();
  const { status } = reminders;
  const help =
    status === "unsupported"
      ? t("settings.reminders.unsupported")
      : status === "signedOut"
        ? t("settings.reminders.signedOut")
        : status === "unavailable"
          ? t("settings.reminders.unavailable")
          : status === "denied"
            ? t("settings.reminders.denied")
            : t("settings.reminders.help");
  const interactive = status === "on" || status === "off";
  const toggle = (
    <div className="flex flex-col items-start gap-1">
      <Button
        variant={status === "on" ? "outline" : "primary"}
        size="sm"
        disabled={!interactive || reminders.busy}
        onClick={() => void (status === "on" ? reminders.disable() : reminders.enable())}
      >
        {status === "on" ? t("settings.reminders.turnOff") : t("settings.reminders.turnOn")}
      </Button>
      {reminders.error ? (
        <ErrorNote as="span" className="text-xs">
          {t("settings.reminders.error")}
        </ErrorNote>
      ) : null}
    </div>
  );
  if (phone)
    return (
      <SettingSheetRow
        label={t("settings.reminders")}
        help={help}
        value={status === "on" ? t("settings.reminders.turnOn") : undefined}
      >
        {() => (
          <div className="flex flex-col gap-4">
            {toggle}
            {status === "on" ? (
              <Switch
                id="setting-daily-reminder"
                checked={reminders.daily}
                disabled={reminders.dailyBusy}
                onChange={next => void reminders.setDaily(next)}
                label={t("settings.dailyReminder")}
                help={t("settings.dailyReminderHelp")}
              />
            ) : null}
          </div>
        )}
      </SettingSheetRow>
    );
  return (
    <>
    <SettingRow label={t("settings.reminders")} help={help}>
      <div className="flex flex-col items-start gap-1 sm:items-end">
        <Button
          variant={status === "on" ? "outline" : "primary"}
          size="sm"
          disabled={!interactive || reminders.busy}
          onClick={() =>
            void (status === "on" ? reminders.disable() : reminders.enable())
          }
        >
          {status === "on"
            ? t("settings.reminders.turnOff")
            : t("settings.reminders.turnOn")}
        </Button>
        {reminders.error ? (
          <ErrorNote as="span" className="text-xs">
            {t("settings.reminders.error")}
          </ErrorNote>
        ) : null}
      </div>
    </SettingRow>
    {status === "on" ? (
      <Switch
        id="setting-daily-reminder"
        checked={reminders.daily}
        disabled={reminders.dailyBusy}
        onChange={next => void reminders.setDaily(next)}
        label={t("settings.dailyReminder")}
        help={t("settings.dailyReminderHelp")}
      />
    ) : null}
    </>
  );
}
