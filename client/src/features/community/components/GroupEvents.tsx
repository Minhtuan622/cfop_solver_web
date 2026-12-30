import { publicOrigin } from "@/lib/nativeApp";
import { downloadFile } from "@/lib/browserDownload";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/FormControls";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { Calendar3, CalendarPlus, GeoAlt, MoreHorizontal, Pencil, Plus, Trash2, Users } from "@/components/ui/Icon";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { Field, PendingButton, StatusFeedback } from "@/components/ui/StudioUI";
import { OfflineNotice } from "@/components/ui/StudioFeedback";
import { SectionCard } from "@/components/ui/StudioLayout";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { useSendOnce } from "@/lib/useSendOnce";
import { cn } from "@/lib/utils";
import { Link, useSearch } from "wouter";
import { groupEventHref } from "@shared/notifications";
import { PersonAvatar } from "./PersonAvatar";

/** "2026-12-21T19:30" của input datetime-local, theo giờ máy người dùng, thành mốc thời gian. */
export function localInputToMs(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

/** Tháng ngắn gọn trên ô ngày: "T12" tiếng Việt (tránh "tháng 12" xuống hai dòng), "Dec" tiếng Anh. */
export function monthLabel(at: Date, language: string) {
  return language === "en" ? at.toLocaleDateString("en-GB", { month: "short" }) : `T${at.getMonth() + 1}`;
}

function defaultStart(now = new Date()) {
  // Gợi ý 19:30 ngày mai, giờ mà người đi làm hay đi học thường rảnh.
  const next = new Date(now);
  next.setDate(next.getDate() + 1);
  next.setHours(19, 30, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T${pad(next.getHours())}:${pad(next.getMinutes())}`;
}

/** Mốc thời gian thành giá trị của ô datetime-local, theo giờ máy. */
export function msToLocalInput(ms: number) {
  const at = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

function icsTime(ms: number) {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Tệp lịch (.ics) cho một buổi tập, mặc định dài hai giờ, để thêm vào lịch điện thoại hay Google Calendar. */
export function eventIcs(event: { id: number; title: string; place: string; startsAt: number }, groupName: string, url: string, now = Date.now()) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cubivance//Group sessions//VI",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:group-event-${event.id}@cfopsolver`,
    `DTSTAMP:${icsTime(now)}`,
    `DTSTART:${icsTime(event.startsAt)}`,
    `DTEND:${icsTime(event.startsAt + 2 * 60 * 60 * 1000)}`,
    `SUMMARY:${icsText(event.title)}`,
    ...(event.place ? [`LOCATION:${icsText(event.place)}`] : []),
    `DESCRIPTION:${icsText(groupName)}`,
    `URL:${url}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT1H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(event.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

function downloadIcs(event: { id: number; title: string; place: string; startsAt: number }, groupName: string, groupId: number) {
  const url = `${publicOrigin()}${groupEventHref(groupId, event.id)}`;
  downloadFile(`buoi-tap-${event.id}.ics`, "text/calendar;charset=utf-8", eventIcs(event, groupName, url));
}

type EditingEvent = { id: number; title: string; place: string; startsAt: number };

/** Hẹn buổi mới, hoặc sửa một buổi đã hẹn khi có editing. */
function EventDialog({ groupId, editing, onClose }: { groupId: number; editing?: EditingEvent; onClose: () => void }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [place, setPlace] = useState(editing?.place ?? "");
  const [start, setStart] = useState(() => (editing ? msToLocalInput(editing.startsAt) : defaultStart()));
  const [error, setError] = useState("");
  const done = (message: string) => {
    toast.success(message);
    void queryClient.invalidateQueries(trpc.groups.events.queryFilter({ groupId }));
    onClose();
  };
  const create = useMutation(trpc.groups.createEvent.mutationOptions({
    onSuccess: () => done(t("groups.events.created")),
    onError: next => setError(errorMessage(next, t)),
  }));
  const createOnce = useSendOnce(create);
  const edit = useMutation(trpc.groups.editEvent.mutationOptions({
    onSuccess: () => done(t("groups.events.edited")),
    onError: next => setError(errorMessage(next, t)),
  }));
  const pending = create.isPending || edit.isPending;
  const startsAt = localInputToMs(start);
  const ready = title.trim().length >= 2 && startsAt !== null;
  return (
    <Dialog open onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(editing ? "groups.events.editTitle" : "groups.events.createTitle")}</DialogTitle>
          <DialogDescription>{t(editing ? "groups.events.editDetail" : "groups.events.createDetail")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={event => {
            event.preventDefault();
            if (!ready) return;
            if (editing) edit.mutate({ eventId: editing.id, title: title.trim(), place: place.trim(), startsAt: startsAt! });
            else createOnce({ groupId, title: title.trim(), place: place.trim(), startsAt: startsAt! });
          }}
        >
          <div className="flex flex-col gap-4 px-4 sm:px-6">
            <Field id="group-event-title" label={t("groups.events.title")}>
              <Input id="group-event-title" autoComplete="off" maxLength={80} placeholder={t("groups.events.titlePlaceholder")} value={title} onChange={event => setTitle(event.target.value)} />
            </Field>
            <Field id="group-event-start" label={t("groups.events.start")}>
              <Input id="group-event-start" type="datetime-local" value={start} onChange={event => setStart(event.target.value)} />
            </Field>
            <Field id="group-event-place" label={t("groups.events.place")}>
              <Input id="group-event-place" autoComplete="off" maxLength={120} placeholder={t("groups.events.placePlaceholder")} value={place} onChange={event => setPlace(event.target.value)} />
            </Field>
            {error ? <p role="alert" className="m-0 text-sm text-danger">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>{t("common.cancel")}</Button>
            <PendingButton type="submit" variant="primary" size="md" pending={pending} disabled={!ready}>
              {t(editing ? "feed.action.save" : "groups.events.create")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Những người đã bấm Tham gia một buổi tập. */
function GoingDialog({ eventId, title, onClose }: { eventId: number; title: string; onClose: () => void }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const going = useQuery(trpc.groups.eventGoing.queryOptions({ eventId }, { staleTime: 15_000 }));
  const people = going.data?.people ?? [];
  const more = Math.max(0, (going.data?.total ?? 0) - people.length);
  return (
    <Dialog open onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("groups.events.goingTitle")}</DialogTitle>
          <DialogDescription>{title}</DialogDescription>
        </DialogHeader>
        <div className="min-h-32 overflow-y-auto px-4 pb-4 sm:px-6">
          {going.isLoading ? (
            <p className="m-0 py-6 text-center text-sm text-muted">{t("community.loading")}</p>
          ) : going.isError ? (
            <p role="alert" className="m-0 py-6 text-center text-sm text-danger">{errorMessage(going.error, t)}</p>
          ) : (
            <>
              <ul className="m-0 flex list-none flex-col p-0">
                {people.map(person => (
                  <li key={person.id}>
                    <Link href={`/community/u/${person.id}`} onClick={onClose} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2">
                      <PersonAvatar name={person.displayName} url={person.avatarUrl} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{person.displayName}</span>
                        {person.wcaId ? <span className="block truncate text-xs text-muted">{person.wcaId}</span> : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {more ? <p className="m-0 mt-2 px-2 text-sm text-muted">{t("groups.events.goingMore", { count: more })}</p> : null}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Buổi tập sắp tới của nhóm, đặt trên đầu tab Bài viết. Thành viên hẹn buổi mới và bấm Tham gia. */
export function GroupEvents({ groupId, groupName, member }: { groupId: number; groupName: string; member: boolean }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const events = useQuery(trpc.groups.events.queryOptions({ groupId }, { staleTime: 30_000 }));
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<EditingEvent | null>(null);
  const [showGoing, setShowGoing] = useState<{ id: number; title: string } | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const refresh = () => queryClient.invalidateQueries(trpc.groups.events.queryFilter({ groupId }));
  const rsvp = useMutation(trpc.groups.rsvp.mutationOptions({
    onSuccess: async (_result, { eventId }) => {
      await Promise.all([
        refresh(),
        queryClient.invalidateQueries(trpc.groups.eventGoing.queryFilter({ eventId })),
      ]);
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const remove = useMutation(trpc.groups.deleteEvent.mutationOptions({
    onSuccess: () => {
      setDeleting(null);
      toast.success(t("groups.events.deleted"));
      void refresh();
    },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const rows = events.data ?? [];
  // Resolve only an event included in the group's existing authorized list.
  // All other links remain normal group navigation, with no extra fetch.
  const values = new URLSearchParams(useSearch()).getAll("event");
  const raw = values.length === 1 ? values[0] : "";
  const parsed = /^[1-9]\d*$/.test(raw) ? Number(raw) : null;
  const linkedEventId = parsed !== null && Number.isSafeInteger(parsed) ? parsed : null;
  const linkKey = `${groupId}:${linkedEventId ?? ""}`;
  const handled = useRef<{ key: string; done: boolean; interacted: boolean } | null>(null);
  useLayoutEffect(() => {
    const visit = { key: linkKey, done: false, interacted: false };
    handled.current = visit;
    if (linkedEventId === null) return;
    const mark = (event: Event) => {
      // A passive heading can be focused by route mounting; it isn't a
      // deliberate follow-up action. Preserve actual user control focus.
      if (event.type === "focusin" && (!(event.target instanceof HTMLElement) ||
        !event.target.closest("button,input,textarea,select,a[href],[contenteditable=true],[role=button],[role=textbox],[role=tab],[role=menuitem]"))) return;
      if (!visit.done) visit.interacted = true;
    };
    const interactions = ["focusin", "pointerdown", "keydown"] as const;
    interactions.forEach(type => document.addEventListener(type, mark, true));
    return () => interactions.forEach(type => document.removeEventListener(type, mark, true));
  }, [linkKey, linkedEventId]);
  useEffect(() => {
    const visit = handled.current;
    if (!visit || visit.key !== linkKey || visit.done || linkedEventId === null || events.isPending || events.isFetching) return;
    visit.done = true;
    if (visit.interacted || !events.isSuccess || !rows.some(row => row.id === linkedEventId)) return;
    const target = document.getElementById(`group-event-row-${groupId}-${linkedEventId}`);
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView?.({ block: "center", behavior: "instant" });
    }
  }, [linkKey, linkedEventId, groupId, rows, events.isPending, events.isFetching, events.isSuccess]);
  if (!member && !rows.length && events.isSuccess) return null;
  const locale = language === "en" ? "en-GB" : "vi-VN";
  return (
    <SectionCard
      title={t("groups.events.heading")}
      actions={member ? (
        <Button type="button" variant="secondary" size="sm" onClick={() => setCreating(true)}>
          <Plus className="text-base" aria-hidden="true" />
          {t("groups.events.new")}
        </Button>
      ) : undefined}
    >
      {events.isError ? (
        <StatusFeedback tone="danger" onRetry={() => void events.refetch()}>{errorMessage(events.error, t)}</StatusFeedback>
      ) : events.isPending && events.isPaused ? (
        <OfflineNotice />
      ) : events.isPending ? (
        <StatusFeedback tone="plain">{t("community.loading")}</StatusFeedback>
      ) : null}
      {rows.length ? (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {rows.map(event => {
            const at = new Date(event.startsAt);
            return (
              <li key={event.id} id={`group-event-row-${groupId}-${event.id}`} tabIndex={-1} className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-2 p-3">
                <span className="grid w-12 shrink-0 place-items-center rounded-lg bg-primary-soft py-1.5 text-primary">
                  <span className="text-xs font-semibold">{monthLabel(at, language)}</span>
                  <span className="text-lg font-bold leading-none">{at.getDate()}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{event.title}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Calendar3 className="text-sm" aria-hidden="true" />
                      {at.toLocaleString(locale, { weekday: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                    {event.place ? (
                      <span className="inline-flex min-w-0 items-center gap-1">
                        <GeoAlt className="shrink-0 text-sm" aria-hidden="true" />
                        <span className="truncate">{event.place}</span>
                      </span>
                    ) : null}
                    <button
                      type="button"
                      className="rounded font-semibold text-primary hover:underline coarse:py-1"
                      onClick={() => setShowGoing({ id: event.id, title: event.title })}
                    >
                      {t("groups.events.going", { count: event.goingCount })}
                    </button>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1 max-sm:w-full max-sm:justify-end">
                  {member || event.going ? (
                    <Button
                      type="button"
                      variant={event.going ? "selected" : "primary"}
                      size="sm"
                      aria-pressed={event.going}
                      disabled={rsvp.isPending}
                      onClick={() => rsvp.mutate({ eventId: event.id, going: !event.going })}
                    >
                      {t(event.going ? "groups.events.joined" : "groups.events.join")}
                    </Button>
                  ) : null}
                  <Dropdown
                    id={`group-event-${event.id}-menu`}
                    label={t("groups.events.menu", { title: event.title })}
                    variant="nav"
                    showChevron={false}
                    openOnHover={false}
                    buttonClassName="size-8 shrink-0 px-0 py-0 coarse:size-11"
                    button={<MoreHorizontal className="text-base" aria-hidden="true" />}
                  >
                    <DropdownItem className={MENU_ITEM_CLASS} onSelect={() => setShowGoing({ id: event.id, title: event.title })}>
                      <Users className="text-base" aria-hidden="true" />
                      {t("groups.events.seeGoing")}
                    </DropdownItem>
                    <DropdownItem className={MENU_ITEM_CLASS} onSelect={() => downloadIcs({ ...event, startsAt: at.getTime() }, groupName, groupId)}>
                      <CalendarPlus className="text-base" aria-hidden="true" />
                      {t("groups.events.addToCalendar")}
                    </DropdownItem>
                    {event.canEdit ? (
                      <DropdownItem className={MENU_ITEM_CLASS} onSelect={() => setEditing({ id: event.id, title: event.title, place: event.place, startsAt: at.getTime() })}>
                        <Pencil className="text-base" aria-hidden="true" />
                        {t("groups.events.edit")}
                      </DropdownItem>
                    ) : null}
                    {event.canDelete ? (
                      <DropdownItem className={cn(MENU_ITEM_CLASS, "text-danger")} onSelect={() => setDeleting(event.id)}>
                        <Trash2 className="text-base" aria-hidden="true" />
                        {t("groups.events.deleteAction")}
                      </DropdownItem>
                    ) : null}
                  </Dropdown>
                </span>
              </li>
            );
          })}
        </ul>
      ) : events.isSuccess ? (
        <p className="m-0 text-sm text-muted">{t("groups.events.empty")}</p>
      ) : null}
      {creating ? <EventDialog groupId={groupId} onClose={() => setCreating(false)} /> : null}
      {editing ? <EventDialog groupId={groupId} editing={editing} onClose={() => setEditing(null)} /> : null}
      {showGoing ? <GoingDialog eventId={showGoing.id} title={showGoing.title} onClose={() => setShowGoing(null)} /> : null}
      <ConfirmDialog
        open={deleting !== null}
        title={t("groups.events.deleteTitle")}
        description={t("groups.events.deleteDetail")}
        confirmLabel={t("feed.action.delete")}
        tone="danger"
        pending={remove.isPending}
        onConfirm={() => { if (deleting !== null) remove.mutate({ eventId: deleting }); }}
        onClose={() => setDeleting(null)}
      />
    </SectionCard>
  );
}
