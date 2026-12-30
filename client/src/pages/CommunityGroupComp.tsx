import { CompResultsShare } from "@/features/groupComp/components/CompResultsShare";
import { compViewHref, compViewSelection, compEventProgress } from "@/features/groupComp/lib/compView";
import { useEffect, useState } from "react";
import { attemptCount } from "@shared/groupComp";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Link, useLocation, useRoute, useSearch } from "wouter";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { MoreHorizontal, Pencil, Trash2, UserPlus } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { EmptyState, LoadingState, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { StaleNote } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import { AddCompetitorsDialog, CompFormDialog, CompStandings, ResultDialog, compDateLabel } from "@/features/groupComp";
import { errorMessage, isStale, mustHide } from "@/lib/apiError";
import { timerEventLabel } from "@/lib/timerEvents";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";

/** Một giải CLB offline: xếp hạng theo từng nội dung; người ghi chạm vào tên để nhập giờ. */
export default function CommunityGroupComp() {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/community/g/:groupId/comps/:compId");
  const compId = Number(params?.compId);
  const valid = Number.isInteger(compId) && compId > 0;
  const search = useSearch();
  const [picked, setPicked] = useState<number | null>(null);
  const [dialog, setDialog] = useState<"add" | "edit" | "delete" | null>(null);
  // Tự tải lại để người xem ở chỗ thi thấy thứ hạng mới.
  const comp = useQuery(trpc.groupComps.get.queryOptions({ compId }, { enabled: valid, retry: false, staleTime: 0, refetchOnMount: "always", refetchOnWindowFocus: "always", refetchOnReconnect: "always", refetchInterval: 20_000 }));
  const remove = useMutation(trpc.groupComps.remove.mutationOptions({
    onError: error => toast.error(errorMessage(error, t)),
  }));

  const canEdit = Boolean(comp.data?.canManage && !mustHide(comp) && new URLSearchParams(search).get("view") !== "results");
  useEffect(() => { setPicked(null); setDialog(null); }, [compId]);
  useEffect(() => { if (!canEdit) { setPicked(null); setDialog(null); } }, [canEdit]);
  if (!valid || mustHide(comp)) {
    return (
      <div className={pageContainerClass("default")}>
        {valid ? (
          <StatusFeedback tone="danger" onRetry={() => void comp.refetch()}>{errorMessage(comp.error, t)}</StatusFeedback>
        ) : (
          <EmptyState flat title={t("groupComp.error.gone")} />
        )}
      </div>
    );
  }
  if (!comp.data) {
    return (
      <div className={pageContainerClass("default")}>
        <LoadingState title={t("community.loading")} />
      </div>
    );
  }

  const data = comp.data;
  const { event, readOnly } = compViewSelection(data.events, search);
  const shareHref = compViewHref(data.groupId, data.id, event, true);
  const manageHref = compViewHref(data.groupId, data.id, event, false);
  const people = event ? data.competitors.map(person => ({
    ...person,
    attempts: data.results.find(row => row.competitorId === person.id && row.eventId === event.eventId)?.attempts ?? [],
  })) : [];
  const progress = event ? compEventProgress(event, people) : null;
  const current = people.find(person => person.id === picked);
  // Người chưa nhập nội dung này, tính từ người đang mở trở đi rồi vòng lại đầu danh sách.
  const at = people.findIndex(person => person.id === picked);
  const waiting = event ? [...people.slice(at + 1), ...people.slice(0, Math.max(0, at))]
    .find(person => !person.attempts.slice(0, attemptCount(event.format)).some(Boolean)) : undefined;

  const doDelete = async () => {
    try {
      await remove.mutateAsync({ compId });
      toast.success(t("groupComp.deleted"));
      setDialog(null);
      setLocation(`/community/g/${data.groupId}?tab=comps`);
      void queryClient.invalidateQueries(trpc.groupComps.pathFilter());
    } catch {
      // onError đã báo lỗi.
    }
  };

  return (
    <div className={pageContainerClass("default")}>
      <header className="flex flex-col items-center gap-2 pt-2 text-center sm:pt-6">
        <h1 className="m-0 break-words font-display text-2xl font-bold tracking-tight text-ink sm:text-4xl">{data.name}</h1>
        <p className="m-0 text-sm text-muted">
          <Link href={`/community/g/${data.groupId}?tab=comps`} className="font-semibold text-primary hover:underline">{data.groupName}</Link>
          {` · ${compDateLabel(data.heldOn, language)} · ${t("groupComp.competitors", { count: data.competitors.length })}`}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <Badge className="max-w-full shrink text-balance leading-snug">{t("groupComp.unofficial")}</Badge>
          <Badge>{t(data.groupJoinPolicy === "open" ? "groups.policy.open" : "groups.policy.invite")}</Badge>
        </div>
      </header>

      <div className="mx-auto mt-4 flex w-full max-w-3xl flex-col gap-3">
        {isStale(comp) ? <StaleNote onRetry={() => void comp.refetch()} /> : null}
        {readOnly ? (
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <p role="status" className="m-0 text-sm font-semibold">{t("groupComp.share.readOnly")}</p>
            {data.canManage ? (
              <Link href={manageHref} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">{t("groupComp.share.manage")}</Link>
            ) : null}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {event ? (
            <div className="min-w-0 basis-full sm:min-w-44 sm:flex-1 sm:basis-auto">
              <Select aria-label={t("groupComp.form.events")} value={event.eventId} onChange={next => {
                const selected = data.events.find(item => item.eventId === next.target.value);
                if (selected) setLocation(compViewHref(data.groupId, data.id, selected, readOnly), { replace: true });
              }}>
                {data.events.map(item => (
                  <option key={item.eventId} value={item.eventId}>{`${timerEventLabel(item.eventId, language)} · ${t(`groupComp.format.${item.format}`)}`}</option>
                ))}
              </Select>
            </div>
          ) : null}
          {canEdit ? (
            <div className="flex max-w-full flex-wrap items-center gap-2">
              <Button type="button" variant="primary" size="md" className="max-w-full whitespace-normal" onClick={() => setDialog("add")}>
                <UserPlus aria-hidden="true" />
                {t("groupComp.add.title")}
              </Button>
              <Dropdown
                id="comp-menu"
                label={t("groupComp.menu")}
                variant="nav"
                showChevron={false}
                openOnHover={false}
                buttonClassName="size-10 shrink-0 px-0 py-0 coarse:size-11"
                button={<MoreHorizontal className="text-base" aria-hidden="true" />}
              >
                <DropdownItem className={MENU_ITEM_CLASS} onSelect={() => setDialog("edit")}>
                  <Pencil className="text-base" aria-hidden="true" />
                  {t("groupComp.edit")}
                </DropdownItem>
                <DropdownItem className={cn(MENU_ITEM_CLASS, "text-danger")} onSelect={() => setDialog("delete")}>
                  <Trash2 className="text-base" aria-hidden="true" />
                  {t("groupComp.delete")}
                </DropdownItem>
              </Dropdown>
            </div>
          ) : null}
        </div>
        {progress ? <p role="status" className="m-0 text-sm text-muted">{t("groupComp.progress.slots", progress)}</p> : null}
        {event && people.length ? (
          <>
            <CompStandings event={event} people={people} onPick={canEdit ? setPicked : undefined} />
            {canEdit ? <p className="m-0 text-center text-xs text-muted">{t("groupComp.pickHint")}</p> : null}
          </>
        ) : (
          <EmptyState flat title={t(canEdit ? "groupComp.noCompetitorsManager" : "groupComp.noCompetitors")} />
        )}
        {/* Chia sẻ là việc phụ, đặt sau bảng để thứ hạng hiện ngay trên màn hẹp. */}
        <CompResultsShare key={shareHref} shareHref={shareHref} canManage={data.canManage} readOnly={readOnly} joinPolicy={data.groupJoinPolicy} />
      </div>

      {canEdit && current && event ? (
        <ResultDialog
          key={`${current.id}-${event.eventId}`}
          competitor={current}
          event={event}
          attempts={current.attempts}
          onClose={() => {
            setPicked(null);
            // Đã đi qua vài người bằng Lưu và tiếp thì về đúng dòng của người vừa mở, không phải người đầu tiên.
            window.setTimeout(() => document.querySelector<HTMLElement>(`[data-standing-row="${current.id}"] button`)?.focus({ preventScroll: true }), 50);
          }}
          onNext={waiting ? () => setPicked(waiting.id) : undefined}
        />
      ) : null}
      {canEdit && dialog === "add" ? (
        <AddCompetitorsDialog compId={data.id} groupId={data.groupId} existing={data.competitors.map(person => person.name)} onClose={() => setDialog(null)} />
      ) : null}
      {canEdit && dialog === "edit" ? <CompFormDialog groupId={data.groupId} editing={data} onClose={() => setDialog(null)} /> : null}
      <ConfirmDialog
        open={canEdit && dialog === "delete"}
        title={t("groupComp.deleteTitle", { name: data.name })}
        description={t("groupComp.deleteDetail")}
        confirmLabel={t("groupComp.delete")}
        tone="danger"
        pending={remove.isPending}
        onConfirm={() => void doDelete()}
        onClose={() => setDialog(null)}
      />
    </div>
  );
}
