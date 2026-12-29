import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { recheckAccountOnExpiry, resetOnAccountChange } from "./resetOnAccountChange";

const me = [["cfopAccount", "me"], { type: "query" }];
const today = [["daily", "today"], { type: "query" }];

describe("resetOnAccountChange", () => {
  it("drops the previous account's data when the signed-in account changes", () => {
    const client = new QueryClient();
    resetOnAccountChange(client);
    client.setQueryData(me, { id: 1 });
    client.setQueryData(today, "của người 1");
    client.setQueryData(me, { id: 1 });
    expect(client.getQueryData(today)).toBe("của người 1");
    client.setQueryData(me, null);
    expect(client.getQueryData(today)).toBeUndefined();
    client.setQueryData(today, "khách");
    client.setQueryData(me, { id: 2 });
    expect(client.getQueryData(today)).toBeUndefined();
    expect(client.getQueryData(me)).toEqual({ id: 2 });
  });

  it("clears province suggestions on both direct account switches and logout", () => {
    const client = new QueryClient();
    resetOnAccountChange(client);
    const province = [["social", "provinceSuggestions"], { type: "query" }];
    client.setQueryData(me, { id: 1 });
    client.setQueryData(province, { viewerId: 1, status: "ready", people: [{ id: 3 }] });
    client.setQueryData(me, { id: 2 });
    expect(client.getQueryData(province)).toBeUndefined();
    client.setQueryData(province, { viewerId: 2, status: "ready", people: [{ id: 4 }] });
    client.setQueryData(me, null);
    expect(client.getQueryData(province)).toBeUndefined();
  });

});

describe("recheckAccountOnExpiry", () => {
  const failing = (client: QueryClient, message: string) =>
    client.fetchQuery({ queryKey: today, queryFn: () => Promise.reject(new Error(message)), retry: false }).catch(() => undefined);

  it("asks who is signed in again only when a request is refused because the session is gone", async () => {
    const client = new QueryClient();
    recheckAccountOnExpiry(client);
    client.setQueryData(me, { id: 1 });
    await failing(client, "offline");
    expect(client.getQueryState(me)?.isInvalidated).toBe(false);
    await failing(client, "CFOP_ACCOUNT_REQUIRED");
    expect(client.getQueryState(me)?.isInvalidated).toBe(true);
  });

  it("does nothing for a guest", async () => {
    const client = new QueryClient();
    recheckAccountOnExpiry(client);
    client.setQueryData(me, null);
    await failing(client, "CFOP_ACCOUNT_REQUIRED");
    expect(client.getQueryState(me)?.isInvalidated).toBe(false);
  });
});
