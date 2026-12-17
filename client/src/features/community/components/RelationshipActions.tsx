import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { Ban, Flag, MoreHorizontal, UserCheck, UserPlus } from "@/components/ui/Icon";
import { PendingButton } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { useSocialActions, type SocialPerson, type SocialRelation } from "../lib/useSocialActions";
import { ReportDialog } from "./ReportDialog";

type Confirm = "block" | "unfriend" | null;

/**
 * Các nút giữa mình và một người khác. `full` (trang cá nhân) có cả nút Kết bạn lẫn Theo dõi;
 * dạng gọn (một dòng trong danh sách) chỉ để một nút chính, phần còn lại nằm trong menu ⋯.
 */
export function RelationshipActions({
  person,
  relation,
  full = false,
}: {
  person: Pick<SocialPerson, "id" | "displayName" | "isPrivate">;
  relation: SocialRelation;
  full?: boolean;
}) {
  const { t } = useLanguage();
  const actions = useSocialActions();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [reporting, setReporting] = useState(false);
  const target = { accountId: person.id };
  const name = person.displayName;
  const size = full ? "md" : "sm";

  if (relation.blockedByMe) {
    return (
      <PendingButton
        type="button"
        variant="secondary"
        size={size}
        pending={actions.unblock.isPending}
        onClick={() => actions.unblock.mutate(target, { onSuccess: () => toast.success(t("community.toast.unblocked", { name })) })}
      >
        {t("community.action.unblock")}
      </PendingButton>
    );
  }

  const friendButton = relation.requestReceived ? (
    <>
      <PendingButton
        type="button"
        variant="primary"
        size={size}
        pending={actions.respondFriendRequest.isPending}
        onClick={() => actions.respondFriendRequest.mutate({ ...target, accept: true })}
      >
        {t("community.action.accept")}
      </PendingButton>
      <Button
        type="button"
        variant="secondary"
        size={size}
        disabled={actions.respondFriendRequest.isPending}
        onClick={() => actions.respondFriendRequest.mutate({ ...target, accept: false })}
      >
        {t("community.action.decline")}
      </Button>
    </>
  ) : relation.friend ? (
    full ? (
      <Button type="button" variant="selected" size={size} onClick={() => setConfirm("unfriend")}>
        <UserCheck aria-hidden="true" />
        {t("community.action.friends")}
      </Button>
    ) : null
  ) : relation.requestSent ? (
    <PendingButton
      type="button"
      variant="secondary"
      size={size}
      pending={actions.cancelFriendRequest.isPending}
      title={t("community.action.cancelRequest")}
      onClick={() => actions.cancelFriendRequest.mutate(target)}
    >
      {t("community.action.requestSent")}
    </PendingButton>
  ) : (
    <PendingButton
      type="button"
      variant="primary"
      size={size}
      pending={actions.sendFriendRequest.isPending}
      onClick={() => actions.sendFriendRequest.mutate(target)}
    >
      <UserPlus aria-hidden="true" />
      {t("community.action.addFriend")}
    </PendingButton>
  );

  const followLabel = relation.following
    ? t("community.action.following")
    : relation.followPending
      ? t("community.action.requested")
      : person.isPrivate
        ? t("community.action.requestFollow")
        : relation.followsYou
          ? t("community.action.followBack")
          : t("community.action.follow");
  const toggleFollow = () =>
    relation.following || relation.followPending ? actions.unfollow.mutate(target) : actions.follow.mutate(target);
  const followButton = full ? (
    <PendingButton
      type="button"
      variant={relation.following || relation.followPending ? "secondary" : "soft"}
      size={size}
      pending={actions.follow.isPending || actions.unfollow.isPending}
      onClick={toggleFollow}
    >
      {followLabel}
    </PendingButton>
  ) : null;

  const followMenuLabel = relation.following
    ? t("community.action.unfollow")
    : relation.followPending
      ? t("community.action.cancelFollowRequest")
      : followLabel;

  return (
    <>
      {friendButton}
      {followButton}
      <Dropdown
        id={`community-person-${person.id}`}
        label={t("community.action.more", { name })}
        variant="nav"
        showChevron={false}
        openOnHover={false}
        buttonClassName={cn("shrink-0 px-0 py-0", full ? "size-10" : "size-8 coarse:size-11")}
        button={<MoreHorizontal className="text-base" aria-hidden="true" />}
      >
        {!full ? (
          <DropdownItem className={MENU_ITEM_CLASS} onSelect={toggleFollow}>
            {followMenuLabel}
          </DropdownItem>
        ) : null}
        {!full && relation.friend ? (
          <DropdownItem className={MENU_ITEM_CLASS} onSelect={() => setConfirm("unfriend")}>
            {t("community.action.unfriend")}
          </DropdownItem>
        ) : null}
        {relation.followsYou ? (
          <DropdownItem className={MENU_ITEM_CLASS} onSelect={() => actions.removeFollower.mutate(target)}>
            {t("community.action.removeFollower")}
          </DropdownItem>
        ) : null}
        <DropdownItem className={cn(MENU_ITEM_CLASS, "text-danger")} onSelect={() => setConfirm("block")}>
          <Ban className="text-base" aria-hidden="true" />
          {t("community.action.block")}
        </DropdownItem>
        <DropdownItem className={cn(MENU_ITEM_CLASS, "text-danger")} onSelect={() => setReporting(true)}>
          <Flag className="text-base" aria-hidden="true" />
          {t("community.action.report")}
        </DropdownItem>
      </Dropdown>
      <ConfirmDialog
        open={confirm === "block"}
        title={t("community.confirm.blockTitle", { name })}
        description={t("community.confirm.blockDetail")}
        confirmLabel={t("community.action.block")}
        tone="danger"
        pending={actions.block.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={() =>
          actions.block.mutate(target, {
            onSuccess: () => {
              setConfirm(null);
              toast.success(t("community.toast.blocked", { name }));
            },
          })
        }
      />
      <ConfirmDialog
        open={confirm === "unfriend"}
        title={t("community.confirm.unfriendTitle", { name })}
        description={t("community.confirm.unfriendDetail")}
        confirmLabel={t("community.action.unfriend")}
        tone="danger"
        pending={actions.unfriend.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={() => actions.unfriend.mutate(target, { onSuccess: () => setConfirm(null) })}
      />
      <ReportDialog open={reporting} accountId={person.id} name={name} onClose={() => setReporting(false)} />
    </>
  );
}
