import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/Button";
import { ChevronRight, Plus, Trophy } from "@/components/ui/Icon";
import { EmptyState, SectionCard, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { timerEventLabel } from "@/lib/timerEvents";
import { useTRPC } from "@/lib/trpc";
import { compDateLabel } from "../lib/compDate";
import { CompFormDialog } from "./CompFormDialog";

export const groupCompHref = (groupId: number, compId: number) => `/community/g/${groupId}/comps/${compId}`;

/** Tab Giải của trang nhóm: các giải CLB offline, chủ nhóm và quản trị viên tạo giải mới. */
export function GroupComps({ groupId }: { groupId: number }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const [, setLocation] = useLocation();
  const [creating, setCreating] = useState(false);
  const list = useQuery(trpc.groupComps.list.queryOptions({ groupId }, { staleTime: 15_000 }));
  const comps = list.data?.comps ?? [];
  return (
    <SectionCard
      title={t("groupComp.heading")}
      description={t("groupComp.unofficial")}
      actions={list.data?.canManage ? (
        <Button type="button" variant="primary" size="sm" onClick={() => setCreating(true)}>
          <Plus className="text-base" aria-hidden="true" />
          {t("groupComp.new")}
        </Button>
      ) : undefined}
      className="mx-auto w-full max-w-xl"
    >
        {list.isLoading ? (
          <SkeletonList rows={3} />
        ) : list.isError ? (
          <StatusFeedback tone="danger" onRetry={() => void list.refetch()}>{errorMessage(list.error, t)}</StatusFeedback>
        ) : comps.length ? (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {comps.map(comp => (
              <li key={comp.id}>
                <Link href={groupCompHref(groupId, comp.id)} className="flex items-center gap-3 rounded-panel bg-surface-2 p-3 hover:bg-surface-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                    <Trophy className="text-base" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{comp.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {`${compDateLabel(comp.heldOn, language)} · ${t("groupComp.competitors", { count: comp.competitorCount })}`}
                    </span>
                    <span className="block truncate text-xs text-muted">{comp.events.map(event => timerEventLabel(event.eventId, language)).join(", ")}</span>
                  </span>
                  <ChevronRight className="shrink-0 text-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState flat compact title={t(list.data?.canManage ? "groupComp.emptyManager" : "groupComp.empty")} />
        )}
      {creating ? <CompFormDialog groupId={groupId} onClose={() => setCreating(false)} onCreated={compId => setLocation(groupCompHref(groupId, compId))} /> : null}
    </SectionCard>
  );
}
