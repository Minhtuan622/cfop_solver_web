import { createHash } from "node:crypto";
import { closeSync, existsSync, lstatSync, openSync, readFileSync, readdirSync, readSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

export const sha256Bytes = (bytes: Buffer | string) => createHash("sha256").update(bytes).digest("hex");
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const clipSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/),
  split: z.enum(["development", "holdout"]),
  consent: z.boolean(),
  videoSha256: digest,
  labelSha256: digest,
});
const schema = z.object({
  version: z.literal(2),
  mode: z.enum(["recorded", "fixture"]),
  status: z.enum(["declared-independent-review-consistent", "fixture-only-not-real-evidence"]),
  clips: z.array(clipSchema).min(1),
});
export type FrozenInput = { manifestSha256: string; labelSha256: string; videoSha256: string };

function ordinaryFile(file: string) {
  if (!lstatSync(file).isFile()) throw new Error("Frozen split requires regular local files: " + path.basename(file));
  return file;
}
function localBytes(file: string) {
  return readFileSync(ordinaryFile(file));
}
function hashLocalFile(file: string) {
  const fd = openSync(ordinaryFile(file), "r");
  const hash = createHash("sha256");
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  try {
    for (let count; (count = readSync(fd, buffer, 0, buffer.length, null)) > 0;) hash.update(buffer.subarray(0, count));
    return hash.digest("hex");
  } finally {
    closeSync(fd);
  }
}

/** The local manifest binds the entire frozen cohort, not only surviving labels.
 * This detects changed/missing inputs and accidental stale predictions, not forged
 * human review or a maliciously rewritten manifest. Legacy generic kits remain
 * available for diagnostics, but cannot qualify as a recorded strict benchmark. */
export function verifyFrozenSplit(directory: string, required = false) {
  const dir = path.resolve(directory);
  const split = path.basename(dir);
  const manifestFile = path.join(path.dirname(dir), "validation.json");
  if ((split !== "development" && split !== "holdout") || !existsSync(manifestFile)) {
    if (required) throw new Error("Expected frozen development/holdout with validation.json; stage again before benchmarking");
    return null;
  }
  const raw = localBytes(manifestFile);
  const manifest = schema.safeParse(JSON.parse(raw.toString("utf8")));
  if (!manifest.success) throw new Error("Invalid or legacy frozen manifest; stage again with ground-truth.mts");
  const { mode, status, clips } = manifest.data;
  if (status !== (mode === "recorded" ? "declared-independent-review-consistent" : "fixture-only-not-real-evidence")
    || (mode === "recorded" && clips.some(c => !c.consent))
    || new Set(clips.map(c => c.id)).size !== clips.length) throw new Error("Invalid frozen manifest provenance");
  const expected = clips.filter(c => c.split === split).sort((a, b) => a.id.localeCompare(b.id));
  const files = readdirSync(dir).filter(f => f.endsWith(".json") || f.endsWith(".webm")).sort();
  const wanted = expected.flatMap(c => [c.id + ".json", c.id + ".webm"]).sort();
  if (!expected.length || JSON.stringify(files) !== JSON.stringify(wanted)) {
    throw new Error("Frozen split membership mismatch (missing or extra label/clip); stage again before benchmarking");
  }
  const manifestSha256 = sha256Bytes(raw);
  const entries = new Map<string, { labelBytes: Buffer; input: FrozenInput }>();
  for (const c of expected) {
    const labelBytes = localBytes(path.join(dir, c.id + ".json"));
    if (sha256Bytes(labelBytes) !== c.labelSha256 || hashLocalFile(path.join(dir, c.id + ".webm")) !== c.videoSha256) {
      throw new Error("Frozen split hash mismatch: " + c.id);
    }
    const label = JSON.parse(labelBytes.toString("utf8"));
    if (label.id !== c.id || label.source !== (mode === "recorded" ? "recorded" : "synthetic") || label.video?.file !== c.id + ".webm") {
      throw new Error("Frozen label provenance mismatch: " + c.id);
    }
    entries.set(c.id, { labelBytes, input: { manifestSha256, labelSha256: c.labelSha256, videoSha256: c.videoSha256 } });
  }
  return { mode, split, manifestSha256, entries };
}
