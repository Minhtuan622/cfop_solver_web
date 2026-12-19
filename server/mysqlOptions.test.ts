import { describe, expect, it } from "vitest";
import { isPrivateDatabaseHost, mysqlOptions } from "../scripts/mysqlOptions.mjs";

describe("mysqlOptions", () => {
  it("lets MySQL hand over its RSA key on Railway's private network", () => {
    expect(mysqlOptions("mysql://u:p@mysql.railway.internal:3306/railway", {})).toEqual({
      uri: "mysql://u:p@mysql.railway.internal:3306/railway",
      allowPublicKeyRetrieval: true,
    });
  });

  it("does the same on the local machine", () => {
    expect(isPrivateDatabaseHost("localhost")).toBe(true);
    expect(isPrivateDatabaseHost("127.0.0.1")).toBe(true);
    expect(mysqlOptions("mysql://u:p@127.0.0.1/x", {}).allowPublicKeyRetrieval).toBe(true);
  });

  it("keeps it off for a public host unless asked", () => {
    const url = "mysql://u:p@shuttle.proxy.rlwy.net:12345/railway";
    expect(mysqlOptions(url, {})).toEqual({ uri: url });
    expect(mysqlOptions(url, { DB_ALLOW_PUBLIC_KEY_RETRIEVAL: "true" }).allowPublicKeyRetrieval).toBe(true);
    expect(isPrivateDatabaseHost("evil.railway.internal.example.com")).toBe(false);
  });

  it("leaves a malformed URL to mysql2", () => {
    expect(mysqlOptions("not a url", {})).toEqual({ uri: "not a url" });
  });
});
