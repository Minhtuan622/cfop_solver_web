export const DEVICE_TYPES = ["phone", "tablet", "desktop"] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export type DeviceInfo = {
  deviceType: DeviceType;
  clientKind: "web" | "app";
  os: string;
  browser: string;
};

const OS_RULES: [RegExp, string][] = [
  [/Windows/i, "Windows"],
  [/Android/i, "Android"],
  [/iPhone|iPad|iPod/i, "iOS"],
  [/Mac OS X|Macintosh/i, "macOS"],
  [/CrOS/i, "ChromeOS"],
  [/Linux/i, "Linux"],
];

const BROWSER_RULES: [RegExp, string][] = [
  [/Edg(?:e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/CriOS\/|Chrome\//, "Chrome"],
  [/Safari\//, "Safari"],
];

export function detectDeviceType(userAgent: string): DeviceType {
  if (/iPad|Tablet|PlayBook|Silk/i.test(userAgent)) return "tablet";
  if (/Android/i.test(userAgent)) return /Mobile/i.test(userAgent) ? "phone" : "tablet";
  if (/iPhone|iPod|Mobile|Windows Phone|BlackBerry|Opera Mini/i.test(userAgent)) return "phone";
  return "desktop";
}

export function parseDeviceInfo(userAgent: string | undefined, isNativeApp = false): DeviceInfo {
  const ua = (userAgent ?? "").slice(0, 512);
  const os = OS_RULES.find(([pattern]) => pattern.test(ua))?.[1] ?? "";
  const browser = BROWSER_RULES.find(([pattern]) => pattern.test(ua))?.[1] ?? "";
  return {
    deviceType: detectDeviceType(ua),
    clientKind: isNativeApp ? "app" : "web",
    os,
    browser: isNativeApp ? "" : browser,
  };
}

/** Che octet cuối (IPv4) hoặc 80 bit cuối (IPv6): đủ để nhận ra mạng, không lưu địa chỉ đầy đủ. */
export function maskIpAddress(ip: string | undefined): string {
  if (!ip) return "";
  const value = ip.replace(/^::ffff:/i, "").trim();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) return value.replace(/\.\d{1,3}$/, ".x");
  if (value.includes(":")) return `${value.split(":").slice(0, 3).join(":")}::x`;
  return "";
}
