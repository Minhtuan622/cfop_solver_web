import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import type { FeedMention } from "@shared/feed";
import { FEED_MENTIONS_MAX, mentionsInText, splitMentions } from "@shared/feed";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTRPC } from "@/lib/trpc";
import { isImeKey } from "@/lib/imeKey";
import { cn } from "@/lib/utils";
import { PersonAvatar } from "./PersonAvatar";

/** Đoạn "@chữ" ngay trước con trỏ, nếu người dùng đang gõ để nhắc tên ai đó. */
export function mentionQueryAt(value: string, caret: number): { start: number; query: string } | null {
  const before = value.slice(0, caret);
  const start = before.lastIndexOf("@");
  if (start < 0 || (start > 0 && !/\s/.test(before[start - 1]!))) return null;
  const query = before.slice(start + 1);
  // Tên có thể có dấu cách nhưng hiếm khi quá ba chữ; xuống dòng là đã thôi gõ tên.
  if (query.length > 30 || query.includes("\n") || query.split(" ").length > 3) return null;
  return { start, query };
}

/** Thay "@chữ đang gõ" bằng "@Tên " và trả về nội dung mới cùng chỗ đặt con trỏ. */
export function insertMention(value: string, start: number, caret: number, name: string) {
  const token = `@${name} `;
  return { value: value.slice(0, start) + token + value.slice(caret), caret: start + token.length };
}

export function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

type Person = { id: number; displayName: string; avatarUrl: string | null };
type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * Nơi lấy gợi ý: bình luận gợi ý bạn bè và người mình theo dõi, chat nhóm gợi ý thành viên nhóm.
 * conversationId rỗng là ô chat không nhắc tên được (chat hai người).
 */
export type MentionSource = { kind: "feed" } | { kind: "chat"; conversationId: number | null };

/** Ô bình luận hay ô chat biết nhắc tên: theo dõi chữ "@" và giữ danh sách người đã chọn. */
export function useMentionDraft(initial = "", initialMentions: readonly FeedMention[] = [], source: MentionSource = { kind: "feed" }) {
  const trpc = useTRPC();
  const ref = useRef<Field | null>(null);
  const [value, setValue] = useState(initial);
  const [mentions, setMentions] = useState<FeedMention[]>([...initialMentions]);
  const [active, setActive] = useState<{ start: number; query: string } | null>(null);
  const [highlight, setHighlight] = useState(0);
  const term = useDebounced(active?.query.trim() ?? "", 200);
  const chatId = source.kind === "chat" ? source.conversationId : null;
  const feedCandidates = useQuery(trpc.feed.mentionCandidates.queryOptions(
    { query: term },
    { enabled: source.kind === "feed" && active !== null, staleTime: 60_000 },
  ));
  const chatCandidates = useQuery(trpc.chat.mentionCandidates.queryOptions(
    { conversationId: chatId ?? 0, query: term },
    { enabled: chatId !== null && active !== null, staleTime: 60_000 },
  ));
  const candidates = source.kind === "feed" ? feedCandidates : chatCandidates;
  const people: Person[] = active ? (candidates.data?.people ?? []) : [];
  const full = mentions.length >= FEED_MENTIONS_MAX || (source.kind === "chat" && chatId === null);

  const track = (field: Field) => {
    setActive(full ? null : mentionQueryAt(field.value, field.selectionStart ?? field.value.length));
    setHighlight(0);
  };

  const pick = (person: Person) => {
    const field = ref.current;
    if (!field || !active) return;
    const next = insertMention(value, active.start, field.selectionStart ?? value.length, person.displayName);
    setValue(next.value);
    setMentions(list => (list.some(item => item.id === person.id) ? list : [...list, { id: person.id, name: person.displayName }]));
    setActive(null);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(next.caret, next.caret);
    });
  };

  return {
    ref,
    value,
    /** Đặt thẳng nội dung (vd khi chọn một hashtag gợi ý), giữ nguyên những người đã nhắc. */
    setText: setValue,
    active: active !== null && people.length > 0,
    people,
    highlight,
    pick,
    /** id của những người còn "@Tên" trong nội dung, để gửi lên máy chủ. */
    mentionIds: () => mentionsInText(value, mentions).map(mention => mention.id),
    /** Những người còn "@Tên" trong nội dung, kèm tên, để lưu bản nháp. */
    mentionList: () => mentionsInText(value, mentions),
    reset: () => {
      setValue("");
      setMentions([]);
      setActive(null);
    },
    /** Nạp sẵn một nội dung cùng những người đã nhắc trong đó, vd khi sửa một tin đã gửi. */
    load: (text: string, people: readonly FeedMention[]) => {
      setValue(text);
      setMentions([...people]);
      setActive(null);
    },
    fieldProps: {
      value,
      onChange: (event: ChangeEvent<Field>) => {
        setValue(event.target.value);
        track(event.target);
      },
      onClick: (event: { currentTarget: Field }) => track(event.currentTarget),
      onBlur: () => window.setTimeout(() => setActive(null), 150),
    },
    /** Mũi tên chọn người, Enter hoặc Tab nhắc tên, Esc đóng. Trả về true nếu phím đã được dùng. */
    handleKey: (event: KeyboardEvent<Field>) => {
      if (!active || !people.length || isImeKey(event)) return false;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setHighlight(index => (index + (event.key === "ArrowDown" ? 1 : people.length - 1)) % people.length);
        return true;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        pick(people[Math.min(highlight, people.length - 1)]!);
        return true;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setActive(null);
        return true;
      }
      return false;
    },
  };
}

/** Danh sách gợi ý hiện ngay trên ô bình luận khi gõ "@". */
export function MentionSuggestions({ draft, id }: { draft: ReturnType<typeof useMentionDraft>; id: string }) {
  const { t } = useLanguage();
  if (!draft.active) return null;
  return (
    <ul
      id={id}
      role="listbox"
      aria-label={t("feed.mention.suggestions")}
      className="absolute bottom-full left-0 z-30 m-0 mb-1 flex max-h-64 w-full max-w-72 list-none flex-col overflow-y-auto rounded-2xl bg-menu p-1.5"
    >
      {draft.people.map((person, index) => (
        <li key={person.id} role="option" aria-selected={index === draft.highlight}>
          <button
            type="button"
            className={cn(
              "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-menu-hover",
              index === draft.highlight && "bg-menu-hover",
            )}
            onMouseDown={event => event.preventDefault()}
            onClick={() => draft.pick(person)}
          >
            <PersonAvatar name={person.displayName} url={person.avatarUrl} size="xs" />
            <span className="truncate">{person.displayName}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Nội dung bình luận, tên được nhắc thành liên kết tới trang của người đó. */
export function MentionText({ text, mentions }: { text: string; mentions: readonly FeedMention[] }) {
  return (
    <>
      {splitMentions(text, mentions).map((part, index) =>
        "mention" in part ? (
          <Link key={index} href={`/community/u/${part.mention.id}`} className="font-semibold text-primary hover:underline">
            {part.text}
          </Link>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}
