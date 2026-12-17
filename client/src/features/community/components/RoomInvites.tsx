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

/** Lời mời vào phòng thi đấu đang chờ mình; không có lời mời nào thì không hiện gì. */
export function RoomInvites({ className }: { className?: string }) {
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
