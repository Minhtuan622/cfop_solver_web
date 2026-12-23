import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { decryptBackup, encryptBackup, parseBackupPublicKey } from "./services/backup/format";
import { runDueBackup, type BackupDeps } from "./services/backup/job";
import { backupParts, sendBackupEmail } from "./services/backup/mail";

const pair = (modulusLength = 3072) =>
  generateKeyPairSync("rsa", { modulusLength, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
const { publicKey, privateKey } = pair();

describe("backup file", () => {
  it("opens only with the matching private key", () => {
    const file = encryptBackup(Buffer.from("INSERT INTO t VALUES ('a@b.com')"), publicKey);
    expect(file.includes(Buffer.from("a@b.com"))).toBe(false);
    expect(decryptBackup(file, privateKey).toString()).toContain("a@b.com");
    expect(() => decryptBackup(file, pair().privateKey)).toThrow();
  });

  it("refuses a private key or a short key as the public key", () => {
    expect(() => parseBackupPublicKey(privateKey)).toThrow("BACKUP_KEY_IS_PRIVATE");
    expect(() => parseBackupPublicKey(pair(2048).publicKey)).toThrow("BACKUP_KEY_WEAK");
    expect(parseBackupPublicKey(publicKey.split("\n").filter(line => !line.startsWith("-----")).join("")).asymmetricKeyType).toBe("rsa");
  });

  it("splits a large backup into numbered parts that join back", () => {
    const data = Buffer.from("0123456789");
    const parts = backupParts(data, new Date("2026-12-23T12:00:00Z"), 4);
    expect(parts.map(part => part.filename)).toEqual([1, 2, 3].map(n => `cfop-backup-2026-12-23-12-00.cfopbak.00${n}`));
    expect(Buffer.concat(parts.map(part => part.content))).toEqual(data);
  });

  it("reports the Resend status when sending fails", async () => {
    const send = vi.fn().mockResolvedValue(new Response("nope", { status: 403 }));
    await expect(sendBackupEmail({ apiKey: "k", from: "a@x", to: ["b@x"], data: Buffer.from("x"), takenAt: new Date() }, send)).rejects.toThrow("RESEND_403 nope");
  });
});

describe("backup schedule", () => {
  const now = Date.UTC(2026, 11, 23);
  const deps = (over: Partial<BackupDeps> = {}, state: Record<string, unknown> = {}): BackupDeps => ({
    env: { DATABASE_URL: "mysql://x", RESEND_API_KEY: "k", RESEND_FROM_EMAIL: "a@x", CFOP_ADMIN_EMAILS: "Admin@x.com" },
    now: () => now,
    readState: vi.fn().mockResolvedValue({ publicKey, lastSuccessAt: null, ...state }),
    claim: vi.fn().mockResolvedValue(true),
    record: vi.fn(),
    dump: vi.fn().mockResolvedValue(Buffer.from("dump")),
    send: vi.fn(),
    ...over,
  });

  it("sends an encrypted dump to the admin when the last one is a day old", async () => {
    const run = deps({}, { lastSuccessAt: now - 24 * 3_600_000 });
    await expect(runDueBackup(run)).resolves.toBe("sent");
    const mail = vi.mocked(run.send).mock.calls[0]![0];
    expect(mail.to).toEqual(["admin@x.com"]);
    expect(decryptBackup(mail.data, privateKey).toString()).toBe("dump");
  });

  it("waits while the last backup is recent, and does nothing without a key", async () => {
    await expect(runDueBackup(deps({}, { lastSuccessAt: now - 3_600_000 }))).resolves.toBe("fresh");
    const run = deps({}, { publicKey: null });
    await expect(runDueBackup(run)).resolves.toBe("off");
    expect(run.dump).not.toHaveBeenCalled();
  });

  it("records why a run failed", async () => {
    const run = deps({ send: vi.fn().mockRejectedValue(new Error("RESEND_429")) });
    await expect(runDueBackup(run)).rejects.toThrow("RESEND_429");
    expect(run.record).toHaveBeenCalledWith({ lastError: "RESEND_429" });
  });
});
