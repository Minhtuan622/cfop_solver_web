import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Bookmark, MessageCircle, Users, UsersRound } from "@/components/ui/Icon";
import { EmptyState } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { requestSignIn } from "@/lib/signInRequest";

export type SignInPurpose = "friends" | "groups" | "messages" | "saved" | "ranking" | "groupChat";

const ICON: Record<SignInPurpose, ReactNode> = {
  friends: <Users />,
  groups: <UsersRound />,
  messages: <MessageCircle />,
  saved: <Bookmark />,
  ranking: <UsersRound />,
  groupChat: <MessageCircle />,
};

/** Lời mời đăng nhập nói đúng việc người dùng định làm ở mục đang mở. Đăng nhập xong vẫn ở nguyên trang này. */
export function SignInPrompt({ purpose }: { purpose: SignInPurpose }) {
  const { t } = useLanguage();
  return (
    <EmptyState
      icon={ICON[purpose]}
      title={t(`community.signIn.${purpose}.title`)}
      description={t(`community.signIn.${purpose}.detail`)}
      action={
        <Button type="button" variant="primary" onClick={requestSignIn}>
          {t("community.signIn.action")}
        </Button>
      }
    />
  );
}
