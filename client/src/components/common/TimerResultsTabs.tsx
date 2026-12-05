import { Camera, History, Timer } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { PageTabs } from "./PageTabs";

/** Hai màn của cùng một khu: Bấm giờ (/timer) và Kết quả (/history). Điện thoại đã có thanh điều hướng dưới nên ẩn. */
export function TimerResultsTabs({ active }: { active: "timer" | "results" | "video" }) {
  const { t } = useLanguage();
  return (
    <div className="max-sm:hidden">
    <PageTabs
      label={t("timer.tabs.label")}
      activeId={active}
      items={[
        { id: "timer", href: "/timer", label: t("timer.tabs.timer"), icon: <Timer aria-hidden="true" /> },
        { id: "results", href: "/history", label: t("timer.tabs.results"), icon: <History aria-hidden="true" /> },
        { id: "video", href: "/video", label: t("nav.video"), icon: <Camera aria-hidden="true" /> },
      ]}
    />
    </div>
  );
}
