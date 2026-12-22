// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { fireEvent, screen, within } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { RoomLobby } from "./RoomLobby";

vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
    competition: {
      leaderboard: {
        useQuery: () => ({
          isLoading: false,
          data: { players: [{ accountId: 7, displayName: "Lê Hoàng Nam", avatarUrl: null, points: 111, wins: 8, rooms: 13, rank: 1 }] },
        }),
      },
    },
    cfopAccount: { me: { useQuery: () => ({ data: { id: 7 } }) } },
  },));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));;

const base = () => ({
  name: "",
  onNameChange: vi.fn(),
  eventId: "333" as const,
  onEventIdChange: vi.fn(),
  format: "ao5" as "ao5" | "free",
  onFormatChange: vi.fn(),
  maxPlayers: 8,
  onMaxPlayersChange: vi.fn(),
  multiBlindCubes: 2,
  onMultiBlindCubesChange: vi.fn(),
  joinCode: "",
  onJoinCodeChange: vi.fn(),
  createPending: false,
  joinPending: false,
  myRooms: [
    { id: 1, code: "E2E701", name: "Phòng luyện tối thứ Sáu", eventId: "333", status: "active" as const, format: "ao5" },
    { id: 2, code: "ZZ9", name: "Thi sáng", eventId: "444", status: "finished" as const, format: "best_of_3" },
  ],
  myRoomsPending: false,
  onCreate: vi.fn(),
  onJoin: vi.fn(),
  error: "",
});

const view = (props = base()) => {
  localStorage.setItem("cfop-language", "vi");
  render(<LanguageProvider><RoomLobby {...props} /></LanguageProvider>);
  return props;
};

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("RoomLobby", () => {
  it("phòng của bạn đứng đầu, link tới từng phòng và báo phòng đang thi", () => {
    view();
    const mine = screen.getByRole("region", { name: "Phòng của bạn" });
    const links = within(mine).getAllByRole("link");
    expect(links.map(link => link.getAttribute("href"))).toEqual(["/rooms/E2E701", "/rooms/ZZ9"]);
    expect(within(mine).getByText("Đang thi")).toBeInTheDocument();
    expect(within(mine).getByText(/Best of 3 · Đã kết thúc/)).toBeInTheDocument();
  });

  it("form tạo phòng gọn: tên và loại khối, thể thức nằm trong Tuỳ chọn; gửi form gọi onCreate", () => {
    const props = view();
    expect(screen.getByLabelText(/Tên phòng/)).toBeInTheDocument();
    expect(screen.getByText("Tuỳ chọn: thể thức, số người")).toBeInTheDocument();
    fireEvent.submit(screen.getByLabelText(/Tên phòng/).closest("form")!);
    expect(props.onCreate).toHaveBeenCalled();
  });

  it("nhập mã rồi gửi form gọi onJoin; chưa có phòng thì hiện câu rỗng", () => {
    const props = base();
    props.myRooms = [];
    view(props);
    expect(screen.getByText(/Chưa có phòng\./)).toBeInTheDocument();
    fireEvent.submit(screen.getByLabelText(/Mã phòng/).closest("form")!);
    expect(props.onJoin).toHaveBeenCalled();
  });

  it("top 3 tuần này kèm hạng của bạn", () => {
    view();
    expect(screen.getByText("Bạn đứng hạng 1 · 111 điểm")).toBeInTheDocument();
  });

  it("chọn chế độ Multiplayer gọi onFormatChange('free') và ẩn thể thức; quay lại thi đấu theo thể thức", () => {
    const props = view();
    fireEvent.click(screen.getByRole("button", { name: "Multiplayer" }));
    expect(props.onFormatChange).toHaveBeenCalledWith("free");
    cleanup();
    const free = { ...base(), format: "free" as const };
    view(free);
    expect(screen.getByText(/không giới hạn scramble/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Thể thức")).not.toBeInTheDocument();
    expect(screen.getByText("Tuỳ chọn: số người")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Thi đấu theo thể thức" }));
    expect(free.onFormatChange).toHaveBeenCalledWith("ao5");
  });
});

describe("RoomLobby nhiều phòng", () => {
  it("chỉ hiện 5 phòng đầu và phòng đang thi, bấm để xem hết", () => {
    const myRooms = Array.from({ length: 8 }, (_, index) => ({ id: index + 1, code: `R${index}`, name: `Phòng ${index}`, eventId: "333", status: (index === 7 ? "active" : "finished") as "active" | "finished", format: "ao5" }));
    view({ ...base(), myRooms });
    expect(screen.queryByText("Phòng 5")).toBeNull();
    expect(screen.getByText("Phòng 7")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Xem thêm 2 phòng" }));
    expect(screen.getByText("Phòng 5")).toBeInTheDocument();
  });
});
