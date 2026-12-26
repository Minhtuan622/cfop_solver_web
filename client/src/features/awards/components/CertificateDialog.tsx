import { useEffect, useState } from "react";
import { toast } from "sonner";
import { sendMascotCard } from "@/components/common/mascot/mascotCard";
import { Button } from "@/components/ui/Button";
import { Share } from "@/components/ui/Icon";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { EmptyState } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { renderCertificate, type Certificate } from "../lib/certificate";

/** Xem trước ảnh chứng nhận rồi chia sẻ hoặc tải về. */
export function CertificateDialog({ card, fileName, onClose }: { card: Certificate | null; fileName: string; onClose: () => void }) {
  const { t } = useLanguage();
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [failed, setFailed] = useState(false);

  // Dựng ảnh trước khi bấm chia sẻ: điện thoại chỉ cho mở bảng chia sẻ ngay trong lúc bấm.
  useEffect(() => {
    setImage(null);
    setFailed(false);
    if (!card) return;
    let cancelled = false;
    let url = "";
    renderCertificate(card).then(
      blob => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setImage({ file: new File([blob], fileName, { type: "image/png" }), url });
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [card, fileName]);

  const share = async () => {
    if (image && (await sendMascotCard(image.file)) === "saved") toast.success(t("awards.cert.saved"));
  };

  return (
    <Dialog open={card !== null} onOpenChange={open => { if (!open) onClose(); }} dialogClassName="sm:max-w-sm">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{card?.title ?? ""}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3 px-4 pb-4 sm:px-6 sm:pb-6">
          {image && card ? (
            <img src={image.url} alt={t("awards.cert.alt", { heading: card.heading, name: card.name, award: card.award })} className="max-h-[60dvh] w-auto max-w-full rounded-panel" />
          ) : (
            <EmptyState flat title={t(failed ? "awards.cert.failed" : "community.loading")} />
          )}
          <Button type="button" variant="primary" icon={<Share aria-hidden="true" />} disabled={!image} onClick={() => void share()}>
            {t("awards.cert.share")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
