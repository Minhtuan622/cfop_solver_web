import type { ReactNode } from "react";
import { Link } from "wouter";
import { Lock } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import type { SocialPerson } from "../lib/useSocialActions";
import { PersonAvatar } from "./PersonAvatar";

export function communityProfileHref(accountId: number) {
  return `/community/u/${accountId}`;
}

/** Một dòng người dùng: ảnh, tên (bấm vào mở trang cá nhân), dòng phụ và các nút bên phải. */
export function PersonRow({
  person,
  detail,
  actions,
}: {
  person: SocialPerson;
  detail?: ReactNode;
  actions?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
      <Link href={communityProfileHref(person.id)} className="flex min-w-[min(100%,11rem)] flex-1 items-center gap-3 rounded-xl">
        <PersonAvatar name={person.displayName} url={person.avatarUrl} />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
            <span className="truncate">{person.displayName}</span>
            {person.isPrivate ? <Lock className="text-xs text-muted" aria-label={t("community.privateBadge")} /> : null}
          </span>
          {detail || person.wcaId ? (
            <span className="block truncate text-xs text-muted">{detail ?? person.wcaId}</span>
          ) : null}
        </span>
      </Link>
      {actions ? <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1.5">{actions}</div> : null}
    </li>
  );
}
