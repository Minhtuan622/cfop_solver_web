import { readStoredValue, writeStoredValue } from "./browserStorage";

export const CFOP_CLOUD_SYNC_EVENT = "cfop-cloud-state-changed";
/** Phát ra sau khi dữ liệu từ tài khoản đã được ghi xuống máy, để trang đang mở đọc lại. */
export const CFOP_CLOUD_APPLIED_EVENT = "cfop-cloud-state-applied";
const CHANGE_TIME_KEY = "cfop-account-cloud-state-change-v1";

export function readCfopCloudChangeAt() {
  const value = Number(readStoredValue(CHANGE_TIME_KEY) ?? 0);
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

export function notifyCfopCloudStateChanged() {
  if (typeof window === "undefined") return;
  writeStoredValue(CHANGE_TIME_KEY, String(Date.now()));
  window.dispatchEvent(new Event(CFOP_CLOUD_SYNC_EVENT));
}
