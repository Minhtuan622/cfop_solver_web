import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/FormControls";
import { Calendar3, GeoAlt, Plus, Trash2 } from "@/components/ui/Icon";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { Field, PendingButton } from "@/components/ui/StudioUI";
import { SectionCard } from "@/components/ui/StudioLayout";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";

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

function EventDialog({ groupId, onClose }: { groupId: number; onClose: () => void }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [place, setPlace] = useState("");
  const [start, setStart] = useState(() => defaultStart());
  const [error, setError] = useState("");
  const create = useMutation(trpc.groups.createEvent.mutationOptions({
    onSuccess: () => {
      toast.success(t("groups.events.created"));
      void queryClient.invalidateQueries(trpc.groups.events.queryFilter({ groupId }));
      onClose();
    },
    onError: next => setError(errorMessage(next, t)),
  }));
  const startsAt = localInputToMs(start);
  const ready = title.trim().length >= 2 && startsAt !== null;
  return (
    <Dialog open onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("groups.events.createTitle")}</DialogTitle>
          <DialogDescription>{t("groups.events.createDetail")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={event => {
            event.preventDefault();
            if (ready) create.mutate({ groupId, title: title.trim(), place: place.trim(), startsAt: startsAt! });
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
            <Button type="button" variant="secondary" onClick={onClose} disabled={create.isPending}>{t("common.cancel")}</Button>
            <PendingButton type="submit" variant="primary" size="md" pending={create.isPending} disabled={!ready}>
              {t("groups.events.create")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Buổi tập sắp tới của nhóm, đặt trên đầu tab Bài viết. Thành viên hẹn buổi mới và bấm Tham gia. */
export function GroupEvents({ groupId, member }: { groupId: number; member: boolean }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const events = useQuery(trpc.groups.events.queryOptions({ groupId }, { staleTime: 30_000 }));
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const refresh = () => queryClient.invalidateQueries(trpc.groups.events.queryFilter({ groupId }));
  const rsvp = useMutation(trpc.groups.rsvp.mutationOptions({
    onSuccess: () => void refresh(),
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
  if (!member && !rows.length) return null;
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
      {rows.length ? (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {rows.map(event => {
            const at = new Date(event.startsAt);
            return (
              <li key={event.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-2 p-3">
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
                    <span>{t("groups.events.going", { count: event.goingCount })}</span>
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
                  {event.canDelete ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={cn("px-2 text-muted")}
                      aria-label={t("groups.events.delete", { title: event.title })}
                      onClick={() => setDeleting(event.id)}
                    >
                      <Trash2 className="text-base" aria-hidden="true" />
                    </Button>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">{t("groups.events.empty")}</p>
      )}
      {creating ? <EventDialog groupId={groupId} onClose={() => setCreating(false)} /> : null}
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
