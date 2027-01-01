import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import { Button, buttonClass } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { Input, Textarea } from "@/components/ui/FormControls";
import { Lock, MoreHorizontal, Plus, Search, ShieldCheck, Trash2, Trophy, Users } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { EmptyState, Field, PendingButton, SectionCard, StatusFeedback } from "@/components/ui/StudioUI";
import { OfflineNotice } from "@/components/ui/StudioFeedback";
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
import { cn } from "@/lib/utils";
import {
  GROUP_DESCRIPTION_MAX,
  GROUP_NAME_MAX,
  GROUP_NAME_MIN,
  canRemoveGroupMember,
  type GroupJoinPolicy,
  type GroupRole,
} from "@shared/groups";
import { feedEventLabel } from "../lib/feedFormat";
import { FriendChecklist } from "./InviteFriendsDialog";
import { LeaderboardFilters, RankingList, useLeaderboardFilter } from "./Leaderboard";
import { PersonRow } from "./PersonRow";

export type GroupSummaryView = {
  id: number;
  name: string;
  description: string;
  joinPolicy: GroupJoinPolicy;
  memberCount: number;
};

export function communityGroupHref(groupId: number) {
  return `/community/g/${groupId}`;
}

const groupAvatarSizes = {
  xs: "size-7 rounded-lg text-[11px]",
  sm: "size-10 rounded-xl text-sm",
  md: "size-12 rounded-full text-base",
  lg: "size-20 rounded-2xl text-2xl sm:size-24 sm:text-3xl",
};

/** Ảnh đại diện của nhóm: hai chữ cái đầu của tên trên nền ô vuông bo góc. */
export function GroupAvatar({ name, size = "sm" }: { name: string; size?: keyof typeof groupAvatarSizes }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word[0]!.toUpperCase())
    .join("");
  return (
    <span aria-hidden="true" className={cn("grid shrink-0 place-items-center bg-primary-soft font-semibold text-primary", groupAvatarSizes[size])}>
      {initials || <Users />}
    </span>
  );
}

function useGroupRefresh() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries(trpc.groups.pathFilter());
}

/** Một dòng nhóm: ảnh, tên (bấm vào mở trang nhóm), số thành viên và kiểu nhóm. */
export function GroupRow({ group, role, actions }: { group: GroupSummaryView; role?: GroupRole | null; actions?: ReactNode }) {
  const { t } = useLanguage();
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
      <Link href={communityGroupHref(group.id)} className="flex min-w-[min(100%,11rem)] flex-1 items-center gap-3 rounded-xl">
        <GroupAvatar name={group.name} />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <span className="truncate">{group.name}</span>
            {group.joinPolicy === "invite" ? <Lock className="shrink-0 text-xs text-muted" aria-label={t("groups.policy.invite")} /> : null}
          </span>
          <span className="block text-xs text-muted">
            {role && role !== "member"
              ? `${t(`groups.role.${role}`)} · ${t("groups.members", { count: group.memberCount })}`
              : t("groups.members", { count: group.memberCount })}
          </span>
        </span>
      </Link>
      {actions ? <div className="ml-auto flex shrink-0 items-center gap-1.5">{actions}</div> : null}
    </li>
  );
}

/** Vào thẳng xếp hạng hoặc thành viên của nhóm mình, khỏi mở trang nhóm rồi mới chọn mục. */
function GroupShortcuts({ group }: { group: GroupSummaryView }) {
  const { t } = useLanguage();
  return (
    <>
      {(
        [
          ["ranking", Trophy],
          ["members", Users],
        ] as const
      ).map(([tab, Icon]) => {
        const label = t("groups.row.open", { tab: t(`groups.page.tab.${tab}`), name: group.name });
        return (
          <Link key={tab} href={`${communityGroupHref(group.id)}?tab=${tab}`} aria-label={label} title={label} className={buttonClass("secondary", "sm")}>
            <Icon aria-hidden="true" />
          </Link>
        );
      })}
    </>
  );
}

/** Lời mời vào nhóm đang chờ mình; không có lời mời nào thì không hiện gì. */
export function GroupInvites({ className }: { className?: string }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const refresh = useGroupRefresh();
  const [, setLocation] = useLocation();
  const invites = useQuery(trpc.groups.invites.queryOptions(undefined, { staleTime: 30_000 }));
  const join = useMutation(trpc.groups.join.mutationOptions({
    onSuccess: (_, input) => {
      void refresh();
      setLocation(communityGroupHref(input.groupId));
    },
    onError: error => {
      toast.error(errorMessage(error, t));
      void refresh();
    },
  }));
  const dismiss = useMutation(trpc.groups.dismissInvite.mutationOptions({
    onSettled: () => void refresh(),
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const rows = invites.data ?? [];
  if (rows.length === 0) return null;

  return (
    <SectionCard title={`${t("groups.invites.title")} (${rows.length})`} className={className}>
      <ul className="m-0 flex list-none flex-col p-0">
        {rows.map(invite => (
          <PersonRow
            key={invite.id}
            person={invite.from}
            detail={t("groups.invites.detail", { group: invite.group.name })}
            actions={
              <>
                <PendingButton
                  type="button"
                  variant="primary"
                  size="sm"
                  pending={join.isPending && join.variables?.groupId === invite.group.id}
                  disabled={join.isPending}
                  onClick={() => join.mutate({ groupId: invite.group.id })}
                >
                  {t("groups.invites.join")}
                </PendingButton>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={dismiss.isPending}
                  onClick={() => dismiss.mutate({ inviteId: invite.id })}
                >
                  {t("groups.invites.dismiss")}
                </Button>
              </>
            }
          />
        ))}
      </ul>
    </SectionCard>
  );
}

/** Hộp tạo nhóm mới, hoặc sửa tên, giới thiệu và kiểu nhóm khi có `group`. */
export function GroupFormDialog({ open, onClose, group }: { open: boolean; onClose: () => void; group?: GroupSummaryView }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const refresh = useGroupRefresh();
  const [, setLocation] = useLocation();
  const [name, setName] = useState(group?.name ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const [joinPolicy, setJoinPolicy] = useState<GroupJoinPolicy>(group?.joinPolicy ?? "open");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    setName(group?.name ?? "");
    setDescription(group?.description ?? "");
    setJoinPolicy(group?.joinPolicy ?? "open");
    setError("");
  }, [open, group]);

  const create = useMutation(trpc.groups.create.mutationOptions());
  const update = useMutation(trpc.groups.update.mutationOptions());
  const pending = create.isPending || update.isPending;
  const trimmed = name.trim();

  const submit = async () => {
    setError("");
    try {
      const values = { name: trimmed, description: description.trim(), joinPolicy };
      if (group) {
        await update.mutateAsync({ groupId: group.id, ...values });
        toast.success(t("groups.toast.saved"));
        void refresh();
        onClose();
      } else {
        const created = await create.mutateAsync(values);
        toast.success(t("groups.toast.created"));
        void refresh();
        onClose();
        setLocation(communityGroupHref(created.id));
      }
    } catch (next) {
      setError(errorMessage(next, t));
    }
  };

  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(group ? "groups.form.editTitle" : "groups.form.createTitle")}</DialogTitle>
          {group ? null : <DialogDescription>{t("groups.form.createDetail")}</DialogDescription>}
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={event => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="flex flex-col gap-4 px-4 sm:px-6">
            <Field id="group-form-name" label={t("groups.form.name")}>
              <Input
                id="group-form-name"
                autoComplete="off"
                maxLength={GROUP_NAME_MAX}
                value={name}
                onChange={event => setName(event.target.value)}
              />
            </Field>
            <Field id="group-form-description" label={t("groups.form.description")}>
              <Textarea
                id="group-form-description"
                rows={3}
                maxLength={GROUP_DESCRIPTION_MAX}
                value={description}
                onChange={event => setDescription(event.target.value)}
              />
            </Field>
            <Field
              id="group-form-policy"
              label={t("groups.form.policy")}
              hint={t(joinPolicy === "open" ? "groups.policy.openDetail" : "groups.policy.inviteDetail")}
            >
              <Select id="group-form-policy" value={joinPolicy} onChange={event => setJoinPolicy(event.target.value as GroupJoinPolicy)}>
                <option value="open">{t("groups.policy.open")}</option>
                <option value="invite">{t("groups.policy.invite")}</option>
              </Select>
            </Field>
            {error ? <p role="alert" className="m-0 text-sm text-danger">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>
              {t("common.cancel")}
            </Button>
            <PendingButton type="submit" variant="primary" size="md" pending={pending} disabled={trimmed.length < GROUP_NAME_MIN}>
              {t(group ? "groups.form.save" : "groups.create")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Chọn bạn bè chưa ở trong nhóm để mời. */
export function GroupInviteDialog({ open, onClose, groupId }: { open: boolean; onClose: () => void; groupId: number }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [error, setError] = useState("");
  const overview = useQuery(trpc.social.overview.queryOptions(undefined, { enabled: open, staleTime: 15_000 }));
  const members = useQuery(trpc.groups.members.queryOptions({ groupId }, { enabled: open, staleTime: 15_000 }));
  const friends = useMemo(() => {
    const inGroup = new Set((members.data ?? []).map(row => row.person.id));
    return (overview.data?.friends ?? []).filter(friend => !inGroup.has(friend.id));
  }, [overview.data, members.data]);
  useEffect(() => {
    if (!open) return;
    setPicked(new Set());
    setError("");
  }, [open]);
  const invite = useMutation(trpc.groups.invite.mutationOptions({
    onSuccess: result => {
      toast.success(t("groups.toast.invited", { count: result.sent }));
      onClose();
    },
    onError: next => setError(errorMessage(next, t)),
  }));

  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("groups.inviteDialog.title")}</DialogTitle>
          <DialogDescription>{t("groups.inviteDialog.detail")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={event => {
            event.preventDefault();
            invite.mutate({ groupId, accountIds: [...picked] });
          }}
        >
          <div className="flex flex-col gap-4 px-4 sm:px-6">
            <FriendChecklist
              friends={friends}
              loading={overview.isPending || members.isPending}
              emptyText={t("groups.inviteDialog.noFriends")}
              picked={picked}
              onChange={setPicked}
            />
            {error ? <p role="alert" className="m-0 text-sm text-danger">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose} disabled={invite.isPending}>
              {t("common.cancel")}
            </Button>
            <PendingButton type="submit" variant="primary" size="md" pending={invite.isPending} disabled={picked.size === 0}>
              {picked.size > 0 ? t("friends.invite.submitCount", { count: picked.size }) : t("friends.invite.submit")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Tab Nhóm: lời mời đang chờ, nhóm của mình (kèm nút tạo nhóm) và ô tìm nhóm. */
export function GroupsPanel() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const term = useDebounced(query.trim(), 300);
  const mine = useQuery(trpc.groups.mine.queryOptions(undefined, { staleTime: 15_000 }));
  const search = useQuery(trpc.groups.search.queryOptions({ query: term, excludeJoined: true }, { staleTime: 15_000 }));
  const mineIds = useMemo(() => new Set((mine.data ?? []).map(group => group.id)), [mine.data]);
  const found = (search.data ?? []).filter(group => !mineIds.has(group.id));

  return (
    <div className="grid gap-4 sm:gap-6 lg:grid-cols-2 lg:items-start">
      <div className="flex min-w-0 flex-col gap-4 sm:gap-6">
        <GroupInvites />
        <SectionCard
          title={mine.data ? `${t("groups.mine.title")} (${mine.data.length})` : t("groups.mine.title")}
          actions={
            <Button type="button" variant="soft" size="sm" onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" />
              {t("groups.create")}
            </Button>
          }
        >
          {mine.isError ? (
            <StatusFeedback tone="danger" onRetry={() => void mine.refetch()}>{errorMessage(mine.error, t)}</StatusFeedback>
          ) : mine.isPending && mine.isPaused ? (
          <OfflineNotice />
        ) : mine.isPending ? (
            <p className="m-0 text-sm text-muted">{t("community.loading")}</p>
          ) : mine.data.length === 0 ? (
            <p className="m-0 text-sm text-muted">{t("groups.mine.empty")}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {mine.data.map(group => <GroupRow key={group.id} group={group} role={group.role} actions={<GroupShortcuts group={group} />} />)}
            </ul>
          )}
        </SectionCard>
      </div>
      <SectionCard title={t("groups.search.title")} className="min-w-0">
        <div className="flex flex-col gap-3">
          <label htmlFor="groups-search" className="sr-only">{t("groups.search.title")}</label>
          <Input
            id="groups-search"
            type="search"
            autoComplete="off"
            icon={<Search className="text-sm" />}
            placeholder={t("groups.search.placeholder")}
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
          {search.isError ? (
            <StatusFeedback tone="danger" onRetry={() => void search.refetch()}>{errorMessage(search.error, t)}</StatusFeedback>
          ) : search.isPending || (found.length === 0 && (search.isFetching || mine.isFetching)) ? (
            <p className="m-0 text-sm text-muted">{t("community.loading")}</p>
          ) : found.length === 0 ? (
            // Đã ở nhóm rồi mà vẫn mời "lập nhóm đầu tiên" thì sai, vì danh sách này bỏ các nhóm của mình ra.
            <p className="m-0 text-sm text-muted">{t(term ? "groups.search.empty" : mineIds.size ? "groups.search.noOther" : "groups.search.none")}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {found.map(group => <GroupRow key={group.id} group={group} />)}
            </ul>
          )}
        </div>
      </SectionCard>
      {creating ? <GroupFormDialog open onClose={() => setCreating(false)} /> : null}
    </div>
  );
}

/** Bảng xếp hạng thành viên trong nhóm theo kỷ lục single hoặc ao5. */
export function GroupLeaderboard({ groupId }: { groupId: number }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const filter = useLeaderboardFilter();
  const { eventId, type } = filter;
  const board = useQuery(trpc.groups.leaderboard.queryOptions({ groupId, eventId, type }, { staleTime: 60_000 }));
  const eventLabel = feedEventLabel(eventId, language);

  return (
    <SectionCard title={t("groups.board.title")}>
      <div className="flex flex-col gap-3">
        <LeaderboardFilters idPrefix="group-board" filter={filter} />
        {board.isError ? (
          <StatusFeedback tone="danger" onRetry={() => void board.refetch()}>{errorMessage(board.error, t)}</StatusFeedback>
        ) : board.isPending && board.isPaused ? (
          <OfflineNotice />
        ) : board.isPending ? (
          <p className="m-0 text-sm text-muted">{t("community.loading")}</p>
        ) : board.data.rows.length === 0 ? (
          <p className="m-0 text-sm text-muted">{t("groups.board.empty", { event: eventLabel })}</p>
        ) : (
          <RankingList rows={board.data.rows} label={`${t("groups.board.title")} ${eventLabel}`} />
        )}
      </div>
    </SectionCard>
  );
}

type MemberAction = { kind: "transfer" | "remove"; accountId: number; name: string };

/** Danh sách thành viên kèm vai trò; chủ nhóm và quản trị viên có menu đổi vai trò hoặc mời ra khỏi nhóm. */
export function GroupMembers({ groupId, myRole, meId }: { groupId: number; myRole: GroupRole | null; meId: number | null }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const refresh = useGroupRefresh();
  const [confirming, setConfirming] = useState<MemberAction | null>(null);
  const members = useQuery(trpc.groups.members.queryOptions({ groupId }, { staleTime: 15_000 }));
  const onError = (error: unknown) => toast.error(errorMessage(error, t));
  const setRole = useMutation(trpc.groups.setRole.mutationOptions({
    onSuccess: (_, input) => {
      const name = members.data?.find(row => row.person.id === input.accountId)?.person.displayName ?? "";
      toast.success(t("groups.toast.roleSaved", { name }));
      void refresh();
    },
    onError,
  }));
  const transfer = useMutation(trpc.groups.transferOwnership.mutationOptions({ onError }));
  const remove = useMutation(trpc.groups.removeMember.mutationOptions({ onError }));
  const pending = transfer.isPending || remove.isPending;

  const confirm = async () => {
    if (!confirming) return;
    try {
      if (confirming.kind === "transfer") {
        await transfer.mutateAsync({ groupId, accountId: confirming.accountId });
        toast.success(t("groups.toast.transferred", { name: confirming.name }));
      } else {
        await remove.mutateAsync({ groupId, accountId: confirming.accountId });
        toast.success(t("groups.toast.removed", { name: confirming.name }));
      }
      setConfirming(null);
      void refresh();
    } catch {
      // onError đã báo lỗi.
    }
  };

  return (
    <SectionCard title={members.data ? `${t("groups.page.tab.members")} (${members.data.length})` : t("groups.page.tab.members")}>
      {members.isError ? (
        <StatusFeedback tone="danger" onRetry={() => void members.refetch()}>{errorMessage(members.error, t)}</StatusFeedback>
      ) : members.isPending && members.isPaused ? (
          <OfflineNotice />
        ) : members.isPending ? (
        <p className="m-0 text-sm text-muted">{t("community.loading")}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {members.data.map(row => {
            const self = row.person.id === meId;
            const canSetRole = myRole === "owner" && row.role !== "owner";
            const canRemove = !self && myRole !== null && canRemoveGroupMember(myRole, row.role);
            return (
              <PersonRow
                key={row.person.id}
                person={row.person}
                detail={t(`groups.role.${row.role}`)}
                actions={
                  canSetRole || canRemove ? (
                    <Dropdown
                      id={`group-member-${row.person.id}`}
                      label={t("groups.member.menu", { name: row.person.displayName })}
                      variant="nav"
                      showChevron={false}
                      openOnHover={false}
                      buttonClassName="size-8 shrink-0 px-0 py-0 coarse:size-11"
                      button={<MoreHorizontal className="text-base" aria-hidden="true" />}
                    >
                      {canSetRole ? (
                        <DropdownItem
                          className={MENU_ITEM_CLASS}
                          onSelect={() => setRole.mutate({ groupId, accountId: row.person.id, role: row.role === "admin" ? "member" : "admin" })}
                        >
                          <ShieldCheck className="text-base" aria-hidden="true" />
                          {t(row.role === "admin" ? "groups.member.removeAdmin" : "groups.member.makeAdmin")}
                        </DropdownItem>
                      ) : null}
                      {canSetRole ? (
                        <DropdownItem
                          className={MENU_ITEM_CLASS}
                          onSelect={() => setConfirming({ kind: "transfer", accountId: row.person.id, name: row.person.displayName })}
                        >
                          <Users className="text-base" aria-hidden="true" />
                          {t("groups.member.transfer")}
                        </DropdownItem>
                      ) : null}
                      {canRemove ? (
                        <DropdownItem
                          className={cn(MENU_ITEM_CLASS, "text-danger")}
                          onSelect={() => setConfirming({ kind: "remove", accountId: row.person.id, name: row.person.displayName })}
                        >
                          <Trash2 className="text-base" aria-hidden="true" />
                          {t("groups.member.remove")}
                        </DropdownItem>
                      ) : null}
                    </Dropdown>
                  ) : null
                }
              />
            );
          })}
        </ul>
      )}
      {confirming ? (
        <ConfirmDialog
          open
          title={t(confirming.kind === "transfer" ? "groups.member.transferTitle" : "groups.member.removeTitle", { name: confirming.name })}
          description={t(confirming.kind === "transfer" ? "groups.member.transferDetail" : "groups.member.removeDetail", { name: confirming.name })}
          confirmLabel={t(confirming.kind === "transfer" ? "groups.member.transfer" : "groups.member.remove")}
          tone={confirming.kind === "remove" ? "danger" : undefined}
          pending={pending}
          onConfirm={() => void confirm()}
          onClose={() => setConfirming(null)}
        />
      ) : null}
    </SectionCard>
  );
}

export function GroupEmpty({ kind }: { kind: "notFound" | "membersOnly" }) {
  const { t } = useLanguage();
  return kind === "notFound" ? (
    <EmptyState heading title={t("groups.page.notFoundTitle")} description={t("groups.page.notFoundDetail")} />
  ) : (
    <EmptyState icon={<Lock />} title={t("groups.page.membersOnlyTitle")} description={t("groups.page.membersOnlyDetail")} />
  );
}
