import { spawn, spawnSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import { linkSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { encryptBackup } from "./services/backup/format";
import { backupParts } from "./services/backup/mail";

const { publicKey, privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 3072,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
const original = Buffer.from("CREATE TABLE synthetic (id int);\n-- end of backup\n");
const encrypted = encryptBackup(gzipSync(original), publicKey);
const cli = fileURLToPath(new URL("../scripts/restore-backup.mts", import.meta.url));
let dir: string;
let key: string;
let backup: string;
let output: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "cfop-restore-test-"));
  key = join(dir, "key.pem");
  backup = join(dir, "fixture.cfopbak");
  output = join(dir, "restore.sql");
  writeFileSync(key, privateKey, { mode: 0o600 });
  writeFileSync(backup, encrypted, { mode: 0o600 });
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

function restore(parts = [backup], out = output) {
  return spawnSync(process.execPath, ["--import", "tsx", cli, key, ...parts], {
    env: { ...process.env, RESTORE_OUT: out },
    encoding: "utf8",
    timeout: 20_000,
  });
}

function expectUnchangedFiles(files: string[]) {
  expect(readdirSync(dir).sort()).toEqual(files);
}

describe("restore-backup CLI output", () => {
  it("writes a complete new file with private POSIX permissions", () => {
    const files = readdirSync(dir).sort();
    const result = restore();
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(output)).toEqual(original);
    if (process.platform !== "win32") expect(statSync(output).mode & 0o077).toBe(0);
    expectUnchangedFiles([...files, "restore.sql"].sort());
  });

  it("restores all legacy numbered parts in order even if passed in reverse", () => {
    const parts = backupParts(encrypted, new Date("2026-12-23T12:00:00Z"), Math.ceil(encrypted.length / 3));
    const paths = parts.map(part => {
      const path = join(dir, part.filename);
      writeFileSync(path, part.content, { mode: 0o600 });
      return path;
    });
    const files = readdirSync(dir).sort();
    const result = restore(paths.reverse());
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(output)).toEqual(original);
    expectUnchangedFiles([...files, "restore.sql"].sort());
  });

  it("does not replace an existing plaintext file or change its mode", () => {
    const previous = Buffer.from("existing synthetic restore");
    writeFileSync(output, previous, { mode: 0o644 });
    const mode = statSync(output).mode;
    const files = readdirSync(dir).sort();
    const result = restore();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("RESTORE_OUT");
    expect(readFileSync(output)).toEqual(previous);
    expect(statSync(output).mode).toBe(mode);
    expectUnchangedFiles(files);
  });

  it("does not replace the input backup or key if chosen as output", () => {
    const files = readdirSync(dir).sort();
    for (const path of [backup, key]) {
      const previous = readFileSync(path);
      const mode = statSync(path).mode;
      expect(restore([backup], path).status).toBe(1);
      expect(readFileSync(path)).toEqual(previous);
      expect(statSync(path).mode).toBe(mode);
    }
    expectUnchangedFiles(files);
  });

  it.skipIf(process.platform === "win32")("does not follow an existing output symlink", () => {
    symlinkSync(key, output);
    const previous = readFileSync(key);
    const files = readdirSync(dir).sort();
    expect(restore().status).toBe(1);
    expect(readFileSync(key)).toEqual(previous);
    expectUnchangedFiles(files);
  });

  it.skipIf(process.platform === "win32")("does not overwrite an existing output hardlink", () => {
    linkSync(key, output);
    const previous = readFileSync(key);
    const files = readdirSync(dir).sort();
    expect(restore().status).toBe(1);
    expect(readFileSync(key)).toEqual(previous);
    expectUnchangedFiles(files);
  });

  it("publishes exactly one complete output when two restores compete", async () => {
    const alternate = join(dir, "alternate.cfopbak");
    const alternateSql = Buffer.from("CREATE TABLE alternate (id int);\n-- end of backup\n");
    writeFileSync(alternate, encryptBackup(gzipSync(alternateSql), publicKey));
    const files = readdirSync(dir).sort();
    const run = (path: string) => new Promise<number | null>((resolve, reject) => {
      const child = spawn(process.execPath, ["--import", "tsx", cli, key, path], {
        env: { ...process.env, RESTORE_OUT: output },
        stdio: "ignore",
        timeout: 20_000,
      });
      child.once("error", reject);
      child.once("close", resolve);
    });
    const results = await Promise.all([run(backup), run(alternate)]);
    expect([...results].sort()).toEqual([0, 1]);
    expect(readFileSync(output)).toEqual(results[0] === 0 ? original : alternateSql);
    expectUnchangedFiles([...files, "restore.sql"].sort());
  });

  it("does not leave output or plaintext temporary files on authentication failure", () => {
    const truncated = join(dir, "truncated.cfopbak");
    writeFileSync(truncated, encrypted.subarray(0, encrypted.length - 1));
    const files = readdirSync(dir).sort();
    expect(restore([truncated]).status).toBe(1);
    expectUnchangedFiles(files);
  });

  it("does not leave output or plaintext temporary files with a missing part", () => {
    const parts = backupParts(encrypted, new Date("2026-12-23T12:00:00Z"), Math.ceil(encrypted.length / 3));
    const paths = parts.map(part => {
      const path = join(dir, part.filename);
      writeFileSync(path, part.content);
      return path;
    });
    const files = readdirSync(dir).sort();
    expect(restore([paths[0]!, paths[2]!]).status).toBe(1);
    expectUnchangedFiles(files);
    writeFileSync(output, "previous restore");
    const existingFiles = readdirSync(dir).sort();
    expect(restore([paths[0]!, paths[2]!]).status).toBe(1);
    expect(readFileSync(output, "utf8")).toBe("previous restore");
    expectUnchangedFiles(existingFiles);
  });
});
