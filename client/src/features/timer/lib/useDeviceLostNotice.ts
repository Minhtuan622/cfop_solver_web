import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";

/** Thiết bị rớt giữa chừng: báo ngay trên màn bấm giờ (không chỉ trong Tùy chọn) kèm việc làm tiếp. */
export function useDeviceLostNotice(lost: boolean, message: string, openOptions: () => void) {
  const { t } = useLanguage();
  const was = useRef(lost);
  useEffect(() => {
    const changed = lost && !was.current;
    was.current = lost;
    if (!changed) return;
    toast.warning(message, {
      id: `device-lost:${message}`,
      description: t("timer.clock.manualStillWorks"),
      duration: 8000,
      action: { label: t("timer.moreOptions"), onClick: openOptions },
    });
  }, [lost]); // eslint-disable-line react-hooks/exhaustive-deps
}
