import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Select } from "@/components/ui/Select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { wcaEventName } from "@/lib/wcaEvents";
import { ALERT_EVENT_IDS, DEFAULT_ALERT_PREFS, MAX_ALERT_COUNTRIES, sanitizeAlertPrefs, type AlertPrefs } from "../../../../../shared/wcaAlerts";
import { NOTIFICATION_TOGGLES, type NotificationToggle } from "../../../../../shared/notifications";
import { toggleInList } from "../lib/alertStorage";
import { useAlertPush } from "../lib/useAlertPush";

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const hourLabel = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-xs font-semibold text-muted">{title}</h3>
      {children}
    </section>
  );
}

/** Bật/tắt từng loại thông báo cộng đồng; lưu ngay trên tài khoản. */
function CommunitySection() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const settingsQuery = trpc.notifications.settings.queryOptions(undefined, { staleTime: 60_000, retry: false });
  const settings = useQuery(settingsQuery);
  const save = useMutation(
    trpc.notifications.updateSettings.mutationOptions({
      onSuccess: data => queryClient.setQueryData(settingsQuery.queryKey, data),
    })
  );
  const disabled = save.isPending && save.variables ? save.variables.disabled : (settings.data?.disabled ?? []);
  const change = (toggle: NotificationToggle, on: boolean) =>
    save.mutate({ disabled: on ? disabled.filter(item => item !== toggle) : [...disabled.filter(item => item !== toggle), toggle] });
  return (
    <Section title={t("alerts.section.community")}>
      <p className="text-sm text-muted">{t("alerts.community.hint")}</p>
      {NOTIFICATION_TOGGLES.map(toggle => (
        <Checkbox
          key={toggle}
          checked={!disabled.includes(toggle)}
          disabled={settings.isLoading}
          onChange={on => change(toggle, on)}
          label={t(`alerts.community.toggle.${toggle}`)}
        />
      ))}
      {save.isError ? <p role="alert" className="text-sm text-danger">{t("alerts.community.saveFailed")}</p> : null}
    </Section>
  );
}

export function AlertSettingsDialog({
  open,
  onOpenChange,
  prefs,
  setPrefs,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prefs: AlertPrefs;
  setPrefs: (next: AlertPrefs) => void;
}) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const countries = useQuery(trpc.wca.countries.queryOptions(undefined, { staleTime: 24 * 60 * 60 * 1000, retry: 1, enabled: open }));
  const push = useAlertPush(prefs);
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 60_000, retry: false }));
  const signedIn = Boolean(account.data);
  const byIso = useMemo(() => new Map((countries.data ?? []).map(country => [country.iso2, country])), [countries.data]);
  const nameOf = (iso2: string) => byIso.get(iso2)?.name ?? iso2;

  const change = (patch: Partial<AlertPrefs>) => setPrefs({ ...prefs, ...patch });
  const setCountries = (list: string[]) => {
    const continents = Array.from(new Set(list.map(iso2 => byIso.get(iso2)?.continentId).filter((id): id is string => Boolean(id))));
    change({ countries: list, continents: continents.length > 0 || list.length === 0 ? continents : prefs.continents });
  };
  const available = (countries.data ?? []).filter(country => !prefs.countries.includes(country.iso2));
  const eventOn = (eventId: string) => !prefs.disabledEvents.includes(eventId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{signedIn ? t("alerts.titleAll") : t("alerts.title")}</DialogTitle>
          <DialogDescription className="short:sr-only">{signedIn ? t("alerts.descriptionAll") : t("alerts.description")}</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4 sm:px-6">
          {signedIn ? <CommunitySection /> : null}

          <Section title={t("alerts.section.records")}>
            {(["WR", "CR", "NR"] as const).map(tag => (
              <Checkbox key={tag} checked={prefs.tags[tag]} onChange={on => change({ tags: { ...prefs.tags, [tag]: on } })} label={t(`alerts.tag.${tag}`)} />
            ))}
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {(["single", "average"] as const).map(type => (
                <Checkbox key={type} checked={prefs.types[type]} onChange={on => change({ types: { ...prefs.types, [type]: on } })} label={t(`alerts.type.${type}`)} />
              ))}
            </div>
          </Section>

          <Section title={t("alerts.section.competitions")}>
            {(["announced", "registration", "start", "mine"] as const).map(key => (
              <Checkbox key={key} checked={prefs.competitions[key]} onChange={on => change({ competitions: { ...prefs.competitions, [key]: on } })} label={t(`alerts.comp.${key}`)} />
            ))}
            <p className="text-xs text-muted">{prefs.wcaId ? t("alerts.mine.linked", { id: prefs.wcaId }) : t("alerts.mine.unlinked")}</p>
          </Section>

          <Section title={t("alerts.section.regions")}>
            <p className="text-sm text-muted">{t("alerts.countriesHint", { max: MAX_ALERT_COUNTRIES })}</p>
            <div className="flex flex-wrap gap-2">
              {prefs.countries.map(iso2 => (
                <button
                  key={iso2}
                  type="button"
                  onClick={() => setCountries(prefs.countries.filter(item => item !== iso2))}
                  aria-label={t("alerts.removeCountry", { name: nameOf(iso2) })}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-sm text-ink hover:bg-surface-3 coarse:min-h-11"
                >
                  {nameOf(iso2)} <span aria-hidden="true">×</span>
                </button>
              ))}
            </div>
            {prefs.countries.length < MAX_ALERT_COUNTRIES ? (
              <Select
                value=""
                aria-label={t("alerts.addCountry")}
                onChange={event => event.target.value && setCountries([...prefs.countries, event.target.value])}
              >
                <option value="">{countries.isLoading ? t("alerts.countriesLoading") : t("alerts.addCountry")}</option>
                {available.map(country => (
                  <option key={country.iso2} value={country.iso2}>
                    {country.name}
                  </option>
                ))}
              </Select>
            ) : null}
          </Section>

          <Section title={t("alerts.section.events")}>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => change({ disabledEvents: [] })}>
                {t("alerts.eventsAll")}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => change({ disabledEvents: [...ALERT_EVENT_IDS] })}>
                {t("alerts.eventsNone")}
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
              {ALERT_EVENT_IDS.map(eventId => (
                <Checkbox key={eventId} checked={eventOn(eventId)} onChange={on => change({ disabledEvents: toggleInList(prefs.disabledEvents, eventId, !on) })} label={wcaEventName(eventId, language)} />
              ))}
            </div>
          </Section>

          <Section title={t("alerts.section.quiet")}>
            <Checkbox checked={prefs.quiet.enabled} onChange={on => change({ quiet: { ...prefs.quiet, enabled: on } })} label={t("alerts.quiet.enabled")} />
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm text-ink">
                {t("alerts.quiet.from")}
                <Select value={String(prefs.quiet.startHour)} aria-label={t("alerts.quiet.from")} disabled={!prefs.quiet.enabled} onChange={event => change({ quiet: { ...prefs.quiet, startHour: Number(event.target.value) } })}>
                  {HOURS.map(hour => (
                    <option key={hour} value={hour}>
                      {hourLabel(hour)}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                {t("alerts.quiet.to")}
                <Select value={String(prefs.quiet.endHour)} aria-label={t("alerts.quiet.to")} disabled={!prefs.quiet.enabled} onChange={event => change({ quiet: { ...prefs.quiet, endHour: Number(event.target.value) } })}>
                  {HOURS.map(hour => (
                    <option key={hour} value={hour}>
                      {hourLabel(hour)}
                    </option>
                  ))}
                </Select>
              </label>
            </div>
            <p className="text-xs text-muted">{t("alerts.quiet.hint")}</p>
          </Section>

          <Section title={t("alerts.section.push")}>
            {push.status === "unsupported" || push.status === "unavailable" || push.status === "denied" ? (
              <p className="text-sm text-muted">{t(`alerts.push.${push.status}`)}</p>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm text-ink">{push.status === "on" ? t("alerts.push.on") : t("alerts.push.off")}</span>
                <Button variant={push.status === "on" ? "secondary" : "primary"} disabled={push.busy || push.status === "checking"} onClick={push.status === "on" ? push.disable : push.enable}>
                  {push.status === "on" ? t("alerts.push.disable") : t("alerts.push.enable")}
                </Button>
              </div>
            )}
            {signedIn && push.status === "on" ? <p className="text-xs text-muted">{t("alerts.push.community")}</p> : null}
            {push.error ? <p role="alert" className="text-sm text-danger">{errorMessage(push.error, t)}</p> : null}
          </Section>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setPrefs(sanitizeAlertPrefs(DEFAULT_ALERT_PREFS))}>
            {t("alerts.reset")}
          </Button>
          <Button onClick={() => onOpenChange(false)}>{t("alerts.done")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
