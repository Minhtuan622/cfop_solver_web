// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CaseDiscussionLink } from "@/features/cfop/components/CaseDiscussionLink";
import { CompResultsShare } from "./CompResultsShare";
const { state, copy } = vi.hoisted(() => ({ state: { native: false }, copy: vi.fn(async (_text: string) => true) }));
vi.mock("@/lib/nativeApp", () => ({ isNativeApp: () => state.native, publicOrigin: () => "https://public.example" }));
vi.mock("@/lib/copyText", () => ({ copyText: copy }));
afterEach(cleanup);
it.each([false, true])("keeps native/web share links canonical (native=%s)", async native => {
  localStorage.setItem("cfop-language", "en");
  state.native = native;
  copy.mockClear();
  const path = "/community/g/5/comps/7?view=results&event=222";
  render(<LanguageProvider><CaseDiscussionLink item={{ id: "OLL-26", family: "oll" }} /><CompResultsShare shareHref={path} manageHref="/community/g/5/comps/7?event=222" canManage readOnly={false} joinPolicy="invite" /></LanguageProvider>);
  const discussion = screen.getByRole("link", { name: /Discuss OLL-26/ });
  expect(discussion).toHaveAttribute("href", `${native ? "https://public.example" : ""}/community/tag/cfop_333_oll_26`);
  expect(discussion).toHaveAttribute("rel", "noopener noreferrer");
  expect(screen.getByRole("link", { name: "Open read-only view" })).toHaveAttribute("href", path);
  expect(screen.getByText(/Invite-only group/)).toBeVisible();
  expect(copy).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Copy results link" }));
  await waitFor(() => expect(copy).toHaveBeenCalledWith(`https://public.example${path}`));
});
