import { useState } from "react";
import { attemptCount } from "@shared/groupComp";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Link, useLocation, useRoute } from "wouter";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { MoreHorizontal, Pencil, Trash2, UserPlus } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { EmptyState, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { AddCompetitorsDialog, CompFormDialog, CompStandings, ResultDialog, compDateLabel } from "@/features/groupComp";
import { errorMessage } from "@/lib/apiError";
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
  const [eventId, setEventId] = useState("");
  const [picked, setPicked] = useState<number | null>(null);
  const [dialog, setDialog] = useState<"add" | "edit" | "delete" | null>(null);
  // Tự tải lại để người xem ở chỗ thi thấy thứ hạng mới.
  const comp = useQuery(trpc.groupComps.get.queryOptions({ compId }, { enabled: valid, retry: false, refetchInterval: 20_000 }));
  const remove = useMutation(trpc.groupComps.remove.mutationOptions({
    onError: error => toast.error(errorMessage(error, t)),
  }));

  if (!valid || (comp.isError && !comp.data)) {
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
        <EmptyState flat title={t("community.loading")} />
      </div>
    );
  }

  const data = comp.data;
  const event = data.events.find(item => item.eventId === eventId) ?? data.events[0];
  const people = event ? data.competitors.map(person => ({
    ...person,
    attempts: data.results.find(row => row.competitorId === person.id && row.eventId === event.eventId)?.attempts ?? [],
  })) : [];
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
        <h1 className="m-0 break-words font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{data.name}</h1>
        <p className="m-0 text-sm text-muted">
          <Link href={`/community/g/${data.groupId}?tab=comps`} className="font-semibold text-primary hover:underline">{data.groupName}</Link>
          {` · ${compDateLabel(data.heldOn, language)} · ${t("groupComp.competitors", { count: data.competitors.length })}`}
        </p>
        <Badge>{t("groupComp.unofficial")}</Badge>
      </header>

      <div className="mx-auto mt-6 flex w-full max-w-3xl flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {event ? (
            <label className="block min-w-44">
              <span className="sr-only">{t("groupComp.form.events")}</span>
              <Select value={event.eventId} onChange={next => setEventId(next.target.value)}>
                {data.events.map(item => (
                  <option key={item.eventId} value={item.eventId}>{`${timerEventLabel(item.eventId, language)} · ${t(`groupComp.format.${item.format}`)}`}</option>
                ))}
              </Select>
            </label>
          ) : null}
          {data.canManage ? (
            <div className="flex items-center gap-2">
              <Button type="button" variant="primary" size="md" onClick={() => setDialog("add")}>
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
        {event && people.length ? (
          <>
            <CompStandings event={event} people={people} onPick={data.canManage ? setPicked : undefined} />
            {data.canManage ? <p className="m-0 text-center text-xs text-muted">{t("groupComp.pickHint")}</p> : null}
          </>
        ) : (
          <EmptyState flat title={t(data.canManage ? "groupComp.noCompetitorsManager" : "groupComp.noCompetitors")} />
        )}
      </div>

      {data.canManage && current && event ? (
        <ResultDialog
          key={`${current.id}-${event.eventId}`}
          competitor={current}
          event={event}
          attempts={current.attempts}
          onClose={() => setPicked(null)}
          onNext={waiting ? () => setPicked(waiting.id) : undefined}
        />
      ) : null}
      {dialog === "add" ? (
        <AddCompetitorsDialog compId={data.id} groupId={data.groupId} existing={data.competitors.map(person => person.name)} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === "edit" ? <CompFormDialog groupId={data.groupId} editing={data} onClose={() => setDialog(null)} /> : null}
      <ConfirmDialog
        open={dialog === "delete"}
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
