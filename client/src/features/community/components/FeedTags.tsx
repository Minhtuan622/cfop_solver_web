import { useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Hash } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTRPC } from "@/lib/trpc";
import { isImeKey } from "@/lib/imeKey";
import { cn } from "@/lib/utils";
import { communityTagHref } from "./FeedPost";
import type { FeedMention } from "@shared/feed";
import { useDebounced, useMentionDraft } from "./FeedMentions";

/** Đoạn "#chữ" ngay trước con trỏ, nếu người dùng đang gõ một hashtag. */
export function tagQueryAt(value: string, caret: number): { start: number; query: string } | null {
  const match = /(?:^|\s)#([\p{L}\p{M}\p{N}_]{1,40})$/u.exec(value.slice(0, caret));
  if (!match) return null;
  const query = match[1]!;
  return { start: caret - query.length - 1, query };
}

/** Thay "#chữ đang gõ" bằng "#hashtag " và trả về nội dung mới cùng chỗ đặt con trỏ. */
export function insertTag(value: string, start: number, caret: number, tag: string) {
  const rest = value.slice(caret);
  // Phía sau đã có khoảng trắng thì không thêm nữa, chỉ đưa con trỏ qua khoảng trắng đó.
  const spaced = /^\s/.test(rest);
  const token = spaced ? `#${tag}` : `#${tag} `;
  return { value: value.slice(0, start) + token + rest, caret: start + token.length + (spaced ? 1 : 0) };
}

type Field = HTMLTextAreaElement;
type TagCount = { tag: string; posts: number };

/** Ô viết bài biết gợi ý hashtag: theo dõi chữ "#" trước con trỏ và hỏi máy chủ hashtag đang dùng. */
export function useTagDraft(value: string, setValue: (next: string) => void) {
  const trpc = useTRPC();
  const ref = useRef<Field | null>(null);
  const [active, setActive] = useState<{ start: number; query: string } | null>(null);
  const [highlight, setHighlight] = useState(0);
  const term = useDebounced(active?.query ?? "", 200);
  const suggest = useQuery(trpc.feed.tagSuggest.queryOptions({ query: term }, { enabled: active !== null && term.length > 0, staleTime: 60_000 }));
  // Bỏ hashtag trùng đúng chữ đang gõ: chọn nó cũng chẳng thêm được gì.
  const tags: TagCount[] = active ? (suggest.data?.tags ?? []).filter(item => item.tag !== active.query.toLocaleLowerCase("vi")) : [];

  const track = (field: Field) => {
    setActive(tagQueryAt(field.value, field.selectionStart ?? field.value.length));
    setHighlight(0);
  };
  const pick = (tag: string) => {
    const field = ref.current;
    if (!field || !active) return;
    const next = insertTag(value, active.start, field.selectionStart ?? value.length, tag);
    setValue(next.value);
    setActive(null);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(next.caret, next.caret);
    });
  };
  return {
    ref,
    tags,
    highlight,
    open: active !== null && tags.length > 0,
    pick,
    fieldProps: {
      onChange: (event: ChangeEvent<Field>) => {
        setValue(event.target.value);
        track(event.target);
      },
      onClick: (event: { currentTarget: Field }) => track(event.currentTarget),
      onBlur: () => window.setTimeout(() => setActive(null), 150),
      onKeyDown: (event: KeyboardEvent<Field>) => {
        if (!active || !tags.length || isImeKey(event)) return;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          setHighlight(index => (index + (event.key === "ArrowDown" ? 1 : tags.length - 1)) % tags.length);
        } else if (event.key === "Enter" || event.key === "Tab") {
          event.preventDefault();
          pick(tags[Math.min(highlight, tags.length - 1)]!.tag);
        } else if (event.key === "Escape") {
          event.preventDefault();
          setActive(null);
        }
      },
    },
  };
}

/** Danh sách gợi ý hashtag, hiện ngay dưới ô viết bài. */
export function TagSuggestions({ draft, id }: { draft: ReturnType<typeof useTagDraft>; id: string }) {
  const { t } = useLanguage();
  if (!draft.open) return null;
  return (
    <ul
      id={id}
      role="listbox"
      aria-label={t("feed.tags.suggestions")}
      className="absolute left-0 top-full z-30 m-0 mt-1 flex max-h-64 w-full max-w-72 list-none flex-col overflow-y-auto rounded-2xl bg-menu p-1.5"
    >
      {draft.tags.map((item, index) => (
        <li key={item.tag} role="option" aria-selected={index === draft.highlight}>
          <button
            type="button"
            className={cn(
              "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-menu-hover",
              index === draft.highlight && "bg-menu-hover",
            )}
            onMouseDown={event => event.preventDefault()}
            onClick={() => draft.pick(item.tag)}
          >
            <Hash className="shrink-0 text-base text-muted" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{item.tag}</span>
            <span className="shrink-0 text-xs text-muted">{t("feed.tags.posts", { count: item.posts })}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * Hashtag được dùng nhiều nhất tuần này. "column" là thẻ ở cột phải trên máy tính,
 * "row" là một hàng chữ cuộn ngang đặt trên bảng tin Khám phá.
 */
export function TrendingTags({ layout = "column", className, limit }: { layout?: "column" | "row"; className?: string; limit?: number }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const trending = useQuery(trpc.feed.trendingTags.queryOptions(undefined, { staleTime: 5 * 60_000 }));
  const tags = (trending.data?.tags ?? []).slice(0, limit);
  if (!tags.length) return null;
  if (layout === "row") {
    return (
      <section aria-label={t("feed.tags.trending")} className={cn("@container", className)}>
        {/* Chữ rất lớn trên máy hẹp: hàng cuộn ngang không còn thấy được hashtag nào, nên xuống dòng. */}
        <div className="flex items-center gap-x-4 overflow-x-auto pb-1 [scrollbar-width:none] @max-[16rem]:flex-wrap @max-[16rem]:gap-y-1">
          <span className="shrink-0 text-sm font-semibold text-ink">{t("feed.tags.trending")}</span>
          {tags.map(item => (
            <Link key={item.tag} href={communityTagHref(item.tag)} className="shrink-0 text-sm font-semibold text-primary hover:underline">
              {`#${item.tag}`}
            </Link>
          ))}
        </div>
      </section>
    );
  }
  return (
    <section aria-labelledby="feed-trending-tags" className={cn("flex flex-col gap-3 rounded-card bg-surface p-4 sm:p-5", className)}>
      <h2 id="feed-trending-tags" className="m-0 text-base font-semibold text-ink">{t("feed.tags.trending")}</h2>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {tags.map(item => (
          <li key={item.tag} className="flex items-baseline justify-between gap-3">
            <Link href={communityTagHref(item.tag)} className="min-w-0 truncate text-sm font-semibold text-primary hover:underline">
              {`#${item.tag}`}
            </Link>
            <span className="shrink-0 text-xs text-muted">{t("feed.tags.posts", { count: item.posts })}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * Ô viết bài vừa gợi ý hashtag vừa nhắc tên được: một nội dung chung, hai danh sách gợi ý.
 * Gõ "@" thì hiện người để nhắc, gõ "#" thì hiện hashtag.
 */
export function usePostDraft(initial = "", initialMentions: readonly FeedMention[] = []) {
  const mention = useMentionDraft(initial, initialMentions);
  const tags = useTagDraft(mention.value, mention.setText);
  const setRef = (node: Field | null) => {
    mention.ref.current = node;
    tags.ref.current = node;
  };
  return {
    mention,
    tags,
    text: mention.value,
    reset: mention.reset,
    fieldProps: {
      ref: setRef,
      value: mention.value,
      onChange: (event: ChangeEvent<Field>) => {
        mention.fieldProps.onChange(event);
        tags.fieldProps.onChange(event);
      },
      onClick: (event: { currentTarget: Field }) => {
        mention.fieldProps.onClick(event);
        tags.fieldProps.onClick(event);
      },
      onBlur: () => {
        mention.fieldProps.onBlur();
        tags.fieldProps.onBlur();
      },
      onKeyDown: (event: KeyboardEvent<Field>) => {
        if (!mention.handleKey(event)) tags.fieldProps.onKeyDown(event);
      },
    },
  };
}

const DRAFT_PREFIX = "cfop-feed-draft:";

/** Bài đang viết dở đã giữ trong máy, theo tài khoản và nơi viết (trang cá nhân hay từng nhóm). */
export function readPostDraft(key: string): { text: string; mentions: FeedMention[] } {
  try {
    const raw = JSON.parse(localStorage.getItem(DRAFT_PREFIX + key) ?? "null") as { text?: unknown; mentions?: unknown } | null;
    if (!raw || typeof raw.text !== "string") return { text: "", mentions: [] };
    const mentions = Array.isArray(raw.mentions)
      ? raw.mentions.filter((item): item is FeedMention => typeof item?.id === "number" && typeof item?.name === "string")
      : [];
    return { text: raw.text.slice(0, 500), mentions };
  } catch {
    return { text: "", mentions: [] };
  }
}

export function writePostDraft(key: string, text: string, mentions: readonly FeedMention[]) {
  try {
    if (text.trim()) localStorage.setItem(DRAFT_PREFIX + key, JSON.stringify({ text, mentions }));
    else localStorage.removeItem(DRAFT_PREFIX + key);
  } catch {
    // Trình duyệt chặn bộ nhớ (chế độ ẩn danh) thì thôi không giữ bản nháp.
  }
}
