// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { translate } from "@/lib/i18n";
import { FEATURE_FINDER_GROUPS, filterFinderGroups, visibleFinderGroups } from "./featureFinderDestinations";
import { FeatureFinder } from "./FeatureFinder";

const t = (key: string) => translate("vi", key);
const all = () => FEATURE_FINDER_GROUPS.flatMap(group => group.entries);
const paths = (entries: ReturnType<typeof all>) => entries.map(entry => entry.href);

afterEach(() => {
  cleanup();
  window.history.pushState({}, "", "/");
});

describe("global feature registry", () => {
  it("covers every ordinary static App route (aliases and payload-only routes documented)", () => {
    const app = readFileSync("client/src/App.tsx", "utf8");
    const routePaths = [...app.matchAll(/<Route\s+path="([^"]+)"/g)].map(match => match[1]);
    // Redirects, 404, and replay require a valid shared payload; history is its entry point.
    const exceptions = new Set(["/study", "/about-us", "/support", "/challenge", "/leaderboard", "/records", "/404", "/replay"]);
    const registered = new Set(paths(all()).map(href => href.split(/[?#]/)[0]));
    const missing = routePaths.filter(route => !route.includes(":") && !exceptions.has(route) && !registered.has(route));
    expect(missing).toEqual([]);
    expect(paths(all())).toContain("/history");
    expect(new Set(paths(all())).size).toBe(paths(all()).length);
    expect(all()).toHaveLength(76);
  });

  it("lists real deep links for study, WCA, backup and settings, in one selection", () => {
    const hrefs = paths(all());
    for (const lane of ["lastlayer", "bld", "cfop", "2x2", "pyraminx", "skewb", "roux", "sq1", "4x4", "5x5", "fto", "fto2"]) expect(hrefs).toContain(`/learn/review?lane=${lane}`);
    for (const view of ["records", "recent", "history", "stats"]) expect(hrefs).toContain(`/wca?tab=rankings&view=${view}`);
    for (const group of ["solver", "timer", "study", "appearance", "privacy", "account"]) expect(hrefs).toContain(`/settings?group=${group}`);
    expect(hrefs).toContain("/history?backup");
    expect(hrefs).toContain("/history?view=ao5");
    expect(hrefs).toContain("/history?view=activity");
    expect(hrefs).toContain("/timer?view=case-trend");
    expect(hrefs).toContain("/learn/review?lane=bld&memo");
    expect(hrefs).toContain("/wca/compare");
    expect(hrefs).toContain("/learn/keyhole?example=fr");
    expect(hrefs).toContain("/learn/keyhole?example=pseudo");
    expect(hrefs).toContain("/profile?view=competitions");
    expect(hrefs).not.toContain("/profile#wca-competitions");
  });

  it("searches Vietnamese without accents, English aliases, and multiword group terms", () => {
    const groups = visibleFinderGroups({ signedIn: false, admin: false, wide: false });
    const search = (query: string) => paths(filterFinderGroups(groups, query, t).flatMap(group => [...group.entries]));
    expect(search("bam gio")).toContain("/timer");
    expect(search("huan luyen")).toContain("/coach");
    expect(search("keyhole f2l")).toEqual(["/learn/keyhole?example=fr"]);
    expect(search("pseudo f2l")).toEqual(["/learn/keyhole?example=pseudo"]);
    expect(search("keyhole")).toEqual(["/learn/keyhole?example=fr"]);
    expect(search("multislot")).toEqual(["/learn/keyhole?example=pseudo"]);
    expect(search("/learn/keyhole?example=fr")).toEqual(["/learn/keyhole?example=fr"]);
    expect(search("/learn/keyhole?example=pseudo")).toEqual(["/learn/keyhole?example=pseudo"]);
    const searchEn = (query: string) => paths(filterFinderGroups(groups, query, key => translate("en", key)).flatMap(group => [...group.entries]));
    expect(searchEn("keyhole f2l")).toEqual(["/learn/keyhole?example=fr"]);
    expect(searchEn("pseudo f2l")).toEqual(["/learn/keyhole?example=pseudo"]);
    expect(search("sao luu cstimer")).toEqual(["/history?backup"]);
    expect(search("lich luyen tap")).toEqual(["/history?view=activity"]);
    expect(searchEn("time of day")).toEqual(["/history?view=activity"]);
    expect(search("ao5 du bao")).toEqual(["/history?view=ao5"]);
    expect(search("xu huong luyen case")).toEqual(["/timer?view=case-trend"]);
    expect(search("timed case practice trend")).toEqual(["/timer?view=case-trend"]);
    expect(search("wca so sanh")).toContain("/wca/compare");
    expect(search("bld memo")).toContain("/learn/review?lane=bld&memo");
    expect(search("cai dat timer")).toContain("/settings?group=timer");
    expect(search("zzzzzz")).toEqual([]);
    for (const entry of all()) for (const language of ["vi", "en"] as const) expect(translate(language, entry.labelKey)).not.toBe(entry.labelKey);
  });

  it("does not expose admin, personal settings or wide-only layout for a guest on a phone", () => {
    const guest = paths(visibleFinderGroups({ signedIn: false, admin: false, wide: false }).flatMap(group => [...group.entries]));
    for (const href of ["/admin", "/profile", "/profile?view=competitions", "/settings?group=account", "/settings?group=privacy", "/community?layout=1"]) expect(guest).not.toContain(href);
    const account = paths(visibleFinderGroups({ signedIn: true, admin: false, wide: true }).flatMap(group => [...group.entries]));
    expect(account).toContain("/profile");
    expect(account).toContain("/profile?view=competitions");
    expect(account).toContain("/community?layout=1");
    expect(account).not.toContain("/admin");
    expect(paths(visibleFinderGroups({ signedIn: true, admin: true, wide: true }).flatMap(group => [...group.entries]))).toContain("/admin");
  });
});

describe("FeatureFinder", () => {
  it("opens the signed-in competitions view directly from the catalogue", async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    render(<FeatureFinder signedIn onNavigate={onNavigate} onClose={vi.fn()} />);
    const search = screen.getByRole("searchbox");
    await user.type(search, "giai cua toi wca");
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Giải của tôi" }).getAttribute("href")).toBe("/profile?view=competitions");
    await user.keyboard("{Enter}");
    expect(window.location.pathname + window.location.search).toBe("/profile?view=competitions");
    expect(onNavigate).toHaveBeenCalledOnce();
  });

  it("starts with direct links and filters on typing, then navigates in a single selection", async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    const onClose = vi.fn();
    render(<FeatureFinder onNavigate={onNavigate} onClose={onClose} />);
    expect(within(screen.getByRole("region", { name: "Luyện tập" })).getByRole("link", { name: "Rubik Coach" }).getAttribute("href")).toBe("/coach");
    expect(within(screen.getByRole("region", { name: "Cài đặt và hồ sơ" })).getByRole("link", { name: /^Cài đặt$/ }).getAttribute("href")).toBe("/settings");
    const search = screen.getByRole("searchbox");
    await user.type(search, "sao luu cstimer");
    expect(screen.getAllByRole("link")).toHaveLength(1);
    await user.keyboard("{Enter}");
    expect(window.location.pathname + window.location.search).toBe("/history?backup");
    expect(onNavigate).toHaveBeenCalledOnce();
    await user.clear(search);
    await user.type(search, "zzzzzz");
    expect(screen.getByRole("status").textContent).toContain("Không tìm thấy");
    await user.click(screen.getByRole("button", { name: "Đóng" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
