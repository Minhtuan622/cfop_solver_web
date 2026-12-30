import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLocation, useRoute, useSearch } from "wouter";
import { canInviteToGroup, canManageGroup } from "@shared/groups";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { BoxArrowRight, ChevronRight, Flag, MessageCircle, MoreHorizontal, Pencil, Trash2, UserPlus } from "@/components/ui/Icon";
import { EmptyState, LoadingState, PendingButton, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  FeedComposer,
  FeedList,
  GroupAvatar,
  GroupEmpty,
  GroupFormDialog,
  GroupInviteDialog,
  GroupLeaderboard,
  GroupChat,
  GroupEvents,
  GroupMembers,
  GroupDailyBoard,
  GroupOhChallenge,
  GroupSectionPicker,
  ReportDialog,
  SignInPrompt,
  useChatEvents,
} from "@/features/community";
import { GroupComps } from "@/features/groupComp";
import { errorMessage, mustHide } from "@/lib/apiError";
import { requestSignIn } from "@/lib/signInRequest";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";

const GROUP_TABS = ["posts", "comps", "chat", "ranking", "members"] as const;
type GroupTab = (typeof GROUP_TABS)[number];

function isCode(error: unknown, code: string) {
  return (error as { data?: { code?: unknown } } | null)?.data?.code === code;
}

type Dialog = "edit" | "invite" | "leave" | "delete" | "report" | null;

export default function CommunityGroup() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/community/g/:groupId");
  const groupId = Number(params?.groupId);
  const valid = Number.isInteger(groupId) && groupId > 0;
  // ?tab=: danh sách nhóm mở thẳng xếp hạng hoặc thành viên.
  const linkedTab = new URLSearchParams(useSearch()).get("tab");
  const tab: GroupTab = GROUP_TABS.find(id => id === linkedTab) ?? "posts";
  // Ghi mục đang xem vào địa chỉ, để mở một giải rồi bấm quay lại vẫn ở đúng mục.
  const setTab = (next: GroupTab) => {
    setLocation(next === "posts" ? `/community/g/${groupId}` : `/community/g/${groupId}?tab=${next}`, { replace: true });
  };
  const [dialog, setDialog] = useState<Dialog>(null);
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const group = useQuery(trpc.groups.get.queryOptions({ groupId }, { enabled: valid, retry: false, staleTime: 15_000 }));
  const signedIn = Boolean(account.data);
  const chatLive = useChatEvents(signedIn && tab === "chat");
  const refresh = () => Promise.all([
    queryClient.invalidateQueries(trpc.groups.pathFilter()),
    queryClient.invalidateQueries(trpc.feed.pathFilter()),
  ]);
  const onError = (error: unknown) => toast.error(errorMessage(error, t));
  const join = useMutation(trpc.groups.join.mutationOptions({
    onSuccess: () => {
      toast.success(t("groups.toast.joined", { name: group.data?.name ?? "" }));
      void refresh();
    },
    onError,
  }));
  const leave = useMutation(trpc.groups.leave.mutationOptions({ onError }));
  const remove = useMutation(trpc.groups.delete.mutationOptions({ onError }));

  if (!valid || (group.isError && isCode(group.error, "NOT_FOUND"))) {
    return (
      <div className={pageContainerClass("default")}>
        <GroupEmpty kind="notFound" />
      </div>
    );
  }
  if (mustHide(group)) {
    return (
      <div className={pageContainerClass("default")}>
        <h1 className="sr-only">{t("community.tab.groups")}</h1>
        <StatusFeedback tone="danger" onRetry={() => void group.refetch()}>{errorMessage(group.error, t)}</StatusFeedback>
      </div>
    );
  }
  if (!group.data) {
    return (
      <div className={pageContainerClass("default")}>
        <LoadingState title={t("community.loading")} />
      </div>
    );
  }

  const data = group.data;
  const role = data.myRole;
  const canEdit = canManageGroup(role);
  const canInvite = canInviteToGroup(role, data.joinPolicy);
  const canJoin = signedIn && !role && (data.joinPolicy === "open" || data.invited);
  const menu = signedIn;
  const compact = data.canRead && tab !== "posts";

  const doLeave = async () => {
    try {
      await leave.mutateAsync({ groupId });
      toast.success(t("groups.toast.left", { name: data.name }));
      setDialog(null);
      setTab("posts");
      void refresh();
    } catch {
      // onError đã báo lỗi.
    }
  };
  const doDelete = async () => {
    try {
      await remove.mutateAsync({ groupId });
      toast.success(t("groups.toast.deleted"));
      setDialog(null);
      void refresh();
      setLocation("/community/groups");
    } catch {
      // onError đã báo lỗi.
    }
  };

  return (
    <div className={pageContainerClass("default")}>
      {/* Giới thiệu đầy đủ chỉ ở mục Bài viết; các mục khác thu đầu nhóm lại để nội dung chính lên trên. */}
      <section
        data-group-header={compact ? "compact" : "full"}
        className={compact ? "mx-auto flex w-full max-w-xl flex-wrap items-center gap-3" : "flex flex-col items-center gap-3 pt-4 text-center sm:gap-4 sm:pt-8"}
      >
        <GroupAvatar name={data.name} size={compact ? "sm" : "lg"} />
        <div className={compact ? "min-w-0 flex-1 basis-32" : "min-w-0"}>
          <h1
            title={compact ? data.name : undefined}
            className={cn("m-0 break-words font-display font-bold tracking-tight text-ink", compact ? "line-clamp-2 text-lg leading-snug" : "text-3xl sm:text-4xl")}
          >
            {data.name}
          </h1>
          {compact ? (
            <p className="m-0 text-xs text-muted">
              {[t(data.joinPolicy === "open" ? "groups.policy.open" : "groups.policy.invite"), t("groups.members", { count: data.memberCount }), role ? t(`groups.role.${role}`) : null].filter(Boolean).join(" · ")}
            </p>
          ) : (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            <Badge>{t(data.joinPolicy === "open" ? "groups.policy.open" : "groups.policy.invite")}</Badge>
            {data.canRead ? (
              <button type="button" onClick={() => setTab("members")} className="rounded-full coarse:min-h-11">
                <Badge>
                  {t("groups.members", { count: data.memberCount })}
                  <ChevronRight aria-hidden="true" />
                </Badge>
              </button>
            ) : (
              <Badge>{t("groups.members", { count: data.memberCount })}</Badge>
            )}
            {role ? <Badge tone="primary">{t(`groups.role.${role}`)}</Badge> : null}
          </div>
          )}
          {data.description && !compact ? <p className="m-0 mx-auto mt-3 max-w-xl whitespace-pre-line text-sm text-muted">{data.description}</p> : null}
          {data.invited && !role ? <p className="m-0 mt-3 text-sm font-medium text-ink">{t("groups.page.invitedDetail")}</p> : null}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {!signedIn ? (
            <Button type="button" variant="primary" onClick={requestSignIn}>{t("groups.page.signInToJoin")}</Button>
          ) : canJoin ? (
            <PendingButton type="button" variant="primary" size="md" pending={join.isPending} onClick={() => join.mutate({ groupId })}>
              {t("groups.page.join")}
            </PendingButton>
          ) : null}
          {canInvite && (!compact || tab === "members") ? (
            <Button type="button" variant="soft" onClick={() => setDialog("invite")}>
              <UserPlus aria-hidden="true" />
              {t("groups.page.invite")}
            </Button>
          ) : null}
          {menu ? (
            <Dropdown
              id="group-menu"
              label={t("groups.page.menu")}
              variant="nav"
              showChevron={false}
              openOnHover={false}
              buttonClassName="size-10 shrink-0 px-0 py-0 coarse:size-11"
              button={<MoreHorizontal className="text-base" aria-hidden="true" />}
            >
              {canInvite && compact && tab !== "members" ? (
                <DropdownItem className={MENU_ITEM_CLASS} onSelect={() => setDialog("invite")}>
                  <UserPlus className="text-base" aria-hidden="true" />
                  {t("groups.page.invite")}
                </DropdownItem>
              ) : null}
              {canEdit ? (
                <DropdownItem className={MENU_ITEM_CLASS} onSelect={() => setDialog("edit")}>
                  <Pencil className="text-base" aria-hidden="true" />
                  {t("groups.page.edit")}
                </DropdownItem>
              ) : null}
              {role && role !== "owner" ? (
                <DropdownItem className={MENU_ITEM_CLASS} onSelect={() => setDialog("leave")}>
                  <BoxArrowRight className="text-base" aria-hidden="true" />
                  {t("groups.page.leave")}
                </DropdownItem>
              ) : null}
              {role === "owner" ? (
                <DropdownItem className={cn(MENU_ITEM_CLASS, "text-danger")} onSelect={() => setDialog("delete")}>
                  <Trash2 className="text-base" aria-hidden="true" />
                  {t("groups.page.delete")}
                </DropdownItem>
              ) : (
                <DropdownItem className={cn(MENU_ITEM_CLASS, "text-danger")} onSelect={() => setDialog("report")}>
                  <Flag className="text-base" aria-hidden="true" />
                  {t("groups.page.report")}
                </DropdownItem>
              )}
            </Dropdown>
          ) : null}
        </div>
      </section>

      {!data.canRead ? (
        <div className="mt-6 sm:mt-8">
          <GroupEmpty kind="membersOnly" />
        </div>
      ) : (
        <section className={compact ? "mt-2" : "mt-6 sm:mt-8"}>
          <div className={cn("mx-auto flex max-w-xl", compact ? "mb-2" : "mb-4")}>
            <GroupSectionPicker value={tab} options={GROUP_TABS.map(id => ({ value: id, label: t(`groups.page.tab.${id}`) }))} onChange={setTab} />
          </div>
          <div className="flex flex-col gap-3 sm:gap-4">
            {tab === "posts" ? (
              <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
                {/* Ô viết bài đứng trước: nhóm mới chưa có buổi tập nào thì thẻ buổi tập không đẩy nó xuống. */}
                {role ? <FeedComposer groupId={groupId} group={data} /> : null}
                <GroupEvents groupId={groupId} groupName={data.name} member={role !== null} />
                <FeedList source={{ kind: "group", groupId }} signedIn={signedIn} />
              </div>
            ) : null}
            {tab === "comps" ? <GroupComps groupId={groupId} /> : null}
            {tab === "ranking" ? (
              signedIn ? (
                <>
                  {role ? <GroupDailyBoard groupId={groupId} meId={account.data?.id ?? null} /> : null}
                  <GroupOhChallenge groupId={groupId} />
                  <GroupLeaderboard groupId={groupId} />
                </>
              ) : <SignInPrompt purpose="ranking" />
            ) : null}
            {tab === "chat" ? (
              role ? <GroupChat groupId={groupId} live={chatLive} /> : !signedIn ? <SignInPrompt purpose="groupChat" /> : <EmptyState flat icon={<MessageCircle />} title={t("chat.group.joinTitle")} description={t("chat.group.joinDetail")} />
            ) : null}
            {tab === "members" ? <GroupMembers groupId={groupId} myRole={role} meId={account.data?.id ?? null} /> : null}
          </div>
        </section>
      )}

      {dialog === "edit" ? <GroupFormDialog open group={data} onClose={() => setDialog(null)} /> : null}
      {dialog === "invite" ? <GroupInviteDialog open groupId={groupId} onClose={() => setDialog(null)} /> : null}
      {dialog === "report" ? (
        <ReportDialog open targetType="group" targetId={groupId} name={data.name} onClose={() => setDialog(null)} />
      ) : null}
      <ConfirmDialog
        open={dialog === "leave"}
        title={t("groups.page.leaveTitle", { name: data.name })}
        description={t(data.joinPolicy === "invite" ? "groups.page.leaveInviteDetail" : "groups.page.leaveDetail")}
        confirmLabel={t("groups.page.leave")}
        tone="danger"
        pending={leave.isPending}
        onConfirm={() => void doLeave()}
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        title={t("groups.page.deleteTitle", { name: data.name })}
        description={t("groups.page.deleteDetail")}
        confirmLabel={t("groups.page.delete")}
        tone="danger"
        pending={remove.isPending}
        onConfirm={() => void doDelete()}
        onClose={() => setDialog(null)}
      />
    </div>
  );
}
