import { expect, test } from "@playwright/test";

test("History keeps session and range analytics aligned after remote session metadata arrives", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.setFixedTime(new Date("2026-12-28T12:00:00Z"));
  await page.addInitScript(() => {
    // Seed once; a real reload must retain the refreshed rows and view state.
    if (sessionStorage.getItem("history-sync-fixture")) return;
    sessionStorage.setItem("history-sync-fixture", "1");
    const now = Date.now(), day = 86400000;
    const common = { eventId: "333", input: "R U", inputKind: "scramble", inspectionMs: 0, moves: 0, solution: "", note: "", tags: [], phaseSplits: [], source: "manual", penalty: "none" };
    const rows = [30000, 28000, 26000, 24000, 22000, 20000].map((elapsedMs, i) => ({
      ...common, id: "default" + i, elapsedMs, createdAt: now - (i < 3 ? 8 : 1) * day + i * 1000,
    })).reverse();
    localStorage.setItem("cfop-language", "en");
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(rows));
    localStorage.setItem("cfop-solve-sessions-v1", JSON.stringify([{ id: "local-session", name: "Other local session", eventId: "333", kind: "normal", createdAt: now - day }]));
  });
  await page.goto("/history");
  await page.getByLabel("Filter by session").click();
  await page.getByRole("option", { name: "Default", exact: true }).click();
  await page.getByLabel("Time range").click();
  await page.getByRole("option", { name: "Last 7 days", exact: true }).click();
  const defaultValid = page.getByRole("button", { name: /Valid solves\s*3\/3/ });
  await expect(defaultValid).toBeVisible();
  await expect(page.getByText(/Last 3 solves, 20.00s to 24.00s.*latest ao5 24.00s/)).toBeVisible();
  await page.getByRole("button", { name: /Record journey/ }).click();
  const journey = page.getByRole("region", { name: "Record journey" });
  await expect(journey.getByText("Broke your single record 2 times and ao5 0 times")).toBeVisible();

  // Match the app's cloud-apply storage writes and notification locally.
  await page.evaluate(() => {
    const now = Date.now(), day = 86400000;
    const current = JSON.parse(localStorage.getItem("cfop-solve-history-v1")!);
    const remote = [10000, 9000, 8000, 7000, 6000, 5000].map((elapsedMs, i) => ({
      ...current[0], id: "remote" + i, sessionId: "remote-session", elapsedMs,
      createdAt: now - day / 2 + i * 1000, penalty: i === 1 ? "DNF" : "none",
    })).reverse();
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([...remote, ...current]));
    const sessions = JSON.parse(localStorage.getItem("cfop-solve-sessions-v1")!);
    localStorage.setItem("cfop-solve-sessions-v1", JSON.stringify([...sessions, { id: "remote-session", name: "Remote session", eventId: "333", kind: "normal", createdAt: now - 2 * day }]));
    window.dispatchEvent(new Event("cfop-cloud-state-changed"));
  });
  const raw = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
  await expect(defaultValid).toBeVisible();
  await page.getByLabel("Filter by session").click();
  await page.getByRole("option", { name: "Remote session", exact: true }).click();
  const remoteValid = page.getByRole("button", { name: /Valid solves\s*5\/6/ });
  await expect(remoteValid).toBeVisible();
  await expect(page.getByText(/Last 6 solves, 5.00s to 10.00s.*latest ao5 7.00s/)).toBeVisible();
  await expect(journey.getByText("Broke your single record 4 times and ao5 1 times")).toBeVisible();
  await page.reload();
  await expect(remoteValid).toBeVisible();
  await expect(page.getByLabel("Filter by session")).toContainText("Remote session");
  await expect(page.getByLabel("Time range")).toContainText("Last 7 days");
  await page.getByLabel("Filter by session").click();
  await page.getByRole("option", { name: "Default", exact: true }).click();
  await expect(defaultValid).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(raw);
});
