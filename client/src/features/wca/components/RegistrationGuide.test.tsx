import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { CompetitionInfo } from "../lib/myCompetitions";
import { RegistrationGuide } from "./RegistrationGuide";

vi.mock("@tanstack/react-query", () => ({ useQuery: (options: { data: unknown }) => ({ data: options.data }) }));
vi.mock("@/lib/trpc", () => ({
  useTRPC: () => ({
    cfopAccount: {
      me: { queryOptions: () => ({ data: { email: "jane@example.com" } }) },
      wca: { profile: { queryOptions: () => ({ data: { wcaId: "2025TEST12" } }) } },
    },
  }),
}));

afterEach(cleanup);

const info = {
  id: "HanoiOpen2027",
  countryIso2: "VN",
  eventIds: ["333", "333oh"],
  entryFee: { lowestDenomination: 250000, currency: "VND" },
  externalRegistrationPage: null,
  extraRegistrationRequirements: "Chuyển khoản rồi gửi biên lai.",
  registrationOpen: "2027-01-01T00:00:00Z",
  registrationFull: false,
  spotsLeft: 20,
} as unknown as CompetitionInfo;

const openGuide = (value: CompetitionInfo = info) => {
  render(<LanguageProvider><RegistrationGuide info={value} state="open" /></LanguageProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Cách đăng ký" }));
};

describe("RegistrationGuide", () => {
  it("shows the organisers' requirements and opens WCA's registration page", () => {
    openGuide();
    expect(screen.getByText("Chuyển khoản rồi gửi biên lai.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Mở trang đăng ký WCA/ })).toHaveAttribute("href", "https://www.worldcubeassociation.org/competitions/HanoiOpen2027/register");
  });

  it("builds the transfer message from what is typed and the signed-in account", () => {
    openGuide();
    fireEvent.click(screen.getByRole("button", { name: "Soạn nội dung chuyển khoản" }));
    fireEvent.change(screen.getByLabelText("Họ tên"), { target: { value: "Jane Test" } });
    fireEvent.change(screen.getByLabelText("Ngày sinh"), { target: { value: "2001-06-22" } });
    fireEvent.click(screen.getByRole("button", { name: "OH" }));
    expect(screen.getByRole("status")).toHaveTextContent("Jane Test jane@example.com 22/06/2001 2025TEST12 OH");
  });

  it("skips the payment step when the competition is free", () => {
    openGuide({ ...info, entryFee: null });
    expect(screen.queryByText(/Nộp lệ phí/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Soạn nội dung chuyển khoản" })).toBeNull();
  });
});
