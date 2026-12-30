// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { translate } from "@/lib/i18n";
import { RoomRoundPanel } from "./RoomRoundPanel";

vi.mock("@/components/common/SolveTimer", () => ({ SolveTimer: ({ inspectionEnabled }: { inspectionEnabled?: boolean }) => <div data-inspection={String(inspectionEnabled)}>timer</div> }));
vi.mock("@/components/common/PuzzleScramblePreview", () => ({ PuzzleScramblePreview: () => null }));

const props = () => ({
  status: "active" as const,
  isHost: false,
  isSpectator: false,
  roundLimit: 5,
  freePlay: false,
  canStart: false,
  currentRound: 1,
  eventId: "333" as const,
  multiBlindCubes: 2,
  activeRound: { id: 3, sequence: 1, scramble: "R U", scrambleBundle: ["R U"] },
  submitted: false,
  myResultLabel: "",
  pendingMultiBlind: null,
  multiBlindSolved: 0,
  onMultiBlindSolvedChange: vi.fn(),
  onComplete: vi.fn(),
  onStartRound: vi.fn(),
  onFinish: vi.fn(),
  onSubmitMultiBlind: vi.fn(),
  startPending: false,
  finishPending: false,
  submitPending: false,
  submittedCount: 0,
  playerCount: 3,
  draft: null,
  onDraftPenalty: vi.fn(),
  onSubmitDraft: vi.fn(),
  waitingNames: ["Bảo", "Chi"],
});

afterEach(cleanup);

describe("RoomRoundPanel", () => {
  it("phòng BLD không đếm giờ quan sát, nội dung khác thì có", () => {
    for (const [eventId, expected] of [["333bf", "false"], ["333mbf", "false"], ["333", "true"]] as const) {
      render(
        <LanguageProvider>
          <RoomRoundPanel {...props()} eventId={eventId} />
        </LanguageProvider>
      );
      expect(screen.getByText("timer")).toHaveAttribute("data-inspection", expected);
      cleanup();
    }
  });

  it("lượt vừa giải thay đồng hồ bằng bước chọn phạt rồi nộp", async () => {
    const user = userEvent.setup();
    const given = props();
    render(
      <LanguageProvider>
        <RoomRoundPanel {...given} draft={{ elapsedMs: 12_000, inspectionMs: 0, automaticPenalty: "none", penalty: "+2" }} />
      </LanguageProvider>
    );
    expect(screen.queryByText("timer")).toBeNull();
    expect(screen.getByText("00:14.00+")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "DNF" }));
    expect(given.onDraftPenalty).toHaveBeenCalledWith("DNF");
    await user.click(screen.getByRole("button", { name: translate("vi", "daily.submit") }));
    expect(given.onSubmitDraft).toHaveBeenCalled();
  });

  it.each([
    [5, 5, 50 * 60_000 + 1000, 5, 0, true],
    [5, 5, 50 * 60_000, 5, 0, false],
    [4, 1, 25 * 60_000, -2, 3, true],
    [4, 2, 25 * 60_000, 0, 2, false],
  ])("cho biết DNF trước khi nộp Multi-BLD %i/%i (%i ms)", async (attempted, solved, elapsedMs, score, unsolved, dnf) => {
    const user = userEvent.setup();
    const given = props();
    render(<LanguageProvider><RoomRoundPanel {...given} eventId="333mbf" multiBlindCubes={attempted}
      multiBlindSolved={solved} pendingMultiBlind={{ elapsedMs, inspectionMs: 0, automaticPenalty: "none" }} /></LanguageProvider>);
    expect(screen.getByText(translate("vi", "rooms.round.mbldScore", { score, unsolved }), { exact: false })).toBeInTheDocument();
    const warning = screen.queryByText(translate("vi", "timer.multiBlindDnf").trim(), { exact: false });
    if (dnf) expect(warning).toBeVisible();
    else expect(warning).toBeNull();
    await user.click(screen.getByRole("button", { name: translate("vi", "rooms.round.mbldSubmit") }));
    expect(given.onSubmitMultiBlind).toHaveBeenCalledOnce();
  });

  it("đã nộp thì hiện tên người còn chưa nộp", () => {
    render(
      <LanguageProvider>
        <RoomRoundPanel {...props()} submitted myResultLabel="00:12.00" />
      </LanguageProvider>
    );
    expect(screen.getByText(translate("vi", "rooms.round.waitingNames", { names: "Bảo, Chi" }))).toBeInTheDocument();
  });

  it("phòng chưa bắt đầu có nút gửi link mời", async () => {
    const user = userEvent.setup();
    const onInvite = vi.fn();
    render(
      <LanguageProvider>
        <RoomRoundPanel {...props()} status="waiting" activeRound={null} currentRound={0} onInvite={onInvite} />
      </LanguageProvider>
    );
    await user.click(screen.getByRole("button", { name: translate("vi", "rooms.round.invite") }));
    expect(onInvite).toHaveBeenCalled();
  });
});
