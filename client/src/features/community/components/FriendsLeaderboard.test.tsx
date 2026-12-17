// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { screen, within } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { FriendsLeaderboard } from "./FriendsLeaderboard";

const person = (id: number, displayName: string) => ({ id, displayName, avatarUrl: "", wcaId: null, isPrivate: false });
let board: unknown = null;

vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
  friends: { leaderboard: { useQuery: () => ({ isPending: false, isError: false, data: board }) } },
}));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));

const view = () => {
  localStorage.setItem("cfop-language", "vi");
  render(<LanguageProvider><FriendsLeaderboard /></LanguageProvider>);
};

afterEach(cleanup);

describe("FriendsLeaderboard", () => {
  it("lists ranks with WCA style times and marks my row", () => {
    board = {
      eventId: "333",
      type: "single",
      friendCount: 2,
      rows: [
        { rank: 1, person: person(2, "Quốc Bảo"), valueMs: 9840, isMe: false },
        { rank: 2, person: person(1, "Tuấn"), valueMs: 65520, isMe: true },
      ],
    };
    view();
    const items = within(screen.getByRole("list", { name: /Bạn bè xếp hạng/ })).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("1QBQuốc Bảo9.84");
    expect(items[1]).toHaveTextContent("2TBạn1:05.52");
    expect(screen.getByRole("button", { name: "Mời bạn bè vào phòng thi đấu" })).toBeInTheDocument();
  });

  it("asks to add friends when there are none", () => {
    board = { eventId: "333", type: "single", friendCount: 0, rows: [] };
    view();
    expect(screen.getByText("Kết bạn để so thành tích với nhau.")).toBeInTheDocument();
  });
});
