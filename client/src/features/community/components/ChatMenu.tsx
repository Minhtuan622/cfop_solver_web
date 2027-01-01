import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS, MENU_LABEL_CLASS } from "@/components/ui/Dropdown";
import { BellOff, MessageCircle } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTRPC } from "@/lib/trpc";
import { useFeaturesOff } from "@/lib/siteFeatures";
import { cn } from "@/lib/utils";
import { openChat, useChatDock } from "../lib/chatDock";
import { feedRelativeTime } from "../lib/feedFormat";
import { CHAT_POLL_LIVE_MS } from "../lib/useChatEvents";
import { PersonAvatar } from "./PersonAvatar";

export const CHAT_MESSAGES_HREF = "/community/messages";
/** Navbar chỉ cần biết sơ số chưa xem; luồng sự kiện của dock tải lại ngay khi có tin. */
const MENU_POLL_MS = 20_000;

/**
 * Nút Tin nhắn trên navbar, cạnh chuông: số cuộc trò chuyện chưa xem và danh sách ngắn các cuộc gần nhất.
 * Chọn một cuộc thì mở cửa sổ chat nổi ở góc dưới (khi dock đang hiện) hoặc sang trang chat.
 * File này giữ nhẹ (không kéo Chat hay Groups) vì navbar tải trên mọi trang.
 */
export function ChatMenuButton({ side, align }: { side?: "top" | "right" | "bottom" | "left"; align?: "start" | "end" } = {}) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const [, setLocation] = useLocation();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 60_000, retry: false }));
  const signedIn = Boolean(account.data);
  const dock = useChatDock();
  const unread = useQuery(trpc.chat.unreadCount.queryOptions(undefined, { enabled: signedIn, refetchInterval: MENU_POLL_MS, staleTime: 5_000 }));
  const list = useQuery(trpc.chat.conversations.queryOptions(undefined, { enabled: signedIn, refetchInterval: CHAT_POLL_LIVE_MS, staleTime: 5_000 }));
  if (!signedIn) return null;

  const count = unread.data ?? 0;
  const items = (list.data ?? []).slice(0, 8);
  const open = (id: number) => (dock.available ? openChat(id) : setLocation(`/community/chat/${id}`));
  return (
    <Dropdown
      id="cfop-chat-menu"
      side={side}
      align={align}
      label={count > 0 ? t("chat.menu.labelUnread", { count }) : t("chat.menu.label")}
      title={t("chat.menu.label")}
      menuLabel={t("chat.menu.label")}
      menuClassName="max-h-[70dvh] w-96 max-w-[calc(100vw-1rem)]"
      buttonClassName="relative bg-transparent px-2 hover:bg-surface-3"
      showChevron={false}
      openOnHover={false}
      button={
        <>
          <MessageCircle className="text-base" />
          {count > 0 ? (
            <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-xs font-semibold leading-4 text-on-danger">
              {count > 9 ? "9+" : count}
            </span>
          ) : null}
        </>
      }
    >
      <div className={MENU_LABEL_CLASS}>{t("chat.menu.label")}</div>
      {list.isPending ? <p className="px-3 py-2 text-sm text-muted">{t(list.isPaused ? "common.offlineTitle" : "community.loading")}</p> : null}
      {list.data && !items.length ? <p className="px-3 py-2 text-sm text-muted">{t("chat.list.emptyTitle")}</p> : null}
      {items.map(item => {
        const title = item.kind === "group" ? item.groupName ?? "" : item.person?.displayName ?? "";
        const isUnread = item.unread > 0 && !item.muted;
        const last = item.lastMessage;
        const text = last ? last.content || (last.hasImage ? t("chat.list.photo") : "") : "";
        const preview = !last ? ""
          : last.hidden ? t("chat.message.hidden")
            : last.recalled ? t(last.mine ? "chat.message.recalledMine" : "chat.message.recalled")
              : last.mine ? t("chat.list.mine", { text }) : text;
        return (
          <DropdownItem key={item.id} className={cn(MENU_ITEM_CLASS, "gap-3")} onSelect={() => open(item.id)}>
            <PersonAvatar
              name={title}
              url={item.kind === "group" ? null : item.person?.avatarUrl}
              className={item.kind === "group" ? "rounded-xl bg-primary-soft text-primary" : undefined}
            />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex items-baseline gap-2">
                <span className={cn("truncate text-sm text-ink", isUnread ? "font-bold" : "font-semibold")}>{title}</span>
                {item.muted ? <BellOff className="shrink-0 text-xs text-muted" aria-label={t("chat.mute.badge")} /> : null}
                {item.lastMessage ? (
                  <span className="ml-auto shrink-0 text-xs text-muted">{feedRelativeTime(item.lastMessage.createdAt, language)}</span>
                ) : null}
              </span>
              <span className={cn("truncate text-sm", isUnread ? "font-semibold text-ink" : "text-muted")}>{preview}</span>
            </span>
            {isUnread ? <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-primary" /> : null}
          </DropdownItem>
        );
      })}
      <DropdownItem asChild>
        <Link href={CHAT_MESSAGES_HREF} className={cn(MENU_ITEM_CLASS, "mt-1 justify-center font-semibold text-primary")}>
          {t("chat.menu.all")}
        </Link>
      </DropdownItem>
    </Dropdown>
  );
}

/** Số tin chưa đọc cho thanh dưới trên điện thoại (chỉ khi đã đăng nhập), vì ở đó không có nút tin nhắn trên đầu trang. */
export function useChatUnreadCount() {
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 60_000, retry: false }));
  const on = !useFeaturesOff().has("chat");
  const unread = useQuery(trpc.chat.unreadCount.queryOptions(undefined, { enabled: on && Boolean(account.data), refetchInterval: MENU_POLL_MS, staleTime: 5_000 }));
  return on && account.data ? unread.data ?? 0 : 0;
}
