import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  COMP_COMPETITOR_NAME_MAX,
  COMP_PENALTIES,
  attemptCount,
  compSummary,
  formatAttempt,
  formatCentis,
  sameAttempt,
  type CompAttempts,
  type CompEvent,
  type CompPenalty,
} from "@shared/groupComp";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/FormControls";
import { Select } from "@/components/ui/Select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { Field, PendingButton } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { timerEventLabel } from "@/lib/timerEvents";
import { useTRPC } from "@/lib/trpc";
import { attemptField, fieldAttempt, fieldTouched, rebaseFields } from "../lib/attemptFields";

/** Nhập các lượt của một người ở một nội dung. Có onNext thì lưu xong mở luôn người chưa nhập kế tiếp. */
export function ResultDialog({ competitor, event, attempts, onClose, onNext }: {
  competitor: { id: number; name: string };
  event: CompEvent;
  attempts: CompAttempts;
  onClose: () => void;
  onNext?: () => void;
}) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [draftFormat] = useState(event.format);
  const count = attemptCount(draftFormat);
  const [name, setName] = useState(competitor.name);
  const [{ fields, base }, setDraft] = useState(() => ({
    fields: Array.from({ length: count }, (_, index) => attemptField(attempts[index])),
    base: Array.from({ length: count }, (_, index) => attempts[index] ?? null),
  }));
  // Sau khi máy chủ báo xung đột, người ghi đã thấy giờ của người kia; lưu lần nữa là cố ý thay.
  const [conflictSeen, setConflictSeen] = useState(false);
  useEffect(() => {
    setDraft(current => rebaseFields(current.fields, current.base, attempts));
  }, [attempts]);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const refresh = () => queryClient.invalidateQueries(trpc.groupComps.pathFilter());
  const onError = (next: unknown) => setError(errorMessage(next, t));
  const rename = useMutation(trpc.groupComps.renameCompetitor.mutationOptions({ onError }));
  const save = useMutation(trpc.groupComps.saveResult.mutationOptions({ onError }));
  const remove = useMutation(trpc.groupComps.removeCompetitor.mutationOptions({
    onSuccess: async () => {
      await refresh();
      onClose();
    },
    onError,
  }));

  const parsed = fields.map(fieldAttempt);
  const valid = parsed.every(value => value !== undefined) && name.trim().length > 0;
  const summary = compSummary(draftFormat, parsed.map(value => value ?? null));
  const pending = rename.isPending || save.isPending;
  // Đang lưu thì giờ mới về trước khi hộp đóng, nên chỉ cảnh báo lúc rảnh.
  const clashes = pending ? [] : fields.flatMap((field, index) => {
    const live = attempts[index] ?? null;
    const differs = !sameAttempt(live, base[index]) && !sameAttempt(live, parsed[index]);
    return fieldTouched(field, base[index]) && differs ? [{ index, live }] : [];
  });

  const submit = async (next?: () => void) => {
    if (!valid || pending) return;
    if (draftFormat !== event.format) {
      setError(t("groupComp.error.outdated"));
      return;
    }
    setError("");
    try {
      if (name.trim() !== competitor.name) await rename.mutateAsync({ competitorId: competitor.id, name: name.trim() });
      // Ô không sửa gửi đúng giờ đã thấy, để máy chủ giữ bản đang lưu của ô đó.
      try {
        await save.mutateAsync({
          competitorId: competitor.id,
          eventId: event.eventId,
          format: draftFormat,
          attempts: fields.map((field, index) => (fieldTouched(field, base[index]) ? parsed[index] ?? null : base[index])),
          base: base.map((value, index) => (conflictSeen ? attempts[index] ?? null : value)),
        });
      } catch (failure) {
        // Chỉ xung đột giờ mới tính là đã thấy; trùng tên khi đổi tên cũng là CONFLICT nhưng không liên quan.
        if ((failure as { data?: { code?: string } } | null)?.data?.code === "CONFLICT") {
          await refresh();
          setConflictSeen(true);
        }
        throw failure;
      }
      await refresh();
      (next ?? onClose)();
    } catch {
      // onError đã báo lỗi.
    }
  };

  const change = (index: number, patch: Partial<(typeof fields)[number]>) =>
    setDraft(current => ({ ...current, fields: current.fields.map((field, at) => (at === index ? { ...field, ...patch } : field)) }));

  return (
    <>
      <Dialog open onOpenChange={next => { if (!next) onClose(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{competitor.name}</DialogTitle>
            <DialogDescription>{`${timerEventLabel(event.eventId, language)} · ${t(`groupComp.format.${draftFormat}`)}`}</DialogDescription>
          </DialogHeader>
          <form
            className="flex min-h-0 flex-1 flex-col gap-4"
            onSubmit={submitEvent => {
              submitEvent.preventDefault();
              void submit(onNext);
            }}
          >
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 sm:px-6">
              {fields.map((field, index) => (
                <div key={index} className="flex items-center gap-2">
                  <span className="w-5 shrink-0 text-center text-sm font-semibold tabular-nums text-muted">{index + 1}</span>
                  <Input
                    ref={node => { inputs.current[index] = node; }}
                    className="min-w-0 flex-1 tabular-nums"
                    autoFocus={index === 0}
                    inputMode="decimal"
                    autoComplete="off"
                    enterKeyHint={index === count - 1 ? "done" : "next"}
                    aria-label={t("groupComp.result.attempt", { n: index + 1 })}
                    aria-invalid={parsed[index] === undefined}
                    disabled={field.penalty === "DNF" || field.penalty === "DNS"}
                    value={field.text}
                    onChange={inputEvent => change(index, { text: inputEvent.target.value })}
                    onKeyDown={keyEvent => {
                      if (keyEvent.key !== "Enter" || index === count - 1) return;
                      keyEvent.preventDefault();
                      inputs.current[index + 1]?.focus();
                    }}
                  />
                  <Select
                    aria-label={t("groupComp.result.penalty", { n: index + 1 })}
                    className="w-24 shrink-0"
                    value={field.penalty}
                    onChange={selectEvent => change(index, { penalty: selectEvent.target.value as CompPenalty })}
                  >
                    {COMP_PENALTIES.map(value => <option key={value} value={value}>{value === "none" ? "OK" : value}</option>)}
                  </Select>
                </div>
              ))}
              {clashes.map(({ index, live }) => (
                <p key={index} role="status" className="m-0 text-sm text-danger">
                  {t("groupComp.result.clash", { n: index + 1, time: live ? formatAttempt(live) : "–" })}
                </p>
              ))}
              <p className="m-0 text-xs text-muted">{t("groupComp.result.hint")}</p>
              <p className="m-0 flex flex-wrap gap-x-4 text-sm text-ink" aria-live="polite">
                {draftFormat !== "bo3" ? (
                  <span>
                    {t(`groupComp.format.${draftFormat}`)}{" "}
                    <b className="tabular-nums">{summary.average === undefined ? "–" : summary.average === null ? "DNF" : formatCentis(summary.average)}</b>
                  </span>
                ) : null}
                <span>
                  {t("groupComp.best")} <b className="tabular-nums">{summary.best === null ? "–" : formatCentis(summary.best)}</b>
                </span>
              </p>
              <Field id="comp-competitor-name" label={t("groupComp.result.name")}>
                <Input id="comp-competitor-name" autoComplete="off" maxLength={COMP_COMPETITOR_NAME_MAX} value={name} onChange={inputEvent => setName(inputEvent.target.value)} />
              </Field>
              <Button type="button" variant="danger" size="sm" className="self-start" onClick={() => setRemoving(true)}>
                {t("groupComp.result.remove")}
              </Button>
              {error ? <p role="alert" className="m-0 text-sm text-danger">{error}</p> : null}
            </div>
            <DialogFooter>
              {onNext ? (
                <>
                  <Button type="button" variant="secondary" disabled={!valid || pending} onClick={() => void submit()}>{t("feed.action.save")}</Button>
                  <PendingButton type="submit" variant="primary" size="md" pending={pending} disabled={!valid}>{t("groupComp.result.saveNext")}</PendingButton>
                </>
              ) : (
                <>
                  <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>{t("common.cancel")}</Button>
                  <PendingButton type="submit" variant="primary" size="md" pending={pending} disabled={!valid}>{t("feed.action.save")}</PendingButton>
                </>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={removing}
        title={t("groupComp.result.removeTitle", { name: competitor.name })}
        description={t("groupComp.result.removeDetail")}
        confirmLabel={t("groupComp.result.remove")}
        tone="danger"
        pending={remove.isPending}
        onConfirm={() => remove.mutate({ competitorId: competitor.id })}
        onClose={() => setRemoving(false)}
      />
    </>
  );
}
