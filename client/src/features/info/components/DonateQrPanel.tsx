import { copyText } from "@/lib/copyText";
import { Select } from "@/components/ui/Select";
import { useEffect, useRef, useState } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { ClipboardCopy, Download, QrCode } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import type { DonateQr } from "../lib/links";

// Khu vực mã QR ủng hộ: một mã lớn ở giữa, thanh chọn kênh khi có từ hai mã trở lên,
// ô xám "Chưa có ảnh QR" khi danh sách rỗng. Ảnh và số tài khoản khai báo ở DONATE_QR.
export function DonateQrPanel({ items }: { items: readonly DonateQr[] }) {
  const { t } = useLanguage();
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [brokenImage, setBrokenImage] = useState("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const active = items.find(item => item.id === activeId) ?? items[0];

  const copy = async () => {
    if (!active?.copyText) return;
    if (!(await copyText(active.copyText))) {
      setCopied(false);
      setCopyFailed(true);
      return;
    }
    setCopyFailed(false);
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col items-center gap-5 rounded-panel bg-surface-2 p-4 sm:p-6 desk:gap-3 desk:p-5">
      {items.length > 1 ? (
        <Select aria-label={t("donate.qr.channels")} className="w-48 max-w-full" value={active?.id ?? ""} onChange={event => {
          setActiveId(event.target.value);
          setCopied(false);
          setCopyFailed(false);
        }}>
          {items.map(item => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      ) : null}

      {active ? (
        <>
          {brokenImage === active.image ? (
            <p role="status" className="m-0 w-64 max-w-full rounded-2xl bg-surface px-4 py-10 text-center text-sm text-muted">
              {t("donate.qr.imageFailed")}
            </p>
          ) : (
            <img
              src={active.image}
              alt={t("donate.qr.alt", { label: active.label })}
              width={697}
              height={780}
              onError={() => setBrokenImage(active.image)}
              className="h-auto w-64 max-w-full rounded-2xl bg-white desk:w-52"
            />
          )}
          <div className="text-center">
            <p className="m-0 text-sm font-semibold text-ink">{active.note}</p>
            {active.accountLabel ? (
              <p className="m-0 font-display text-xl font-bold tracking-wide text-ink">{active.accountLabel}</p>
            ) : null}
            <p className="m-0 text-xs text-muted">{t("donate.qr.scan")}</p>
            <p className="m-0 mt-2 max-w-xs text-xs leading-relaxed text-muted desk:hidden">{t("donate.qr.onePhone")}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {active.copyText ? (
              <Button
                className="max-w-full whitespace-normal!"
                variant="secondary"
                icon={<ClipboardCopy aria-hidden="true" />}
                onClick={copy}
              >
                {copied ? t("donate.qr.copied") : t("donate.qr.copy")}
              </Button>
            ) : null}
            <a
              href={active.image}
              download
              className={`${buttonClass("secondary", "md")} max-w-full whitespace-normal!`}
            >
              <Download aria-hidden="true" />
              {t("donate.qr.download")}
            </a>
          </div>
          {/* Vùng báo nằm ngoài nút: nội dung trong nút không được trình đọc màn hình coi là lời báo. */}
          <span role="status" className="sr-only">{copied ? t("donate.qr.copied") : ""}</span>
          {copyFailed ? <ErrorNote className="text-center">{t("donate.qr.copyFailed")}</ErrorNote> : null}
        </>
      ) : (
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <div className="grid size-56 place-items-center rounded-2xl bg-surface text-muted">
            <div className="flex flex-col items-center gap-2 px-6">
              <QrCode className="size-8" aria-hidden="true" />
              <span className="text-xs font-semibold">{t("donate.qr.empty")}</span>
            </div>
          </div>
          <p className="m-0 text-sm text-muted">{t("donate.qr.emptyHint")}</p>
        </div>
      )}
    </div>
  );
}
