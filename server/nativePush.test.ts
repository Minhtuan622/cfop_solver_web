import { createVerify, generateKeyPairSync, verify } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildNativeMessage,
  nativeEndpoint,
  nativePushStatus,
  parseNativeEndpoint,
  readApnsConfig,
  readFcmConfig,
  sendNative,
  signEs256Jwt,
  signRs256Jwt,
} from "./services/nativePush";

const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));

describe("endpoint native", () => {
  it("ghép và tách lại đúng, từ chối chuỗi lạ", () => {
    const token = "a".repeat(40);
    expect(parseNativeEndpoint(nativeEndpoint("android", token))).toEqual({ platform: "android", token });
    expect(parseNativeEndpoint(nativeEndpoint("ios", "ab12".repeat(16)))?.platform).toBe("ios");
    expect(parseNativeEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBeNull();
    expect(parseNativeEndpoint("native:windows:" + token)).toBeNull();
    expect(parseNativeEndpoint("native:android:short")).toBeNull();
  });
});

describe("cấu hình", () => {
  it("đọc service account FCM và bỏ qua JSON hỏng", () => {
    const json = JSON.stringify({ project_id: "demo", client_email: "svc@demo.iam.gserviceaccount.com", private_key: "KEY" });
    expect(readFcmConfig({ FCM_SERVICE_ACCOUNT_JSON: json })).toEqual({ projectId: "demo", clientEmail: "svc@demo.iam.gserviceaccount.com", privateKey: "KEY" });
    expect(readFcmConfig({ FCM_SERVICE_ACCOUNT_JSON: "{oops" })).toBeNull();
    expect(readFcmConfig({})).toBeNull();
  });

  it("đọc khóa APNs, chấp nhận xuống dòng dạng \\n và mặc định production", () => {
    const config = readApnsConfig({ APNS_KEY_P8: "-----BEGIN\\nXYZ\\n-----END", APNS_KEY_ID: "ABC123DEFG", APNS_TEAM_ID: "TEAM123456" });
    expect(config?.keyP8).toBe("-----BEGIN\nXYZ\n-----END");
    expect(config?.production).toBe(true);
    expect(config?.bundleId).toBe("com.minhtuan622.cfopsolver");
    expect(readApnsConfig({ APNS_KEY_P8: "x", APNS_KEY_ID: "y", APNS_TEAM_ID: "z", APNS_ENVIRONMENT: "sandbox" })?.production).toBe(false);
    expect(readApnsConfig({ APNS_KEY_ID: "y" })).toBeNull();
    expect(nativePushStatus({})).toEqual({ android: false, ios: false });
  });
});

describe("JWT", () => {
  it("RS256: chữ ký kiểm được bằng khóa công khai", () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const jwt = signRs256Jwt({ iss: "svc", iat: 1 }, privateKey.export({ type: "pkcs8", format: "pem" }).toString());
    const [header, claims, signature] = jwt.split(".");
    expect(decode(header!)).toEqual({ alg: "RS256", typ: "JWT" });
    expect(decode(claims!)).toEqual({ iss: "svc", iat: 1 });
    expect(createVerify("RSA-SHA256").update(`${header}.${claims}`).verify(publicKey, Buffer.from(signature!, "base64url"))).toBe(true);
  });

  it("ES256 (APNs): header có kid, chữ ký 64 byte kiểm được", () => {
    const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const jwt = signEs256Jwt({ kid: "KEY1" }, { iss: "TEAM", iat: 5 }, privateKey.export({ type: "pkcs8", format: "pem" }).toString());
    const [header, claims, signature] = jwt.split(".");
    expect(decode(header!)).toEqual({ alg: "ES256", kid: "KEY1" });
    const raw = Buffer.from(signature!, "base64url");
    expect(raw.length).toBe(64);
    expect(verify("sha256", Buffer.from(`${header}.${claims}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, raw)).toBe(true);
  });
});

describe("nội dung thông báo", () => {
  it("ôn tập và thử thách hằng ngày", () => {
    expect(buildNativeMessage({ kind: "review-due", count: 3, url: "/study" })).toMatchObject({ title: "Đến giờ ôn tập", body: "Có 3 case đang chờ bạn ôn lại.", url: "/study", tag: "review-due" });
    expect(buildNativeMessage({ kind: "daily-due", streak: 0, url: "/daily" }).body).toBe("Giải một lượt để bắt đầu chuỗi ngày của bạn.");
    expect(buildNativeMessage({ kind: "daily-due", streak: 4, url: "/daily" }).body).toBe("Giải ngay để giữ chuỗi 4 ngày.");
  });
});

describe("thông báo tiếng Anh", () => {
  it("dùng đúng ngôn ngữ đã lưu cho thiết bị", () => {
    expect(buildNativeMessage({ kind: "review-due", count: 3, url: "/study" }, "en")).toMatchObject({ title: "Time to review", body: "3 cases are waiting for review." });
    expect(buildNativeMessage({ kind: "daily-due", streak: 4, url: "/daily" }, "en").body).toBe("Solve now to keep your 4-day streak.");
    expect(buildNativeMessage({ kind: "daily-due", streak: 0, url: "/daily" }, "en").body).toBe("Solve once to start your streak.");
  });
});

describe("sendNative", () => {
  it("endpoint web thì trả false để dùng Web Push", async () => {
    expect(await sendNative("https://fcm.googleapis.com/fcm/send/abc", { kind: "review-due", count: 1, url: "/study" }, {})).toBe(false);
  });

  it("thiếu cấu hình thì ném lỗi 503 (vòng quét bỏ qua, không xóa đăng ký)", async () => {
    await expect(sendNative(nativeEndpoint("android", "a".repeat(40)), { kind: "review-due", count: 1, url: "/study" }, {})).rejects.toMatchObject({ statusCode: 503 });
  });
});
