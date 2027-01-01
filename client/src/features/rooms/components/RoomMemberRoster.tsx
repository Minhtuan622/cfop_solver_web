import { PendingButton } from "@/components/ui/StudioUI";
import { StatusFeedback } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import type { RemovalTarget, RoomMember } from "../lib/roomTypes";
import { Button } from "@/components/ui/Button";

type Props = {
  members: RoomMember[];
  onlineSpectators: RoomMember[];
  host: boolean;
  moderator: boolean;
  grant: (accountId: number) => void;
  revoke: (accountId: number) => void;
  remove: (member: RemovalTarget) => void;
  notice: string | null;
  moderationPending: boolean;
  viewerId?: number;
  removePlayer?: (member: RemovalTarget) => void;
};

export function RoomMemberRoster({
  members,
  onlineSpectators,
  host,
  moderator,
  grant,
  revoke,
  remove,
  notice,
  moderationPending,
  viewerId,
  removePlayer,
}: Props) {
  const { t } = useLanguage();
  const roleLabel = (role: RoomMember["role"]) =>
    role === "player"
      ? t("rooms.member.role.player")
      : role === "moderator"
        ? t("rooms.member.role.moderator")
        : t("rooms.member.role.spectator");
  return (
    <>
      <div className="bg-transparent">
        {members.map(member => (
          <div
            key={member.accountId}
            className="block px-4 py-3 text-sm px-0 flex flex-wrap justify-between items-center gap-2"
          >
            <span>
              {member.displayName}
              <small className="block text-muted">
                {roleLabel(member.role)}
              </small>
            </span>
            <span className="flex gap-1">
              {removePlayer && member.role === "player" && member.accountId !== viewerId ? (
                <Button variant="danger" size="sm" type="button" onClick={() => removePlayer(member)}>
                  {t("rooms.guest.remove")}
                </Button>
              ) : null}
              {host && member.role === "spectator" ? (
                <PendingButton
                  type="button"
                  variant="outline" size="xs"
                  pending={moderationPending}
                  onClick={() => grant(member.accountId)}
                >
                  {t("rooms.member.grantModerator")}
                </PendingButton>
              ) : null}
              {host && member.role === "moderator" ? (
                <PendingButton
                  type="button"
                  variant="secondary" size="sm"
                  pending={moderationPending}
                  onClick={() => revoke(member.accountId)}
                >
                  {t("rooms.member.revokeModerator")}
                </PendingButton>
              ) : null}
              {(host || moderator) && member.role === "spectator" ? (
                <Button
                  variant="danger"
                  size="sm"
                  type="button"

                  onClick={() => remove(member)}
                >
                  {t("rooms.member.remove")}
                </Button>
              ) : null}
            </span>
          </div>
        ))}
      </div>
      <h3 className="text-sm font-semibold tracking-tight mt-6 mb-2">
        {t("rooms.member.watching", { count: onlineSpectators.length })}
      </h3>
      {onlineSpectators.length ? (
        <ol className="overflow-hidden rounded-panel bg-surface list-decimal pl-6">
          {onlineSpectators.map(member => (
            <li
              key={member.accountId}
              className="block px-4 py-3 text-sm flex justify-between"
            >
              <span>{member.displayName}</span>
              <small className="text-muted">{roleLabel(member.role)}</small>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted text-sm mb-0">
          {t("rooms.member.noWatchers")}
        </p>
      )}
      {notice ? (
        <StatusFeedback tone="warning" className="mt-4 mb-0">
          {notice}
        </StatusFeedback>
      ) : null}
    </>
  );
}
