// Connection options for mysql2, shared by the server, the migration script and the demo seed.
//
// MySQL 8 signs in with caching_sha2_password. Right after the database restarts its cache is
// empty, and a connection without TLS then has to fetch the server's RSA key, which mysql2 only
// does when allowPublicKeyRetrieval is on. Without it every deploy after a database restart fails
// its migration and the site stays down. The key fetch is only risky on a network someone could
// sit in the middle of, so it is turned on for Railway's private network (encrypted between
// services) and the local machine, and elsewhere only when DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true.

const PRIVATE_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function isPrivateDatabaseHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  return PRIVATE_HOSTS.has(host) || host.endsWith(".railway.internal");
}

export function mysqlOptions(url, env = process.env) {
  let hostname = "";
  try {
    hostname = new URL(url).hostname;
  } catch {
    // A malformed URL is left for mysql2 to report.
  }
  const allow = env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true" || isPrivateDatabaseHost(hostname);
  return allow ? { uri: url, allowPublicKeyRetrieval: true } : { uri: url };
}
