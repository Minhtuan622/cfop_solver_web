import { createPublicKey, verify, type JsonWebKeyInput } from "node:crypto";

/**
 * Xác thực token OIDC mà GitHub Actions cấp cho một workflow, để job nhập dữ liệu gọi được web mà không
 * cần lưu khóa bí mật ở đâu. Chỉ workflow wca-export.yml trên nhánh main của repo này được chấp nhận.
 */
export const GITHUB_ISSUER = "https://token.actions.githubusercontent.com";
export const WCA_IMPORT_AUDIENCE = "cfop-wca-import";
export const DEFAULT_IMPORT_REPOSITORY = "Minhtuan622/cfop_solver_web";

type Key = JsonWebKeyInput["key"] & { kid?: string };

const KEY_REFRESH_GAP_MS = 60_000;
let cachedKeys: Key[] = [];
let fetchedAt = 0;

async function fetchGithubKeys(kid: string): Promise<Key[]> {
  if (cachedKeys.some(key => key.kid === kid) || Date.now() - fetchedAt < KEY_REFRESH_GAP_MS) return cachedKeys;
  fetchedAt = Date.now();
  const response = await fetch(`${GITHUB_ISSUER}/.well-known/jwks`, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`GitHub JWKS failed: HTTP ${response.status}`);
  cachedKeys = ((await response.json()) as { keys: Key[] }).keys;
  return cachedKeys;
}

const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;

export async function verifyWorkflowToken(
  token: string,
  { repository = process.env.WCA_IMPORT_REPOSITORY || DEFAULT_IMPORT_REPOSITORY, keys = fetchGithubKeys, now = Date.now() } = {}
): Promise<boolean> {
  try {
    const [head, body, signature] = token.split(".");
    if (!head || !body || !signature) return false;
    const header = decode(head);
    if (header.alg !== "RS256" || typeof header.kid !== "string") return false;
    const jwk = (await keys(header.kid)).find(key => key.kid === header.kid);
    if (!jwk) return false;
    const signed = verify("RSA-SHA256", Buffer.from(`${head}.${body}`), createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(signature, "base64url"));
    if (!signed) return false;
    const claims = decode(body);
    const seconds = now / 1000;
    return (
      claims.iss === GITHUB_ISSUER &&
      claims.aud === WCA_IMPORT_AUDIENCE &&
      claims.repository === repository &&
      claims.ref === "refs/heads/main" &&
      claims.job_workflow_ref === `${repository}/.github/workflows/wca-export.yml@refs/heads/main` &&
      typeof claims.exp === "number" &&
      claims.exp > seconds &&
      (typeof claims.nbf !== "number" || claims.nbf <= seconds + 60)
    );
  } catch {
    return false;
  }
}
