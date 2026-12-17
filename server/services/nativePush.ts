import { createSign, sign } from "node:crypto";
import { connect } from "node:http2";

/**
 * Push cho app native. Android gửi qua Firebase Cloud Messaging (HTTP v1); iOS gửi thẳng tới APNs
 * (HTTP/2, khóa .p8), nên app iOS không cần Firebase SDK. Token thiết bị được lưu trong cùng bảng
 * `cfop_push_subscriptions` với `endpoint = native:<android|ios>:<token>`.
 */

export type NativePlatform = "android" | "ios";

const ENDPOINT_PATTERN = /^native:(android|ios):([A-Za-z0-9:_.\-]{20,400})$/;

export const nativeEndpoint = (platform: NativePlatform, token: string) => `native:${platform}:${token}`;

export function parseNativeEndpoint(endpoint: string): { platform: NativePlatform; token: string } | null {
  const match = ENDPOINT_PATTERN.exec(endpoint);
  return match ? { platform: match[1] as NativePlatform, token: match[2]! } : null;
}

export type FcmConfig = { projectId: string; clientEmail: string; privateKey: string };
export type ApnsConfig = { keyP8: string; keyId: string; teamId: string; bundleId: string; production: boolean };

type Env = Record<string, string | undefined>;

export function readFcmConfig(env: Env = process.env): FcmConfig | null {
  const raw = env.FCM_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;
  try {
    const json = JSON.parse(raw) as { project_id?: unknown; client_email?: unknown; private_key?: unknown };
    if (typeof json.project_id !== "string" || typeof json.client_email !== "string" || typeof json.private_key !== "string") return null;
    return { projectId: json.project_id, clientEmail: json.client_email, privateKey: json.private_key };
  } catch {
    return null;
  }
}

export function readApnsConfig(env: Env = process.env): ApnsConfig | null {
  const keyP8 = env.APNS_KEY_P8?.trim().replace(/\\n/g, "\n");
  const keyId = env.APNS_KEY_ID?.trim();
  const teamId = env.APNS_TEAM_ID?.trim();
  if (!keyP8 || !keyId || !teamId) return null;
  return { keyP8, keyId, teamId, bundleId: env.APNS_BUNDLE_ID?.trim() || "com.minhtuan622.cfopsolver", production: env.APNS_ENVIRONMENT?.trim() !== "sandbox" };
}

export const nativePushStatus = (env: Env = process.env) => ({ android: Boolean(readFcmConfig(env)), ios: Boolean(readApnsConfig(env)) });

const b64url = (input: Buffer | string) => Buffer.from(input).toString("base64url");

export function signRs256Jwt(claims: Record<string, unknown>, privateKey: string) {
  const unsigned = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(JSON.stringify(claims))}`;
  return `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(privateKey).toString("base64url")}`;
}

export function signEs256Jwt(header: Record<string, unknown>, claims: Record<string, unknown>, privateKey: string) {
  const unsigned = `${b64url(JSON.stringify({ alg: "ES256", ...header }))}.${b64url(JSON.stringify(claims))}`;
  const signature = sign("sha256", Buffer.from(unsigned), { key: privateKey, dsaEncoding: "ieee-p1363" });
  return `${unsigned}.${signature.toString("base64url")}`;
}

export type NativeMessage = { title: string; body: string; url: string; tag: string };

export type NativeKind =
  | { kind: "review-due"; count: number; url: string }
  | { kind: "daily-due"; streak: number; url: string }
  | { kind: "wca-alert"; title: string; body: string; url: string; tag: string }
  | { kind: "community"; title: string; body: string; url: string; tag: string };

export type NativeLocale = "vi" | "en";

/** Nội dung thông báo; app không có service worker nên server tự dựng chữ theo ngôn ngữ người dùng đã chọn. */
export function buildNativeMessage(payload: NativeKind, locale: NativeLocale = "vi"): NativeMessage {
  const en = locale === "en";
  if (payload.kind === "wca-alert" || payload.kind === "community") return { title: payload.title, body: payload.body, url: payload.url, tag: payload.tag };
  if (payload.kind === "daily-due") {
    return {
      title: en ? "Today's challenge is waiting" : "Thử thách hôm nay đang chờ",
      body: en
        ? payload.streak > 0
          ? `Solve now to keep your ${payload.streak}-day streak.`
          : "Solve once to start your streak."
        : payload.streak > 0
          ? `Giải ngay để giữ chuỗi ${payload.streak} ngày.`
          : "Giải một lượt để bắt đầu chuỗi ngày của bạn.",
      url: payload.url,
      tag: "daily-due",
    };
  }
  return {
    title: en ? "Time to review" : "Đến giờ ôn tập",
    body: en
      ? payload.count > 0
        ? `${payload.count} cases are waiting for review.`
        : "Some cases are waiting for review."
      : payload.count > 0
        ? `Có ${payload.count} case đang chờ bạn ôn lại.`
        : "Có case đang chờ bạn ôn lại.",
    url: payload.url,
    tag: "review-due",
  };
}

class NativePushError extends Error {
  constructor(message: string, readonly statusCode: number) {
    super(message);
  }
}

let fcmToken: { value: string; expires: number } | null = null;

async function fcmAccessToken(config: FcmConfig, now = Date.now()) {
  if (fcmToken && fcmToken.expires > now + 60_000) return fcmToken.value;
  const iat = Math.floor(now / 1000);
  const assertion = signRs256Jwt(
    { iss: config.clientEmail, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat, exp: iat + 3600 },
    config.privateKey
  );
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!response.ok) throw new NativePushError("fcm auth failed", 500);
  const body = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new NativePushError("fcm auth failed", 500);
  fcmToken = { value: body.access_token, expires: now + (body.expires_in ?? 3600) * 1000 };
  return fcmToken.value;
}

export async function sendFcm(config: FcmConfig, deviceToken: string, message: NativeMessage) {
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(config.projectId)}/messages:send`, {
    method: "POST",
    headers: { authorization: `Bearer ${await fcmAccessToken(config)}`, "content-type": "application/json" },
    body: JSON.stringify({
      message: {
        token: deviceToken,
        notification: { title: message.title, body: message.body },
        data: { url: message.url },
        android: { collapse_key: message.tag, ttl: "43200s", notification: { tag: message.tag } },
      },
    }),
  });
  if (response.ok) return;
  // Token đã hết hạn hoặc app bị gỡ: báo 404 để vòng quét xóa đăng ký.
  const status = response.status === 404 || response.status === 400 ? 404 : response.status;
  throw new NativePushError(`fcm ${response.status}`, status);
}

export function sendApns(config: ApnsConfig, deviceToken: string, message: NativeMessage, now = Date.now()): Promise<void> {
  const jwt = signEs256Jwt({ kid: config.keyId }, { iss: config.teamId, iat: Math.floor(now / 1000) }, config.keyP8);
  const host = config.production ? "https://api.push.apple.com" : "https://api.sandbox.push.apple.com";
  return new Promise((resolve, reject) => {
    const client = connect(host);
    const fail = (error: Error) => {
      client.destroy();
      reject(error);
    };
    client.on("error", fail);
    const request = client.request({
      ":method": "POST",
      ":path": `/3/device/${deviceToken}`,
      authorization: `bearer ${jwt}`,
      "apns-topic": config.bundleId,
      "apns-push-type": "alert",
      "apns-priority": "5",
      "apns-collapse-id": message.tag,
    });
    let status = 0;
    request.on("response", headers => {
      status = Number(headers[":status"]);
    });
    request.setEncoding("utf8");
    let body = "";
    request.on("data", chunk => {
      body += chunk;
    });
    request.on("end", () => {
      client.close();
      if (status === 200) return resolve();
      const reason = (() => {
        try {
          return (JSON.parse(body) as { reason?: string }).reason ?? "";
        } catch {
          return "";
        }
      })();
      const gone = status === 410 || reason === "BadDeviceToken" || reason === "Unregistered" || reason === "DeviceTokenNotForTopic";
      reject(new NativePushError(`apns ${status} ${reason}`, gone ? 410 : status));
    });
    request.on("error", fail);
    request.setTimeout(10_000, () => fail(new NativePushError("apns timeout", 504)));
    request.end(JSON.stringify({ aps: { alert: { title: message.title, body: message.body }, sound: "default", "thread-id": message.tag }, url: message.url }));
  });
}

/** Gửi tới thiết bị native theo endpoint; ném lỗi có `statusCode` 404/410 khi token không còn dùng được. */
export async function sendNative(endpoint: string, payload: NativeKind, env: Env = process.env, locale: NativeLocale = "vi"): Promise<boolean> {
  const device = parseNativeEndpoint(endpoint);
  if (!device) return false;
  const message = buildNativeMessage(payload, locale);
  if (device.platform === "android") {
    const config = readFcmConfig(env);
    if (!config) throw new NativePushError("fcm not configured", 503);
    await sendFcm(config, device.token, message);
  } else {
    const config = readApnsConfig(env);
    if (!config) throw new NativePushError("apns not configured", 503);
    await sendApns(config, device.token, message);
  }
  return true;
}
