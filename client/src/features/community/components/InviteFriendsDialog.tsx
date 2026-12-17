import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Select } from "@/components/ui/Select";
import { Field, PendingButton } from "@/components/ui/StudioUI";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import type { TimerEventId } from "@shared/timerEvents";
import { feedEventLabel } from "../lib/feedFormat";
import type { SocialPerson } from "../lib/useSocialActions";
import { PersonAvatar } from "./PersonAvatar";

const NEW_ROOM = "__new__";

/**
 * Chọn bạn để mời vào phòng thi đấu. Có `roomCode` thì mời vào đúng phòng đó (mở từ trong phòng);
 * không có thì chọn một phòng mình đang ở hoặc tạo phòng mới rồi vào luôn phòng đó.
 */
export function InviteFriendsDialog({
  open,
  onClose,
  roomCode,
  eventId = "333",
}: {
  open: boolean;
  onClose: () => void;
  roomCode?: string;
  eventId?: TimerEventId;
}) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [room, setRoom] = useState<string>(roomCode ?? "");
  const [error, setError] = useState("");
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const overview = useQuery(trpc.social.overview.queryOptions(undefined, { enabled: open, staleTime: 15_000 }));
  const mine = useQuery(trpc.competition.listMine.queryOptions(undefined, { enabled: open && !roomCode, retry: false }));
  const openRooms = useMemo(
    () => (mine.data ?? []).map(row => row.room).filter(item => item.status !== "finished"),
    [mine.data]
  );
  useEffect(() => {
    if (!open) return;
    setPicked(new Set());
    setError("");
    setRoom(roomCode ?? "");
  }, [open, roomCode]);
  const chosenRoom = roomCode ?? (room || openRooms[0]?.code || NEW_ROOM);

  const create = useMutation(trpc.competition.create.mutationOptions());
  const invite = useMutation(trpc.friends.invite.mutationOptions());
  const pending = create.isPending || invite.isPending;
  const friends = overview.data?.friends ?? [];

  const submit = async () => {
    setError("");
    try {
      let code = chosenRoom;
      const isNew = code === NEW_ROOM;
      if (isNew) {
        const name = t("friends.invite.defaultRoomName", { name: account.data?.displayName ?? "" }).slice(0, 80);
        code = (await create.mutateAsync({ name, eventId, format: "ao5", maxPlayers: 8, multiBlindCubes: 2 })).code;
        void queryClient.invalidateQueries(trpc.competition.listMine.queryFilter());
      }
      const result = await invite.mutateAsync({ code, accountIds: [...picked] });
      toast.success(t("friends.invite.sent", { count: result.sent }));
      onClose();
      if (isNew) setLocation(`/rooms/${code}`);
    } catch (next) {
      setError(errorMessage(next, t));
    }
  };

  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("friends.invite.title")}</DialogTitle>
          <DialogDescription>{t("friends.invite.detail")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={event => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="flex flex-col gap-4 px-4 sm:px-6">
            {roomCode ? null : (
              <Field id="friends-invite-room" label={t("friends.invite.room")}>
                <Select id="friends-invite-room" value={chosenRoom} onChange={event => setRoom(event.target.value)}>
                  {openRooms.map(item => (
                    <option key={item.code} value={item.code}>{`${item.name} · ${feedEventLabel(item.eventId, language)}`}</option>
                  ))}
                  <option value={NEW_ROOM}>{t("friends.invite.newRoom", { event: feedEventLabel(eventId, language) })}</option>
                </Select>
              </Field>
            )}
            <FriendChecklist
              friends={friends}
              loading={overview.isPending}
              emptyText={t("friends.invite.noFriends")}
              picked={picked}
              onChange={setPicked}
            />
            {error ? <p role="alert" className="m-0 text-sm text-danger">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>
              {t("common.cancel")}
            </Button>
            <PendingButton type="submit" variant="primary" size="md" pending={pending} disabled={picked.size === 0}>
              {picked.size > 0 ? t("friends.invite.submitCount", { count: picked.size }) : t("friends.invite.submit")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Danh sách bạn bè có ô chọn, dùng khi mời bạn vào phòng thi đấu hay vào nhóm. */
export function FriendChecklist({
  friends,
  loading,
  emptyText,
  picked,
  onChange,
}: {
  friends: SocialPerson[];
  loading: boolean;
  emptyText: string;
  picked: ReadonlySet<number>;
  onChange: (next: Set<number>) => void;
}) {
  const { t } = useLanguage();
  const toggle = (id: number, on: boolean) => {
    const copy = new Set(picked);
    if (on) copy.add(id);
    else copy.delete(id);
    onChange(copy);
  };
  return (
    <fieldset className="m-0 flex flex-col gap-1 p-0">
      <legend className="mb-1 text-sm font-semibold text-ink">{t("friends.invite.friends")}</legend>
      {loading ? (
        <p className="m-0 text-sm text-muted">{t("community.loading")}</p>
      ) : friends.length === 0 ? (
        <p className="m-0 text-sm text-muted">{emptyText}</p>
      ) : (
        <ul className="m-0 flex max-h-72 list-none flex-col gap-1 overflow-y-auto p-0">
          {friends.map(friend => (
            <li key={friend.id} className="flex items-center gap-3 py-1">
              <Checkbox
                checked={picked.has(friend.id)}
                ariaLabel={friend.displayName}
                onChange={next => toggle(friend.id, next)}
                label={
                  <span className="flex items-center gap-3">
                    <PersonAvatar name={friend.displayName} url={friend.avatarUrl} />
                    <span className="truncate text-sm font-semibold text-ink">{friend.displayName}</span>
                  </span>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
