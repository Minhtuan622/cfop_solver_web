import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, buttonClass } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { Input } from "@/components/ui/FormControls";
import { Field } from "@/components/ui/StudioForm";
import { ExternalLink } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTRPC } from "@/lib/trpc";
import { copyText } from "@/lib/copyText";
import { wcaEventShortName } from "@/lib/wcaEvents";
import { formatDateTime, formatEntryFee, type CompetitionInfo, type RegistrationState } from "../lib/myCompetitions";
import { registrationUrl, transferNote } from "../lib/registrationGuide";
import { organizerText } from "../lib/organizerText";

/** Nút "Cách đăng ký" và hộp hướng dẫn từng bước. Đăng ký vẫn gửi trên WCA (hoặc trang của ban tổ chức). */
export function RegistrationGuide({ info, state }: { info: CompetitionInfo; state: RegistrationState }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="soft" onClick={() => setOpen(true)}>
        {t("wca.guide.open")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <GuideBody info={info} state={state} onClose={() => setOpen(false)} />
      </Dialog>
    </>
  );
}

function Step({ number, title, children }: { number: number; title: string; children?: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold tabular-nums text-primary">
        {number}
      </span>
      <div className="min-w-0 flex-1">
        <p className="m-0 text-sm font-semibold leading-7 text-ink">{title}</p>
        {children}
      </div>
    </li>
  );
}

const note = "m-0 text-sm leading-relaxed text-muted";

function GuideBody({ info, state, onClose }: { info: CompetitionInfo; state: RegistrationState; onClose: () => void }) {
  const { language, t } = useLanguage();
  const external = Boolean(info.externalRegistrationPage);
  const paid = Boolean(info.entryFee && info.entryFee.lowestDenomination > 0);
  const fee = paid ? formatEntryFee(info.entryFee, language) : null;
  const opens = state === "notYet" ? formatDateTime(info.registrationOpen, language) : null;
  const full = info.registrationFull || info.spotsLeft === 0;
  const requirements = organizerText(info.extraRegistrationRequirements);
  const steps: Array<{ title: string; body: ReactNode }> = [
    { title: t("wca.guide.account"), body: <p className={note}>{t("wca.guide.accountHint")}</p> },
    {
      title: t("wca.guide.read"),
      body: requirements ? (
        <p className="m-0 max-h-48 overflow-y-auto whitespace-pre-line break-words rounded-2xl bg-canvas px-4 py-3 text-sm text-ink">{requirements}</p>
      ) : (
        <p className={note}>{t("wca.guide.readHint")}</p>
      ),
    },
    { title: t(external ? "wca.guide.submitExternal" : "wca.guide.submit"), body: null },
    ...(fee
      ? [
          {
            title: t("wca.guide.pay", { fee }),
            body: (
              <>
                <p className={note}>{t("wca.guide.payHint")}</p>
                {info.countryIso2 === "VN" ? <TransferNote info={info} /> : null}
              </>
            ),
          },
        ]
      : []),
    { title: t("wca.guide.wait"), body: <p className={note}>{t("wca.guide.waitHint")}</p> },
  ];
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("wca.guide.title")}</DialogTitle>
        <DialogDescription>{t("wca.guide.description")}</DialogDescription>
      </DialogHeader>
      <DialogContent className="gap-4 px-4 pb-4 sm:px-6">
        {opens ? <p className="m-0 rounded-2xl bg-surface-2 px-4 py-3 text-sm font-semibold text-ink">{t("wca.guide.opensAt", { time: opens })}</p> : null}
        {full ? <p className="m-0 rounded-2xl bg-warning-soft px-4 py-3 text-sm font-semibold text-ink">{t("wca.guide.full")}</p> : null}
        <ol className="m-0 flex list-none flex-col gap-4 p-0">
          {steps.map((step, index) => (
            <Step key={step.title} number={index + 1} title={step.title}>
              {step.body}
            </Step>
          ))}
        </ol>
      </DialogContent>
      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          {t("wca.mine.close")}
        </Button>
        <a href={registrationUrl(info)} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "md")}>
          {t(external ? "wca.guide.goExternal" : "wca.guide.go")}
          <ExternalLink className="text-xs" aria-hidden="true" />
        </a>
      </DialogFooter>
    </>
  );
}

function TransferNote({ info }: { info: CompetitionInfo }) {
  const [open, setOpen] = useState(false);
  const { t } = useLanguage();
  if (!open)
    return (
      <Button variant="soft" size="sm" className="mt-2" onClick={() => setOpen(true)}>
        {t("wca.guide.note.open")}
      </Button>
    );
  return <TransferNoteForm info={info} />;
}

function TransferNoteForm({ info }: { info: CompetitionInfo }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 60_000, retry: false }));
  const profile = useQuery(trpc.cfopAccount.wca.profile.queryOptions(undefined, { staleTime: 10 * 60 * 1000, retry: false }));
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  // Chưa gõ gì thì lấy từ tài khoản; đã sửa (kể cả xoá trắng) thì giữ đúng cái đã gõ.
  const [typedEmail, setEmail] = useState<string | null>(null);
  const [typedWcaId, setWcaId] = useState<string | null>(null);
  const email = typedEmail ?? account.data?.email ?? "";
  const wcaId = typedWcaId ?? profile.data?.wcaId ?? "";
  const [events, setEvents] = useState<readonly string[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const text = transferNote({
    name,
    email,
    birthDate,
    wcaId,
    events: info.eventIds.filter(id => events.includes(id)).map(id => wcaEventShortName(id, language)),
  });
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-2xl bg-canvas p-3 sm:p-4">
      <p className={note}>{t("wca.guide.note.hint")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="reg-note-name" label={t("wca.guide.note.name")}>
          <Input id="reg-note-name" value={name} autoComplete="name" onChange={event => setName(event.target.value)} />
        </Field>
        <Field id="reg-note-email" label="Email">
          <Input id="reg-note-email" type="email" value={email} autoComplete="email" onChange={event => setEmail(event.target.value)} />
        </Field>
        <Field id="reg-note-birth" label={t("wca.guide.note.birth")}>
          <Input id="reg-note-birth" type="date" value={birthDate} onChange={event => setBirthDate(event.target.value)} />
        </Field>
        <Field id="reg-note-wca" label={t("wca.guide.note.wcaId")}>
          <Input id="reg-note-wca" value={wcaId} maxLength={10} onChange={event => setWcaId(event.target.value)} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("wca.mine.events")}>
        {info.eventIds.map(id => {
          const picked = events.includes(id);
          return (
            <Button key={id} size="xs" variant={picked ? "selected" : "soft"} aria-pressed={picked} onClick={() => setEvents(picked ? events.filter(item => item !== id) : [...events, id])}>
              {wcaEventShortName(id, language)}
            </Button>
          );
        })}
      </div>
      <output className="block min-h-11 break-words rounded-2xl bg-surface px-4 py-3 text-sm font-semibold text-ink">{text}</output>
      <Button variant="primary" size="sm" className="self-start" disabled={!text} onClick={() => void copyText(text).then(ok => setCopied(ok ? text : null))}>
        {copied === text && text ? t("wca.guide.note.copied") : t("wca.guide.note.copy")}
      </Button>
    </div>
  );
}
