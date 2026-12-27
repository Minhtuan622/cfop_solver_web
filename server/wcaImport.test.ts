import { generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import { packJson, unpackJson } from "./db/packed";
import { DEFAULT_IMPORT_REPOSITORY, GITHUB_ISSUER, verifyWorkflowToken, WCA_IMPORT_AUDIENCE } from "./services/wcaExport/githubOidc";

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const keys = async () => [{ ...publicKey.export({ format: "jwk" }), kid: "k1" }];
const now = 1_800_000_000_000;

function token(claims: Record<string, unknown> = {}) {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const body = `${encode({ alg: "RS256", kid: "k1" })}.${encode({
    iss: GITHUB_ISSUER,
    aud: WCA_IMPORT_AUDIENCE,
    repository: DEFAULT_IMPORT_REPOSITORY,
    ref: "refs/heads/main",
    job_workflow_ref: `${DEFAULT_IMPORT_REPOSITORY}/.github/workflows/wca-export.yml@refs/heads/main`,
    exp: now / 1000 + 300,
    ...claims,
  })}`;
  return `${body}.${sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")}`;
}

describe("GitHub workflow token", () => {
  it("accepts the import workflow on main", async () => {
    await expect(verifyWorkflowToken(token(), { keys, now })).resolves.toBe(true);
  });
  it.each([
    ["another repository", { repository: "someone/else" }],
    ["another branch", { ref: "refs/heads/feature" }],
    ["another workflow", { job_workflow_ref: `${DEFAULT_IMPORT_REPOSITORY}/.github/workflows/ci.yml@refs/heads/main` }],
    ["another audience", { aud: "https://github.com/Minhtuan622" }],
    ["an expired token", { exp: now / 1000 - 1 }],
  ])("refuses %s", async (_name, claims) => {
    await expect(verifyWorkflowToken(token(claims), { keys, now })).resolves.toBe(false);
  });
  it("refuses a changed signature and junk", async () => {
    const [head, , signature] = token().split(".");
    const forged = `${head}.${token({ exp: now / 1000 + 999 }).split(".")[1]}.${signature}`;
    await expect(verifyWorkflowToken(forged, { keys, now })).resolves.toBe(false);
    await expect(verifyWorkflowToken("abc", { keys, now })).resolves.toBe(false);
  });
});

describe("compressed JSON storage", () => {
  const value = { history: Array.from({ length: 2000 }, (_, i) => ({ id: i, ms: 12_345, scramble: "R U R' U' F2 L D" })) };

  it("round trips and takes far less room", async () => {
    const stored = await packJson(value);
    expect(JSON.stringify(stored).length).toBeLessThan(JSON.stringify(value).length / 5);
    await expect(unpackJson(stored)).resolves.toEqual(value);
  });
  it("still reads rows saved before compression", async () => {
    await expect(unpackJson(value)).resolves.toBe(value);
  });
});
