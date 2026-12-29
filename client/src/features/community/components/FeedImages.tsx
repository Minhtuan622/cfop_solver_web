import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FEED_IMAGES_MAX } from "@shared/feed";
import { Button } from "@/components/ui/Button";
import { ChevronLeftIcon, ChevronRight, ImagePlus, X } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/StudioButtons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { FeedImagePrepareError, prepareFeedImage, type PreparedFeedImage } from "../lib/feedImages";

export type FeedImageView = { id: number; url: string; width: number; height: number };

/** Ảnh trong ô soạn bài: ảnh cũ của bài (đang sửa) hoặc ảnh mới chọn từ máy. */
export type DraftImage =
  | { key: string; kind: "existing"; id: number; url: string }
  | ({ key: string; kind: "new" } & PreparedFeedImage);

export function draftFromExisting(images: FeedImageView[]): DraftImage[] {
  return images.map(image => ({ key: `existing-${image.id}`, kind: "existing", id: image.id, url: image.url }));
}

/** Tách ảnh nháp thành phần gửi lên máy chủ. */
export function draftPayload(images: DraftImage[]) {
  return {
    keepImageIds: images.flatMap(image => (image.kind === "existing" ? [image.id] : [])),
    images: images.flatMap(image => (image.kind === "new" ? [{ dataUrl: image.dataUrl, width: image.width, height: image.height }] : [])),
  };
}

let draftCounter = 0;

/** Dãy ảnh thu nhỏ có nút bỏ ảnh, kèm nút chọn thêm ảnh (tối đa 4). */
export function FeedImagePicker({
  id,
  images,
  onChange,
  disabled,
  tools,
  actions,
}: {
  id: string;
  images: DraftImage[];
  onChange: (next: DraftImage[]) => void;
  disabled?: boolean;
  /** Nút đính kèm khác (bình chọn…) nằm cạnh nút thêm ảnh. */
  tools?: ReactNode;
  /** Nút của form (Đăng, Lưu…) nằm cùng hàng, bên phải nút thêm ảnh. */
  actions?: ReactNode;
}) {
  const { t } = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const room = FEED_IMAGES_MAX - images.length;

  async function addFiles(files: File[]) {
    if (!files.length) return;
    if (files.length > room) toast.error(t("feed.error.tooManyImages"));
    setBusy(true);
    const added: DraftImage[] = [];
    for (const file of files.slice(0, Math.max(0, room))) {
      try {
        added.push({ key: `new-${++draftCounter}`, kind: "new", ...(await prepareFeedImage(file)) });
      } catch (error) {
        const reason = error instanceof FeedImagePrepareError ? error.reason : "unreadable";
        toast.error(t(reason === "tooLarge" ? "feed.error.imageTooLarge" : "feed.error.imageInvalid"));
      }
    }
    setBusy(false);
    if (added.length) onChange([...images, ...added]);
  }

  return (
    <div className="flex flex-col gap-3">
      {images.length ? (
        <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0">
          {images.map((image, index) => (
            <li key={image.key} className="relative aspect-square overflow-hidden rounded-xl bg-surface-2">
              <img
                src={image.kind === "existing" ? image.url : image.dataUrl}
                alt={t("feed.images.draftAlt", { n: index + 1 })}
                className="size-full object-cover"
              />
              <IconButton
                type="button"
                label={t("feed.images.remove", { n: index + 1 })}
                icon={<X className="text-sm" aria-hidden="true" />}
                className="absolute right-1 top-1 size-7 bg-ink/70 text-surface hover:bg-ink/85 coarse:size-9"
                disabled={disabled}
                onClick={() => onChange(images.filter(item => item.key !== image.key))}
              />
            </li>
          ))}
        </ul>
      ) : null}
      <input
        ref={input}
        id={id}
        type="file"
        accept="image/*"
        multiple
        aria-label={t("feed.images.add")}
        className="hidden"
        tabIndex={-1}
        onChange={event => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          void addFiles(files);
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-0.5 sm:gap-1">
        {room > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled || busy}
            onClick={() => input.current?.click()}
            title={t(busy ? "feed.images.preparing" : images.length ? "feed.images.addMore" : "feed.images.add")}
          >
            <ImagePlus className="text-base" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{t(busy ? "feed.images.preparing" : images.length ? "feed.images.addMore" : "feed.images.add")}</span>
          </Button>
        ) : (
          <span className="text-xs text-muted">{t("feed.images.full")}</span>
        )}
        {tools}
        </div>
        {actions ? <div className="ml-auto flex shrink-0 items-center gap-3">{actions}</div> : null}
      </div>
    </div>
  );
}

/** Ảnh trong bài: 1 ảnh giữ tỉ lệ, 2 ảnh chia đôi, 3 ảnh một lớn hai nhỏ, 4 ảnh lưới 2x2. Bấm để xem lớn. */
export function FeedImageGallery({ images, author }: { images: FeedImageView[]; author: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState<number | null>(null);
  const touchX = useRef<number | null>(null);
  const viewerOpen = open !== null;
  const count = images.length;
  // Phím mũi tên trái phải đổi ảnh khi đang xem lớn.
  useEffect(() => {
    if (!viewerOpen || count < 2) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const delta = event.key === "ArrowLeft" ? -1 : 1;
      setOpen(index => (index === null ? null : Math.min(count - 1, Math.max(0, index + delta))));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewerOpen, count]);
  if (!images.length) return null;
  const single = images.length === 1 ? images[0]! : null;
  const viewing = open === null ? null : images[open] ?? null;
  const step = (delta: number) => setOpen(index => (index === null ? null : Math.min(images.length - 1, Math.max(0, index + delta))));
  return (
    <>
      {single ? (
        <button
          type="button"
          className="block overflow-hidden rounded-xl bg-surface-2"
          onClick={() => setOpen(0)}
          aria-label={t("feed.images.open", { n: 1, name: author })}
        >
          <img
            src={single.url}
            alt=""
            width={single.width}
            height={single.height}
            loading="lazy"
            className="block max-h-[32rem] w-full object-cover"
            style={{ aspectRatio: `${single.width} / ${single.height}` }}
          />
        </button>
      ) : (
        <div className={cn("grid aspect-[4/3] grid-cols-2 gap-1 overflow-hidden rounded-xl", images.length === 3 && "grid-rows-2")}>
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              className={cn("block min-h-0 coarse:min-h-11 overflow-hidden bg-surface-2", images.length === 3 && index === 0 && "row-span-2")}
              onClick={() => setOpen(index)}
              aria-label={t("feed.images.open", { n: index + 1, name: author })}
            >
              <img src={image.url} alt="" loading="lazy" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <Dialog open={viewing !== null} onOpenChange={next => { if (!next) setOpen(null); }} dialogClassName="sm:max-w-5xl">
        <DialogContent className="relative justify-center bg-ink">
          <div
            className="flex min-h-0 flex-1 items-center justify-center"
            onTouchStart={event => { touchX.current = event.touches[0]?.clientX ?? null; }}
            onTouchEnd={event => {
              const start = touchX.current;
              const end = event.changedTouches[0]?.clientX;
              touchX.current = null;
              if (start === null || end === undefined) return;
              // Vuốt ngang đủ xa mới đổi ảnh, chạm nhẹ thì thôi.
              if (Math.abs(end - start) > 48) step(end < start ? 1 : -1);
            }}
          >
            <DialogTitle className="sr-only">{t("feed.images.viewerTitle", { name: author })}</DialogTitle>
            {viewing ? (
              <img
                src={viewing.url}
                alt={t("feed.images.viewerAlt", { n: (open ?? 0) + 1, name: author })}
                className="mx-auto block max-h-[80dvh] w-auto max-w-full select-none object-contain"
                draggable={false}
              />
            ) : null}
          </div>
          {images.length > 1 ? (
            <>
              <IconButton
                type="button"
                label={t("feed.images.previous")}
                icon={<ChevronLeftIcon className="text-lg" aria-hidden="true" />}
                className="absolute left-3 top-1/2 size-10 -translate-y-1/2 bg-ink/70 text-surface hover:bg-ink/85 disabled:opacity-30"
                disabled={(open ?? 0) === 0}
                onClick={() => step(-1)}
              />
              <IconButton
                type="button"
                label={t("feed.images.next")}
                icon={<ChevronRight className="text-lg" aria-hidden="true" />}
                className="absolute right-3 top-1/2 size-10 -translate-y-1/2 bg-ink/70 text-surface hover:bg-ink/85 disabled:opacity-30"
                disabled={(open ?? 0) >= images.length - 1}
                onClick={() => step(1)}
              />
              <span aria-live="polite" className="absolute left-3 top-3 rounded-full bg-ink/70 px-2.5 py-1 text-xs font-semibold tabular-nums text-surface">
                {(open ?? 0) + 1}/{images.length}
              </span>
            </>
          ) : null}
          <IconButton
            type="button"
            label={t("common.close")}
            icon={<X className="text-base" aria-hidden="true" />}
            className="absolute right-3 top-3 size-9 bg-ink/70 text-surface hover:bg-ink/85"
            onClick={() => setOpen(null)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
