import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { FEED_POLL_MAX_OPTIONS, FEED_POLL_MIN_OPTIONS, FEED_POLL_OPTION_MAX } from "@shared/feed";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { BarChart3, Check, Plus, X } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/StudioButtons";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { requestSignIn } from "@/lib/signInRequest";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";

export type FeedPollView = {
  options: { id: number; label: string; votes: number }[];
  totalVotes: number;
  myOptionId: number | null;
};

/** Lựa chọn còn trống bị bỏ khi đăng; đủ 2 lựa chọn khác nhau mới đăng được. */
export function pollPayload(options: string[] | null) {
  if (!options) return null;
  return options.map(option => option.trim()).filter(Boolean);
}

export function pollReady(options: string[] | null) {
  const labels = pollPayload(options);
  if (!labels) return true;
  return labels.length >= FEED_POLL_MIN_OPTIONS && new Set(labels.map(label => label.toLocaleLowerCase("vi"))).size === labels.length;
}

/** Nút bật, tắt bình chọn trong ô viết bài. */
export function PollToggle({ active, disabled, onToggle }: { active: boolean; disabled?: boolean; onToggle: () => void }) {
  const { t } = useLanguage();
  return (
    <Button type="button" variant="ghost" size="sm" aria-pressed={active} disabled={disabled} onClick={onToggle} title={t(active ? "feed.poll.remove" : "feed.poll.add")}>
      <BarChart3 className="text-base" aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">{t(active ? "feed.poll.remove" : "feed.poll.add")}</span>
    </Button>
  );
}

/** Các ô nhập lựa chọn của bình chọn đang soạn. */
export function PollDraftEditor({ id, options, onChange, onRemove, disabled }: { id: string; options: string[]; onChange: (next: string[]) => void; onRemove?: () => void; disabled?: boolean }) {
  const { t } = useLanguage();
  return (
    <fieldset className="m-0 flex flex-col gap-2 rounded-xl bg-surface-2 p-3">
      <legend className="sr-only">{t("feed.poll.label")}</legend>
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 min-w-0 text-xs text-muted">{t("feed.poll.needQuestion")}</p>
        {onRemove ? (
          <Button type="button" variant="link" size="plain" className="shrink-0 text-xs coarse:min-h-11" disabled={disabled} onClick={onRemove}>
            {t("feed.poll.remove")}
          </Button>
        ) : null}
      </div>
      {options.map((option, index) => (
        <div key={index} className="flex items-center gap-2">
          <Input
            id={`${id}-${index}`}
            aria-label={t("feed.poll.option", { n: index + 1 })}
            placeholder={t("feed.poll.option", { n: index + 1 })}
            maxLength={FEED_POLL_OPTION_MAX}
            value={option}
            disabled={disabled}
            onChange={event => onChange(options.map((item, at) => (at === index ? event.target.value : item)))}
          />
          {options.length > FEED_POLL_MIN_OPTIONS ? (
            <IconButton
              type="button"
              label={t("feed.poll.removeOption", { n: index + 1 })}
              icon={<X className="text-sm" aria-hidden="true" />}
              className="size-9 shrink-0"
              disabled={disabled}
              onClick={() => onChange(options.filter((_, at) => at !== index))}
            />
          ) : null}
        </div>
      ))}
      {options.length < FEED_POLL_MAX_OPTIONS ? (
        <Button type="button" variant="link" size="plain" className="self-start text-sm" disabled={disabled} onClick={() => onChange([...options, ""])}>
          <Plus className="text-sm" aria-hidden="true" />
          {t("feed.poll.addOption")}
        </Button>
      ) : null}
    </fieldset>
  );
}

/**
 * Bình chọn trong bài. Chưa chọn thì mỗi lựa chọn là một nút; chọn rồi thì hiện phần trăm,
 * bấm lựa chọn khác để đổi, bấm lại lựa chọn của mình để bỏ.
 */
export function FeedPollBlock({ postId, poll: initial, signedIn }: { postId: number; poll: FeedPollView; signedIn: boolean }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [poll, setPoll] = useState(initial);
  const [lastInitial, setLastInitial] = useState(initial);
  if (initial !== lastInitial) {
    // Bảng tin tải lại thì lấy số mới.
    setLastInitial(initial);
    setPoll(initial);
  }
  const vote = useMutation(trpc.feed.vote.mutationOptions({
    onSuccess: result => { if (result.poll) setPoll(result.poll); },
    onError: error => toast.error(errorMessage(error, t)),
  }));
  const voted = poll.myOptionId !== null;
  return (
    <div className="flex flex-col gap-2" role="group" aria-label={t("feed.poll.label")}>
      {poll.options.map(option => {
        const mine = option.id === poll.myOptionId;
        const percent = poll.totalVotes ? Math.round((option.votes / poll.totalVotes) * 100) : 0;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={mine}
            disabled={vote.isPending}
            onClick={() => (signedIn ? vote.mutate({ postId, optionId: mine ? null : option.id }) : requestSignIn())}
            className={cn(
              "relative flex min-h-11 w-full flex-wrap items-center gap-2 overflow-hidden rounded-xl bg-surface-2 px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-menu-hover disabled:cursor-wait",
              mine && "font-semibold",
            )}
          >
            {voted ? (
              <span
                aria-hidden="true"
                className={cn("absolute inset-y-0 left-0 transition-[width]", mine ? "bg-primary-soft" : "bg-ink/5")}
                style={{ width: `${percent}%` }}
              />
            ) : null}
            <span className="relative flex min-w-0 flex-1 basis-24 items-center gap-2">
              {mine ? <Check className="shrink-0 text-primary" aria-hidden="true" /> : null}
              <span className="min-w-0 wrap-anywhere">{option.label}</span>
            </span>
            {voted ? <span className="relative ml-auto shrink-0 tabular-nums text-muted">{percent}%</span> : null}
          </button>
        );
      })}
      <p className="m-0 text-xs text-muted">
        {t("feed.poll.votes", { count: poll.totalVotes })}
        {voted ? ` · ${t("feed.poll.unvoteHint")}` : ""}
      </p>
    </div>
  );
}
