import type { ReactNode } from "react";
import { Link } from "wouter";
import { PersonAvatar, communityProfileHref } from "@/features/community";

export type AwardPersonData = { accountId: number; displayName: string; avatarUrl: string | null };

/** Một người trong giải: ảnh, tên (bấm mở trang cá nhân), dòng phụ và nút bên phải nếu có. */
export function AwardPerson({ person, detail, action }: { person: AwardPersonData; detail?: ReactNode; action?: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <Link href={communityProfileHref(person.accountId)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl">
        <PersonAvatar name={person.displayName} url={person.avatarUrl} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-ink">{person.displayName}</span>
          {detail ? <span className="block break-words text-xs tabular-nums text-muted">{detail}</span> : null}
        </span>
      </Link>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </li>
  );
}
