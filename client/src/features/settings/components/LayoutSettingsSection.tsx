import { useEffect, useState } from "react";
import { CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import { Button } from "@/components/ui/Button";
import { SectionCard } from "@/components/ui/StudioUI";
import { toastWithUndo } from "@/lib/toastWithUndo";
import { useLanguage } from "@/contexts/LanguageContext";
import { isPageCustomized, savedLayoutCount, separateDevices, readLayoutStore, resetAllStoredLayouts, resetStoredPageLayout, restoreLayoutStore } from "@/lib/layoutPrefs";

/** Các trang có Bố cục tùy chỉnh, theo id lưu trong `cfop-layout-v1`. */
export const LAYOUT_PAGES = [
  { id: "home", href: "/" },
  { id: "timer", href: "/timer" },
  { id: "history", href: "/history" },
  { id: "daily", href: "/daily" },
  { id: "learn", href: "/learn" },
  { id: "play", href: "/play" },
  { id: "rooms", href: "/rooms" },
  { id: "profile", href: "/profile" },
  { id: "wca-competition", href: null },
] as const;

/** Xem trang nào đã đổi bố cục, đặt lại từng trang hoặc tất cả. Bố cục đã lưu tên được giữ. */
export function LayoutSettingsSection() {
  const { t } = useLanguage();
  const [store, setStore] = useState(readLayoutStore);
  const refresh = () => setStore(readLayoutStore());
  const resetWithUndo = (reset: () => void) => {
    const before = readLayoutStore();
    reset();
    refresh();
    toastWithUndo(t, t("settings.layout.resetDone"), () => {
      restoreLayoutStore(before);
      refresh();
    });
  };
  useEffect(() => {
    const sync = () => setStore(readLayoutStore());
    window.addEventListener(CFOP_CLOUD_SYNC_EVENT, sync);
    window.addEventListener("storage", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener(CFOP_CLOUD_SYNC_EVENT, sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);
  const customized = LAYOUT_PAGES.filter(page => isPageCustomized(store[page.id]));
  // Chỉ liệt kê trang có gì đó khác mặc định; một loạt hàng "Mặc định" không giúp được gì.
  const listed = LAYOUT_PAGES.filter(
    page => isPageCustomized(store[page.id]) || savedLayoutCount(store[page.id]) > 0 || separateDevices(store[page.id]).length > 0
  );

  if (!listed.length)
    return (
      <SectionCard title={t("settings.layout.title")}>
        <p className="m-0 text-sm text-muted">{t("settings.layout.allDefault")}</p>
      </SectionCard>
    );

  return (
    <SectionCard title={t("settings.layout.title")} description={t("settings.layout.help")}>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {listed.map(page => {
          const changed = isPageCustomized(store[page.id]);
          const saved = savedLayoutCount(store[page.id]);
          const devices = separateDevices(store[page.id]);
          const label = t(`settings.layout.page.${page.id}`);
          return (
            <li key={page.id} className="flex items-center gap-3 rounded-panel bg-surface-2 px-3 py-2">
              <div className="min-w-0 flex-1">
                <span className="text-sm font-medium text-ink">{label}</span>
                <p className="m-0 text-xs text-muted">
                  {changed ? t("settings.layout.changed") : t("settings.layout.default")}
                  {saved ? ` · ${t("settings.layout.savedCount", { count: saved })}` : ""}
                  {devices.length
                    ? ` · ${t("settings.layout.separate", { devices: devices.map(device => t(`settings.layout.device.${device}`)).join(", ") })}`
                    : ""}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                disabled={!changed}
                aria-label={`${t("settings.layout.reset")}: ${label}`}
                onClick={() => resetWithUndo(() => resetStoredPageLayout(page.id))}
              >
                {t("settings.layout.reset")}
              </Button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3">
        <Button
          size="sm"
          variant="soft"
          disabled={customized.length === 0}
          onClick={() => resetWithUndo(resetAllStoredLayouts)}
        >
          {t("settings.layout.resetAll")}
        </Button>
      </div>
    </SectionCard>
  );
}
