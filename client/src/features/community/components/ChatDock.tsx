import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Minus, X } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { closeChat, dockChat, minimizeChat, openChat, setChatDockAvailable, useChatDock, CHAT_DOCK_MAX_OPEN } from "../lib/chatDock";
import { chatPollInterval, useChatEvents } from "../lib/useChatEvents";
import { ChatMuteMenu, ChatThread, communityChatHref } from "./Chat";
import { communityGroupHref, GroupAvatar } from "./Groups";
import { PersonAvatar } from "./PersonAvatar";
import { communityProfileHref } from "./PersonRow";

type Conversation = {
  id: number;
  kind: "direct" | "group";
  groupName: string | null;
  person: { id: number; displayName: string; avatarUrl: string } | null;
  lastMessage: { content: string; createdAt: Date | string; mine: boolean } | null;
  unread: number;
  muted: boolean;
};

function conversationTitle(item: Pick<Conversation, "kind" | "groupName" | "person">) {
  return item.kind === "group" ? item.groupName ?? "" : item.person?.displayName ?? "";
}

function useAccount() {
  const trpc = useTRPC();
  return useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 60_000, retry: false }));
}

/** Cuộc trò chuyện đang mở toàn trang (/community/chat/:id) thì không cần cửa sổ nổi trùng. */
function useOpenPageConversation() {
  const [location] = useLocation();
  const match = /^\/community\/chat\/(\d+)/.exec(location);
  return match ? Number(match[1]) : null;
}

/** Một cửa sổ chat mở to: đầu cửa sổ (ai, nút thu nhỏ, đóng) và luồng tin. */
function DockPanel({ conversationId, live }: { conversationId: number; live: boolean }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const thread = useQuery(trpc.chat.thread.queryOptions({ conversationId }, { refetchInterval: chatPollInterval(live), retry: false }));
  const info = thread.data;
  const title = info?.person?.displayName ?? info?.group?.name ?? "";
  const href = info?.person ? communityProfileHref(info.person.id) : info?.group ? communityGroupHref(info.group.id) : communityChatHref(conversationId);

  return (
    <section
      aria-label={title ? t("chat.dock.window", { name: title }) : t("chat.menu.label")}
      className="pointer-events-auto flex h-[28rem] max-h-[calc(100dvh-6rem)] w-80 flex-col overflow-hidden rounded-t-2xl bg-surface"
    >
      <header className="flex items-center gap-1 bg-primary py-1.5 pl-2 pr-1 text-on-primary">
        <Link href={href} className="flex min-w-0 flex-1 items-center gap-2 rounded-xl p-1 hover:bg-on-primary/10">
          {info?.group ? <GroupAvatar name={title} size="xs" /> : <PersonAvatar name={title} url={info?.person?.avatarUrl} size="xs" />}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{title || t("community.loading")}</span>
            {info?.group ? <span className="block text-xs opacity-80">{t("chat.thread.members", { count: info.group.memberCount })}</span> : null}
          </span>
        </Link>
        {info ? <ChatMuteMenu conversationId={conversationId} muted={info.muted} mutedUntil={info.mutedUntil} onPrimary /> : null}
        <button
          type="button"
          onClick={() => minimizeChat(conversationId)}
          className="grid size-8 place-items-center rounded-full opacity-85 hover:bg-on-primary/15 hover:opacity-100"
          aria-label={t("chat.dock.minimize")}
          title={t("chat.dock.minimize")}
        >
          <Minus aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => closeChat(conversationId)}
          className="grid size-8 place-items-center rounded-full opacity-85 hover:bg-on-primary/15 hover:opacity-100"
          aria-label={t("chat.dock.close")}
          title={t("chat.dock.close")}
        >
          <X aria-hidden="true" />
        </button>
      </header>
      <div className="min-h-0 flex-1">
        <ChatThread conversationId={conversationId} live={live} popup />
      </div>
    </section>
  );
}

/** Cuộc trò chuyện thu nhỏ: ảnh đại diện tròn ở mép phải, chấm số tin chưa xem, rê chuột hiện nút đóng. */
function DockHead({ conversationId, conversation }: { conversationId: number; conversation: Conversation | undefined }) {
  const { t } = useLanguage();
  const title = conversation ? conversationTitle(conversation) : "";
  const unread = conversation?.muted ? 0 : conversation?.unread ?? 0;
  return (
    <div className="group pointer-events-auto relative">
      <button
        type="button"
        onClick={() => openChat(conversationId)}
        className="block rounded-full bg-primary p-0.5 focus-visible:ring-4 focus-visible:ring-primary/30"
        aria-label={t("chat.dock.expand", { name: title })}
        title={title}
      >
        {conversation?.kind === "group" ? (
          <GroupAvatar name={title} size="md" />
        ) : (
          <PersonAvatar name={title} url={conversation?.person?.avatarUrl} size="md" />
        )}
      </button>
      {unread > 0 ? (
        <span aria-hidden="true" className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-semibold leading-5 text-on-danger">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
      <button
        type="button"
        onClick={() => closeChat(conversationId)}
        className="absolute -left-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-ink text-xs text-canvas opacity-0 transition-opacity hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
        aria-label={t("chat.dock.closeNamed", { name: title })}
      >
        <X aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Dock chat nổi ở góc dưới bên phải màn hình máy tính, giữ nguyên khi chuyển trang. Tin nhắn riêng mới
 * tới thì tự bật cửa sổ (đủ cửa sổ rồi thì thêm ảnh đại diện thu nhỏ), như Facebook.
 */
export function ChatDock() {
  const trpc = useTRPC();
  const account = useAccount();
  const signedIn = Boolean(account.data);
  const live = useChatEvents(signedIn);
  const dock = useChatDock();
  const pageConversation = useOpenPageConversation();
  const conversations = useQuery(trpc.chat.conversations.queryOptions(undefined, { enabled: signedIn, refetchInterval: chatPollInterval(live), staleTime: 5_000 }));
  const seen = useRef<Map<number, number> | null>(null);

  useEffect(() => {
    setChatDockAvailable(signedIn);
    return () => setChatDockAvailable(false);
  }, [signedIn]);

  // Tin nhắn riêng mới (không phải mình gửi) tới sau khi trang đã mở thì bật cửa sổ cho cuộc đó, trừ cuộc đã tắt thông báo.
  useEffect(() => {
    const list = conversations.data;
    if (!list) return;
    const stamp = (item: Conversation) => (item.lastMessage ? new Date(item.lastMessage.createdAt).getTime() : 0);
    if (!seen.current) {
      seen.current = new Map(list.map(item => [item.id, stamp(item)]));
      return;
    }
    for (const item of list) {
      const at = stamp(item);
      const before = seen.current.get(item.id) ?? 0;
      seen.current.set(item.id, at);
      if (at <= before || !item.lastMessage || item.lastMessage.mine || item.unread <= 0 || item.muted) continue;
      if (item.kind !== "direct" || item.id === pageConversation) continue;
      const openCount = dock.windows.filter(entry => !entry.minimized).length;
      if (dock.windows.some(entry => entry.conversationId === item.id)) continue;
      if (openCount < CHAT_DOCK_MAX_OPEN) openChat(item.id);
      else dockChat(item.id);
    }
  }, [conversations.data, dock.windows, pageConversation]);

  if (!signedIn) return null;
  const windows = dock.windows.filter(entry => entry.conversationId !== pageConversation);
  if (!windows.length) return null;
  const byId = new Map((conversations.data ?? []).map(item => [item.id, item as Conversation]));
  const open = windows.filter(entry => !entry.minimized);
  const heads = windows.filter(entry => entry.minimized);

  return (
    <div data-chat-dock className="pointer-events-none fixed bottom-0 right-4 z-30 flex items-end gap-3">
      {open.map(entry => (
        <DockPanel key={entry.conversationId} conversationId={entry.conversationId} live={live} />
      ))}
      {heads.length ? (
        <div className="mb-4 flex flex-col-reverse gap-2.5">
          {heads.map(entry => (
            <DockHead key={entry.conversationId} conversationId={entry.conversationId} conversation={byId.get(entry.conversationId)} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
