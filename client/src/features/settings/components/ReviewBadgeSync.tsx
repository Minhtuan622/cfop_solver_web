import { useEffect } from "react";
import { CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import { appBadgeSupported, setAppBadgeCount } from "../lib/appBadge";
import { readCurrentReviewSchedule } from "../lib/useReviewReminders";

/** Keeps the installed app's icon badge equal to the number of review cases due now. */
export function ReviewBadgeSync() {
  useEffect(() => {
    if (!appBadgeSupported()) return;
    const refresh = () => void setAppBadgeCount(readCurrentReviewSchedule().dueCount);
    refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener(CFOP_CLOUD_SYNC_EVENT, refresh);
    window.addEventListener("storage", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(CFOP_CLOUD_SYNC_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
