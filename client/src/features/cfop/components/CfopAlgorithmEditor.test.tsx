import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CfopAlgorithmEditor } from "./CfopAlgorithmEditor";

const submit = vi.fn();
const adopt = vi.fn();
let signedIn = false;
let community: { id: number; algorithm: string; adopters: number }[] = [];

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
    cfopAccount: { me: { useQuery: () => ({ data: signedIn ? { id: 1 } : undefined }) } },
    algorithms: {
      list: { useQuery: () => ({ data: community }) },
      submit: { useMutation: () => ({ mutateAsync: submit, isPending: false }) },
      adopt: { useMutation: () => ({ mutateAsync: adopt, isPending: false }) },
    },
  }),
);
vi.mock("@tanstack/react-query", async importOriginal =>
  (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()),
);

const SUNE = "R U R' U R U2 R'";

beforeEach(() => {
  signedIn = false;
  community = [];
  submit.mockReset().mockResolvedValue({ id: 9, created: true, algorithm: "x" });
  adopt.mockReset().mockResolvedValue({ ok: true });
});
afterEach(cleanup);

function setup(customAlgorithm = "") {
  const onChange = vi.fn();
  render(<CfopAlgorithmEditor caseId="OLL-27" defaultAlgorithm={SUNE} customAlgorithm={customAlgorithm} onChange={onChange} />);
  return onChange;
}
const open = () => fireEvent.click(screen.getByRole("button", { name: "Dùng công thức khác" }));
const type = (value: string) => fireEvent.change(screen.getByLabelText("Dán công thức của bạn"), { target: { value } });

describe("CfopAlgorithmEditor", () => {
  it("công thức sai thì báo rõ và không cho lưu", () => {
    const onChange = setup();
    open();
    type("R U R'");
    expect(screen.getByRole("alert")).toHaveTextContent("không giải đúng trường hợp");
    expect(screen.getByRole("button", { name: "Lưu" })).toBeDisabled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("ký hiệu lạ được chỉ rõ", () => {
    setup();
    open();
    type("R U Q");
    expect(screen.getByRole("alert")).toHaveTextContent("Q");
  });

  it("công thức đúng, có lệch AUF, được lưu ở dạng đã chuẩn hoá", () => {
    const onChange = setup();
    open();
    type(`(U) ${SUNE}, U2'`);
    expect(screen.getByText("Công thức đúng, giải được trường hợp này.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(onChange).toHaveBeenCalledWith(`U ${SUNE} U2`);
    expect(submit).not.toHaveBeenCalled();
  });

  it("gõ lại đúng công thức mặc định thì về mặc định", () => {
    const onChange = setup(`U ${SUNE}`);
    open();
    type(SUNE);
    fireEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("có công thức riêng thì hiện nút về mặc định", () => {
    const onChange = setup(`U ${SUNE}`);
    expect(screen.getByText("Đang dùng công thức riêng")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Về công thức mặc định" }));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("chưa đăng nhập thì không có nút chia sẻ", () => {
    setup();
    open();
    expect(screen.queryByRole("button", { name: "Lưu và chia sẻ" })).toBeNull();
    expect(screen.getByText("Đăng nhập để chia sẻ công thức cho cộng đồng.")).toBeInTheDocument();
  });

  it("đã đăng nhập: lưu và chia sẻ gửi lên server rồi chọn làm công thức riêng", async () => {
    signedIn = true;
    const onChange = setup();
    open();
    type(`U ${SUNE}`);
    fireEvent.click(screen.getByRole("button", { name: "Lưu và chia sẻ" }));
    await vi.waitFor(() => expect(adopt).toHaveBeenCalledWith({ caseId: "OLL-27", submissionId: 9 }));
    expect(submit).toHaveBeenCalledWith({ caseId: "OLL-27", algorithm: `U ${SUNE}` });
    expect(onChange).toHaveBeenCalledWith(`U ${SUNE}`);
  });

  it("đã đăng nhập: lưu công thức riêng không chia sẻ thì bỏ lượt chọn công thức cộng đồng cũ", async () => {
    signedIn = true;
    setup();
    open();
    type(`U ${SUNE}`);
    fireEvent.click(screen.getByRole("button", { name: /^(Lưu|Save)$/ }));
    await vi.waitFor(() => expect(adopt).toHaveBeenCalledWith({ caseId: "OLL-27", submissionId: null }));
    expect(submit).not.toHaveBeenCalled();
  });

  it("danh sách cộng đồng cho chọn một công thức và báo cho server", async () => {
    signedIn = true;
    community = [{ id: 4, algorithm: `${SUNE} U`, adopters: 3 }];
    const onChange = setup();
    expect(screen.getByText("3 người dùng")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dùng" }));
    expect(onChange).toHaveBeenCalledWith(`${SUNE} U`);
    await vi.waitFor(() => expect(adopt).toHaveBeenCalledWith({ caseId: "OLL-27", submissionId: 4 }));
  });
});
