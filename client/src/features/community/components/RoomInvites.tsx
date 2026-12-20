import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/Button";
import { PendingButton, SectionCard } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { feedEventLabel } from "../lib/feedFormat";
import { PersonRow } from "./PersonRow";
import { PersonAvatar } from "./PersonAvatar";
import { IconButton } from "@/components/ui/StudioButtons";
import { X } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

/** Lời mời vào phòng thi đấu đang chờ mình; không có lời mời nào thì không hiện gì. */
export function RoomInvites({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const invites = useQuery(trpc.friends.invites.queryOptions(undefined, { staleTime: 30_000, refetchInterval: 60_000 }));
  const refresh = () => queryClient.invalidateQueries(trpc.friends.invites.queryFilter());
  const join = useMutation(trpc.competition.join.mutationOptions({
    onSuccess: room => setLocation(`/rooms/${room.code}`),
    onError: error => {
      toast.error(errorMessage(error, t));
      void refresh();
    },
  }));
  const dismiss = useMutation(trpc.friends.dismissInvite.mutationOptions({
    onSettled: () => void refresh(),
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const rows = invites.data ?? [];
  if (rows.length === 0) return null;

  // Bảng tin: mỗi lời mời một dòng gọn trên đầu, không chiếm cả một khung.
  if (compact)
    return (
      <ul className={cn("m-0 flex list-none flex-col gap-2 p-0", className)} aria-label={t("friends.invites.title")}>
        {rows.map(invite => (
          <li key={invite.id} className="flex items-center gap-3 rounded-card bg-primary-soft py-2 pl-3 pr-2">
            <PersonAvatar name={invite.from.displayName} url={invite.from.avatarUrl} className="size-8 text-xs" />
            <p className="m-0 min-w-0 flex-1 text-sm text-ink">
              <span className="line-clamp-2">
                {t("friends.invites.detail", {
                  name: invite.from.displayName,
                  room: invite.room.name,
                  event: feedEventLabel(invite.room.eventId, language),
                })}
              </span>
            </p>
            <PendingButton
              type="button"
              variant="primary"
              size="sm"
              pending={join.isPending && join.variables?.code === invite.room.code}
              disabled={join.isPending}
              onClick={() => join.mutate({ code: invite.room.code })}
            >
              {t("friends.invites.join")}
            </PendingButton>
            <IconButton
              type="button"
              label={t("friends.invites.dismiss")}
              icon={<X className="text-base" aria-hidden="true" />}
              className="size-8 shrink-0 text-muted coarse:size-11"
              disabled={dismiss.isPending}
              onClick={() => dismiss.mutate({ inviteId: invite.id })}
            />
          </li>
        ))}
      </ul>
    );

  return (
    <SectionCard title={`${t("friends.invites.title")} (${rows.length})`} className={className}>
      <ul className="m-0 flex list-none flex-col p-0">
        {rows.map(invite => (
          <PersonRow
            key={invite.id}
            person={invite.from}
            detail={t("friends.invites.detail", {
              name: invite.from.displayName,
              room: invite.room.name,
              event: feedEventLabel(invite.room.eventId, language),
            })}
            actions={
              <>
                <PendingButton
                  type="button"
                  variant="primary"
                  size="sm"
                  pending={join.isPending && join.variables?.code === invite.room.code}
                  disabled={join.isPending}
                  onClick={() => join.mutate({ code: invite.room.code })}
                >
                  {t("friends.invites.join")}
                </PendingButton>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={dismiss.isPending}
                  onClick={() => dismiss.mutate({ inviteId: invite.id })}
                >
                  {t("friends.invites.dismiss")}
                </Button>
              </>
            }
          />
        ))}
      </ul>
    </SectionCard>
  );
}
