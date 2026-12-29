import { ErrorNote } from "@/components/ui/ErrorNote";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { AVATAR_ZOOM_MAX, clampCrop, drawCrop, renderAvatarDataUrl, type CropView } from "@/lib/avatarCrop";
import { sizeOf } from "@/lib/backgroundImage";

const VIEW = 256;
const KEY_STEP = 12;
const MOVES = [
  { id: "left", icon: ArrowLeft, x: KEY_STEP, y: 0 },
  { id: "right", icon: ArrowRight, x: -KEY_STEP, y: 0 },
  { id: "up", icon: ArrowUp, x: 0, y: KEY_STEP },
  { id: "down", icon: ArrowDown, x: 0, y: -KEY_STEP },
] as const;

/** Khung cắt vuông: kéo để dời ảnh, thanh trượt (hoặc cuộn chuột) để phóng to. */
export function AvatarCropDialog({
  image,
  pending,
  error,
  onCancel,
  onConfirm,
}: {
  image: ImageBitmap | HTMLImageElement | null;
  pending: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: (dataUrl: string) => void;
}) {
  const { t } = useLanguage();
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [view, setView] = useState<CropView>({ zoom: 1, offsetX: 0, offsetY: 0 });
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => setView({ zoom: 1, offsetX: 0, offsetY: 0 }), [image]);

  useEffect(() => {
    const context = canvas?.getContext("2d");
    if (!image || !context) return;
    drawCrop(context, image, view, VIEW, VIEW);
  }, [canvas, image, view]);

  const update = (next: CropView) => {
    if (!image) return;
    const { width, height } = sizeOf(image);
    setView(clampCrop(next, width, height, VIEW));
  };

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current) return;
    const dx = event.clientX - drag.current.x;
    const dy = event.clientY - drag.current.y;
    drag.current = { x: event.clientX, y: event.clientY };
    update({ ...view, offsetX: view.offsetX + dx, offsetY: view.offsetY + dy });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLCanvasElement>) => {
    const step = { ArrowLeft: [KEY_STEP, 0], ArrowRight: [-KEY_STEP, 0], ArrowUp: [0, KEY_STEP], ArrowDown: [0, -KEY_STEP] }[event.key];
    if (!step) return;
    event.preventDefault();
    update({ ...view, offsetX: view.offsetX + step[0], offsetY: view.offsetY + step[1] });
  };

  const confirm = async () => {
    if (!image) return;
    setPreparing(true);
    setFailed(false);
    try {
      onConfirm(await renderAvatarDataUrl(image, view, VIEW));
    } catch {
      setFailed(true);
    } finally {
      setPreparing(false);
    }
  };

  const message = failed ? t("profile.avatar.errorTooLarge") : error;

  return (
    <Dialog open={image !== null} onOpenChange={open => !open && onCancel()} dialogClassName="sm:max-w-sm">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("profile.avatar.cropTitle")}</DialogTitle>
          <DialogDescription>{t("profile.avatar.cropHint")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 px-4 pb-2 sm:px-6">
          <div className="relative size-64 max-w-full overflow-hidden rounded-panel bg-surface-3">
            <canvas
              ref={setCanvas}
              width={VIEW}
              height={VIEW}
              tabIndex={0}
              role="img"
              aria-label={t("profile.avatar.cropAria")}
              className="size-full cursor-grab touch-none active:cursor-grabbing"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              onWheel={event => update({ ...view, zoom: view.zoom - event.deltaY / 400 })}
              onKeyDown={onKeyDown}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ background: "radial-gradient(circle at center, transparent 0 calc(50% - 1px), rgb(0 0 0 / 0.45) 50%)" }}
            />
          </div>
          <div role="group" aria-label={t("profile.avatar.move")} className="flex flex-wrap justify-center gap-2">
            {MOVES.map(({ id, icon: Icon, x, y }) => (
              <Button
                key={id}
                size="sm"
                variant="soft"
                className="min-h-11 min-w-11"
                aria-label={t(`profile.avatar.${id}`)}
                title={t(`profile.avatar.${id}`)}
                onClick={() => update({ ...view, offsetX: view.offsetX + x, offsetY: view.offsetY + y })}
              >
                <Icon className="text-base" aria-hidden="true" />
              </Button>
            ))}
          </div>
          <label className="flex w-full items-center gap-3 text-sm font-medium text-ink">
            {t("profile.avatar.zoom")}
            <input
              type="range"
              min={1}
              max={AVATAR_ZOOM_MAX}
              step={0.01}
              value={view.zoom}
              onChange={event => update({ ...view, zoom: Number(event.target.value) })}
              className="min-w-0 flex-1 accent-[var(--color-primary)]"
            />
          </label>
          {message ? (
            <ErrorNote boxed className="w-full">
              {message}
            </ErrorNote>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="soft" onClick={onCancel}>
            {t("profile.cancel")}
          </Button>
          <Button variant="primary" onClick={confirm} loading={pending || preparing} disabled={!image}>
            {pending || preparing ? t("profile.avatar.saving") : t("profile.avatar.use")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
