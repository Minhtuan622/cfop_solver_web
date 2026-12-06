import { DEFAULT_ALERT_PREFS, sanitizeAlertPrefs, type AlertPrefs } from "../../../../../shared/wcaAlerts";

export const ALERT_PREFS_KEY = "cfop-alert-prefs-v1";
export const ALERT_SEEN_KEY = "cfop-alert-seen-v1";
export const ALERT_CHANGE_EVENT = "cfop-alerts-changed";

export function loadAlertPrefs(): AlertPrefs {
  try {
    const raw = localStorage.getItem(ALERT_PREFS_KEY);
    return raw ? sanitizeAlertPrefs(JSON.parse(raw)) : sanitizeAlertPrefs(DEFAULT_ALERT_PREFS);
  } catch {
    return sanitizeAlertPrefs(DEFAULT_ALERT_PREFS);
  }
}

export function saveAlertPrefs(prefs: AlertPrefs) {
  try {
    localStorage.setItem(ALERT_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* bỏ qua: chế độ riêng tư hoặc đầy bộ nhớ */
  }
  window.dispatchEvent(new Event(ALERT_CHANGE_EVENT));
}

export function loadAlertSeenId(): number {
  try {
    const value = Number(localStorage.getItem(ALERT_SEEN_KEY));
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function saveAlertSeenId(id: number) {
  try {
    localStorage.setItem(ALERT_SEEN_KEY, String(id));
  } catch {
    /* bỏ qua */
  }
  window.dispatchEvent(new Event(ALERT_CHANGE_EVENT));
}

export function toggleInList(list: readonly string[], value: string, on: boolean) {
  const rest = list.filter(item => item !== value);
  return on ? [...rest, value] : rest;
}
