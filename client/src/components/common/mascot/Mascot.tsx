import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Share } from "@/components/ui/Icon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { dayKey } from "@/features/timer/lib/dailyDigest";
import { CFOP_CLOUD_APPLIED_EVENT } from "@/lib/cloudSyncSignal";
import { formatDate, localeOf } from "@/lib/locale";
import { siteUrl } from "@/lib/pageMeta";
import { useTRPC } from "@/lib/trpc";
import { lunarNewYear, mascotAnimal, MASCOT_SIZE_LEVELS, type MascotAnimal, type MascotState } from "@/lib/mascot";
import { xpForLevel } from "@/lib/mascotXp";
import { cn } from "@/lib/utils";
import {
  envelopeItemsOwned,
  envelopeLeft,
  grantPrizes,
  openEnvelope,
  PRIZE_ITEMS,
  readWardrobe,
  saveWardrobe,
  toggleWear,
  WARDROBE_ITEMS,
  WARDROBE_SLOTS,
  wardrobeFull,
  type WardrobeItem,
} from "@/lib/wardrobe";
import { MascotArt } from "./MascotArt";
import { renderMascotCard, sendMascotCard } from "./mascotCard";
import { ENVELOPE_SVG, itemSvg } from "./wardrobeSvg";

/** Bao lì xì và hình từng món đều dựng từ hằng số trong `wardrobeSvg`. */
function Envelope({ className }: { className?: string }) {
  return <svg viewBox="0 0 48 64" className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: ENVELOPE_SVG }} />;
}

function ItemArt({ item, worn }: { item: WardrobeItem; worn: boolean }) {
  const { viewBox, markup } = itemSvg(item, worn);
  return <svg viewBox={viewBox} className="h-14 w-full" aria-hidden="true" dangerouslySetInnerHTML={{ __html: markup }} />;
}

/** Linh vật con giáp: chạm vào để xem cấp, mở lì xì, mặc đồ và tạo ảnh khoe. Không dẫn đi trang nào. */
export function Mascot({ animal, state, className }: { animal: MascotAnimal; state: MascotState; className?: string }) {
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [wardrobe, setWardrobe] = useState(readWardrobe);
  const [gift, setGift] = useState<WardrobeItem | null>(null);
  const [card, setCard] = useState<File | null>(null);
  const [cardFailed, setCardFailed] = useState(false);
  const name = t(`mascot.name.${animal}`);
  const status =
    state.gap === null ? "new" : state.sleeping ? "sleeping" : state.gap === 0 ? "fed" : state.gap === 1 ? "hungry" : "broken";
  const have = state.xp - xpForLevel(state.level);
  const need = xpForLevel(state.level + 1) - xpForLevel(state.level);
  const xpText = t("mascot.xp", { have, need, next: state.level + 1 });
  const thisYear = new Date().getFullYear();
  const newYear = [thisYear, thisYear + 1].map(lunarNewYear).find(day => day > new Date())!;
  const left = envelopeLeft(wardrobe, dayKey(Date.now()));
  const ready = left && state.gap === 0;

  // Đoạt giải Cubing Awards thì nhận món đồ riêng.
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { retry: false, staleTime: 30_000 }));
  const accountId = account.data?.id;
  const awards = useQuery(trpc.awards.forAccount.queryOptions({ accountId: accountId ?? 0 }, { enabled: Boolean(accountId), retry: false, staleTime: 5 * 60_000 }));
  useEffect(() => {
    if (!awards.data?.length) return;
    const next = grantPrizes(readWardrobe(), awards.data.map(award => award.category));
    if (!next) return;
    setWardrobe(next);
    saveWardrobe(next);
  }, [awards.data]);

  // Đồ mở ở máy khác về sau khi trang đã mở.
  useEffect(() => {
    const reload = () => setWardrobe(readWardrobe());
    window.addEventListener(CFOP_CLOUD_APPLIED_EVENT, reload);
    return () => window.removeEventListener(CFOP_CLOUD_APPLIED_EVENT, reload);
  }, []);

  // Dựng ảnh sẵn khi mở bảng: điện thoại chỉ cho mở bảng chia sẻ ngay trong lúc bấm.
  useEffect(() => {
    setCard(null);
    setCardFailed(false);
    if (!open) return;
    let cancelled = false;
    renderMascotCard({
      animal,
      size: state.size,
      sleeping: state.sleeping,
      worn: wardrobe.worn,
      name,
      level: t("mascot.level", { level: state.level }),
      detail: state.streak ? t("mascot.streak", { count: state.streak }) : t("mascot.card.detail"),
      site: new URL(siteUrl()).host,
    }).then(
      blob => {
        if (!cancelled) setCard(new File([blob], `cfop-${animal}-${state.level}.png`, { type: "image/png" }));
      },
      () => {
        if (!cancelled) setCardFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [open, animal, state.size, state.sleeping, state.level, state.streak, wardrobe.worn, name, t]);

  const change = (next: typeof wardrobe) => {
    setWardrobe(next);
    saveWardrobe(next);
  };
  const openGift = () => {
    // Đọc lại: tab khác có thể vừa mở bao hôm nay.
    const opened = openEnvelope(readWardrobe(), dayKey(Date.now()));
    if (!opened) return setWardrobe(readWardrobe());
    change(opened.wardrobe);
    setGift(opened.item);
  };
  const share = async () => {
    if (!card) return;
    if ((await sendMascotCard(card)) === "saved") toast.success(t("mascot.card.saved"));
  };
  const owned = [...WARDROBE_ITEMS, ...PRIZE_ITEMS].filter(item => wardrobe.owned.includes(item)).sort(
    (a, b) => WARDROBE_SLOTS.findIndex(slot => a.startsWith(slot)) - WARDROBE_SLOTS.findIndex(slot => b.startsWith(slot)),
  );

  return (
    <>
      <Button
        variant="ghost"
        size="plain"
        className={cn("p-0", className)}
        aria-haspopup="dialog"
        aria-label={ready ? t("mascot.openGift", { name }) : t("mascot.open", { name })}
        onClick={() => {
          setGift(null);
          setWardrobe(readWardrobe());
          setOpen(true);
        }}
      >
        <span className="relative block w-full">
          <MascotArt animal={animal} size={state.size} sleeping={state.sleeping} worn={wardrobe.worn} className="block h-auto w-full" />
          {ready ? <Envelope className="absolute bottom-0 left-0 h-10 w-auto -rotate-12 motion-safe:animate-bounce" /> : null}
        </span>
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title={name}>
        <div className="flex flex-col items-center gap-3 px-2 pb-2 text-center">
          <MascotArt animal={animal} size={state.size} sleeping={state.sleeping} worn={wardrobe.worn} className="h-auto w-64 max-w-full" />
          <p className="m-0 font-display text-2xl font-bold text-ink">{t("mascot.level", { level: state.level })}</p>
          <div className="w-full max-w-xs">
            <ProgressBar value={have} max={need} label={t("mascot.level", { level: state.level })} valueText={xpText} size="md" />
            <p className="m-0 mt-1 text-xs font-semibold text-muted">{xpText}</p>
          </div>
          {state.streak ? <p className="m-0 text-sm font-semibold text-ink">{t("mascot.streak", { count: state.streak })}</p> : null}
          <p className="m-0 text-sm font-semibold text-ink">{t(`mascot.status.${status}`, { name })}</p>

          {ready ? (
            <Button variant="primary" size="md" icon={<Envelope className="h-6 w-auto" />} onClick={openGift}>
              {t("mascot.gift.open")}
            </Button>
          ) : null}
          <p className="m-0 text-sm text-muted" aria-live="polite">
            {gift
              ? t("mascot.gift.got", { item: t(`mascot.item.${gift}`) })
              : ready
                ? ""
                : wardrobeFull(wardrobe)
                  ? t("mascot.gift.full")
                  : left
                    ? t("mascot.gift.locked")
                    : t("mascot.gift.tomorrow")}
          </p>

          {owned.length ? (
            <div className="w-full">
              <p className="m-0 mb-2 text-xs font-semibold text-muted">{t("mascot.wardrobe", { count: envelopeItemsOwned(wardrobe), total: WARDROBE_ITEMS.length })}</p>
              <div className="grid grid-cols-4 gap-2" role="group" aria-label={t("mascot.wardrobe", { count: envelopeItemsOwned(wardrobe), total: WARDROBE_ITEMS.length })}>
                {owned.map(item => {
                  const on = Object.values(wardrobe.worn).includes(item);
                  return (
                    <Button
                      key={item}
                      variant="ghost"
                      size="plain"
                      className="rounded-panel p-0 hover:opacity-80"
                      aria-pressed={on}
                      aria-label={t(`mascot.item.${item}`)}
                      title={t(`mascot.item.${item}`)}
                      onClick={() => change(toggleWear(wardrobe, item))}
                    >
                      <ItemArt item={item} worn={on} />
                    </Button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {cardFailed ? null : (
            <Button variant="soft" size="md" icon={<Share aria-hidden="true" />} disabled={!card} onClick={() => void share()}>
              {t("mascot.card.make")}
            </Button>
          )}

          <details className="w-full text-sm">
            <summary className="cursor-pointer py-1 font-semibold text-muted">{t("mascot.how")}</summary>
            <p className="m-0 mt-2 text-ink">
              {state.nextSizeLevel === null
                ? t("mascot.sizeMax")
                : t("mascot.size", { size: state.size, next: state.size + 1, level: MASCOT_SIZE_LEVELS[state.size]! })}
            </p>
            <p className="m-0 mt-2 leading-relaxed text-muted">{t("mascot.rules")}</p>
            <p className="m-0 mt-2 leading-relaxed text-muted">
              {t("mascot.nextYear", {
                date: formatDate(newYear.getTime(), localeOf(language), { day: "numeric", month: "numeric", year: "numeric" }),
                name: t(`mascot.name.${mascotAnimal(newYear)}`),
              })}
            </p>
          </details>
        </div>
      </Sheet>
    </>
  );
}
