import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  COMP_EVENT_IDS,
  COMP_FORMATS,
  COMP_NAME_MAX,
  COMP_NAME_MIN,
  defaultCompFormat,
  type CompEvent,
  type CompEventId,
  type CompFormat,
} from "@shared/groupComp";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/FormControls";
import { Select } from "@/components/ui/Select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { Field, PendingButton } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { timerEventLabel } from "@/lib/timerEvents";
import { useTRPC } from "@/lib/trpc";
import { useSendOnce } from "@/lib/useSendOnce";
import { todayInput } from "../lib/compDate";

export type EditingComp = { id: number; name: string; heldOn: string; events: CompEvent[] };

/** Tạo giải mới cho nhóm, hoặc sửa một giải khi có editing. */
export function CompFormDialog({ groupId, editing, onClose, onCreated }: {
  groupId: number;
  editing?: EditingComp;
  onClose: () => void;
  onCreated?: (compId: number) => void;
}) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [name, setName] = useState(editing?.name ?? "");
  const [heldOn, setHeldOn] = useState(() => editing?.heldOn ?? todayInput());
  const [picked, setPicked] = useState<Partial<Record<CompEventId, CompFormat>>>(() =>
    editing ? Object.fromEntries(editing.events.map(event => [event.eventId, event.format])) : { "333": "ao5" });
  const [error, setError] = useState("");
  const refresh = () => queryClient.invalidateQueries(trpc.groupComps.pathFilter());
  const onError = (next: unknown) => setError(errorMessage(next, t));
  const create = useMutation(trpc.groupComps.create.mutationOptions({
    onSuccess: result => {
      void refresh();
      onClose();
      onCreated?.(result.id);
    },
    onError,
  }));
  const createOnce = useSendOnce(create);
  const update = useMutation(trpc.groupComps.update.mutationOptions({
    onSuccess: () => {
      toast.success(t("groupComp.saved"));
      void refresh();
      onClose();
    },
    onError,
  }));
  const events = COMP_EVENT_IDS.flatMap(eventId => {
    const format = picked[eventId];
    return format ? [{ eventId, format }] : [];
  });
  const pending = create.isPending || update.isPending;
  const ready = name.trim().length >= COMP_NAME_MIN && heldOn !== "" && events.length > 0;
  return (
    <Dialog open onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(editing ? "groupComp.edit" : "groupComp.new")}</DialogTitle>
          <DialogDescription>{t("groupComp.unofficial")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex min-h-0 flex-1 flex-col gap-4"
          onSubmit={event => {
            event.preventDefault();
            if (!ready) return;
            const values = { name: name.trim(), heldOn, events };
            if (editing) update.mutate({ compId: editing.id, ...values });
            else createOnce({ groupId, ...values });
          }}
        >
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 sm:px-6">
            <Field id="comp-name" label={t("groupComp.form.name")}>
              <Input id="comp-name" autoComplete="off" maxLength={COMP_NAME_MAX} placeholder={t("groupComp.form.namePlaceholder")} value={name} onChange={event => setName(event.target.value)} />
            </Field>
            <Field id="comp-date" label={t("groupComp.form.date")}>
              <Input id="comp-date" type="date" value={heldOn} onChange={event => setHeldOn(event.target.value)} />
            </Field>
            <fieldset className="m-0 flex min-w-0 flex-col gap-1 p-0">
              <legend className="mb-2 p-0 text-sm font-semibold text-ink">{t("groupComp.form.events")}</legend>
              {COMP_EVENT_IDS.map(eventId => {
                const format = picked[eventId];
                const label = timerEventLabel(eventId, language);
                return (
                  <div key={eventId} className="flex min-h-11 items-center justify-between gap-3">
                    <Checkbox
                      checked={Boolean(format)}
                      label={label}
                      onChange={next => setPicked(current => ({ ...current, [eventId]: next ? defaultCompFormat(eventId) : undefined }))}
                    />
                    {format ? (
                      <Select
                        aria-label={t("groupComp.form.format", { event: label })}
                        className="w-24 shrink-0"
                        value={format}
                        onChange={event => setPicked(current => ({ ...current, [eventId]: event.target.value as CompFormat }))}
                      >
                        {COMP_FORMATS.map(value => <option key={value} value={value}>{t(`groupComp.format.${value}`)}</option>)}
                      </Select>
                    ) : null}
                  </div>
                );
              })}
            </fieldset>
            {editing ? <p className="m-0 text-xs text-muted">{t("groupComp.form.removeWarning")}</p> : null}
            {error ? <p role="alert" className="m-0 text-sm text-danger">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>{t("common.cancel")}</Button>
            <PendingButton type="submit" variant="primary" size="md" pending={pending} disabled={!ready}>
              {t(editing ? "feed.action.save" : "groupComp.create")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
