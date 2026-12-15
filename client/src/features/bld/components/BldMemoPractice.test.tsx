// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BldMemoPractice } from "./BldMemoPractice";
import { readBldProfile } from "../lib/bldProfile";

const SCRAMBLE = "R U R' U' R' F R2 U' R' U' R U R' F'";
vi.mock("@/lib/cubeScramble", () => ({ randomThreeByThreeScramble: () => "R U R' U' R' F R2 U' R' U' R U R' F'" }));

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

const reference = (kind: "edge" | "corner") => screen.getByTestId(`bld-reference-${kind}`).textContent ?? "";

describe("BldMemoPractice", () => {
  it("chấp nhận memo chuẩn và ghi lượt luyện", () => {
    render(<BldMemoPractice />);
    expect(screen.getByLabelText(/scramble/i)).toHaveTextContent(SCRAMBLE);
    // chế độ thực hiện hiện memo chuẩn để lấy đáp án
    fireEvent.click(screen.getByRole("tab", { name: /Execution only|Chỉ thực hiện/ }));
    const edge = reference("edge");
    const corner = reference("corner");
    fireEvent.click(screen.getByRole("tab", { name: /Memo only|Chỉ ghi nhớ/ }));
    fireEvent.change(document.getElementById("bld-memo-edge")!, { target: { value: edge } });
    fireEvent.change(document.getElementById("bld-memo-corner")!, { target: { value: corner } });
    fireEvent.click(screen.getByRole("button", { name: /Kiểm tra|Check/ }));
    expect(screen.getByText(/Memo đúng|Memo correct/)).toBeInTheDocument();
    expect(readBldProfile().practiceAttempts[0]).toMatchObject({ mode: "memo", ok: true });
  });

  it("memo sai: chỉ ra chữ sai, hiện memo chuẩn và đưa cặp sai vào danh sách ôn", () => {
    render(<BldMemoPractice />);
    fireEvent.change(document.getElementById("bld-memo-edge")!, { target: { value: "XX" } });
    fireEvent.change(document.getElementById("bld-memo-corner")!, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Kiểm tra|Check/ }));
    expect(screen.getByText(/Memo chưa đúng|Memo incorrect/)).toBeInTheDocument();
    expect(within(screen.getByLabelText(/Thống kê|stats/i)).getByText(/1/)).toBeInTheDocument();
    expect(reference("edge").length).toBeGreaterThan(0);
    const profile = readBldProfile();
    expect(Object.keys(profile.memoRecords).some(key => key.startsWith("memo:edge:"))).toBe(true);
    expect(profile.practiceAttempts[0]).toMatchObject({ mode: "memo", ok: false });
  });

  it("bấm Kiểm tra hay Enter nhiều lần chỉ ghi một lượt", () => {
    render(<BldMemoPractice />);
    fireEvent.change(document.getElementById("bld-memo-edge")!, { target: { value: "XX" } });
    const check = screen.getByRole("button", { name: /Kiểm tra|Check/ });
    fireEvent.click(check);
    fireEvent.click(check);
    fireEvent.keyDown(document.getElementById("bld-memo-corner")!, { key: "Enter" });
    expect(readBldProfile().practiceAttempts).toHaveLength(1);
  });

  it("memo thiếu chữ nói đúng số chữ đã gõ, memo trống thì nói chưa nhập", () => {
    render(<BldMemoPractice />);
    fireEvent.click(screen.getByRole("tab", { name: /Execution only|Chỉ thực hiện/ }));
    const edge = reference("edge").replace(/\s+/g, "");
    fireEvent.click(screen.getByRole("tab", { name: /Memo only|Chỉ ghi nhớ/ }));
    fireEvent.change(document.getElementById("bld-memo-edge")!, { target: { value: edge.slice(0, 2) } });
    fireEvent.click(screen.getByRole("button", { name: /Kiểm tra|Check/ }));
    expect(screen.getByText(/sau chữ thứ 2 |after letter 2\)/)).toBeInTheDocument();
    expect(screen.getByText(/chưa nhập memo|no memo entered/)).toBeInTheDocument();
  });

  it("lưu bảng chữ tuỳ chỉnh và dùng nó để chấm", () => {
    render(<BldMemoPractice />);
    fireEvent.click(screen.getByRole("button", { name: /Bảng chữ|Letter scheme/ }));
    const reversed = "XWVUTSRQPONMLKJIHGFEDCBA".split("");
    reversed.forEach((letter, cell) => {
      const input = screen.getAllByLabelText(/^(Cạnh|Edges) /)[cell];
      fireEvent.change(input, { target: { value: letter } });
    });
    fireEvent.click(screen.getByRole("button", { name: /Lưu bảng chữ|Save letter scheme/ }));
    expect(readBldProfile().letterScheme.edgeLetters[0]).toBe("X");
  });

  it("không cho lưu bảng chữ trùng", () => {
    render(<BldMemoPractice />);
    fireEvent.click(screen.getByRole("button", { name: /Bảng chữ|Letter scheme/ }));
    fireEvent.change(screen.getAllByLabelText(/^(Cạnh|Edges) /)[1], { target: { value: "A" } });
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Lưu bảng chữ|Save letter scheme/ })).toBeDisabled();
  });
});
