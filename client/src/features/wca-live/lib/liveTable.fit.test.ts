import { describe, expect, it } from "vitest";
import type { WcaLiveRow } from "@shared/wcaLive";
import { BOARD_TEXT_PX, MIN_BOARD_TEXT_PX, boardFit, liveRowKeys, pageOf } from "./liveTable";

const rows = [{ attempts: [{ text: "9.12" }] }];
const row = (name: string, extra: Partial<WcaLiveRow> = {}) => ({ position: 1, name, countryIso2: "VN", ...extra }) as WcaLiveRow;

describe("boardFit", () => {
  it.each([
    [288, 440],
    [358, 720],
    [536, 200],
    [608, 240],
    [672, 900],
  ])("khung %i×%i chuyển sang bảng gọn và còn ít nhất một hàng", (width, height) => {
    const fit = boardFit(width, height, 5, rows);
    expect(fit.kind).toBe("compact");
    expect(fit.rows).toBeGreaterThanOrEqual(1);
  });

  it.each([
    [928, 580],
    [1184, 516],
    [1824, 880],
    [3744, 1960],
  ])("màn trình chiếu %i×%i giữ bảng đủ cột với chữ từ 14px", (width, height) => {
    const fit = boardFit(width, height, 5, rows);
    if (fit.kind !== "board") throw new Error("phải là bảng đủ cột");
    expect(fit.scale * BOARD_TEXT_PX).toBeGreaterThanOrEqual(MIN_BOARD_TEXT_PX);
    expect(fit.country).toBe(true);
  });

  it("bỏ cột quốc gia trước khi chuyển sang bảng gọn", () => {
    expect(boardFit(770, 900, 5, rows)).toMatchObject({ kind: "board", country: false });
    // Điện thoại 844×390 xoay ngang, tai thỏ hai bên: vẫn đủ các lượt, chữ từ 14px.
    expect(boardFit(750, 270, 5, rows)).toMatchObject({ kind: "board", country: false });
  });

  it("khung quá thấp vẫn giữ một hàng để cuộn tới", () => {
    expect(boardFit(536, 20, 5, rows).rows).toBe(1);
  });
});

describe("pageOf", () => {
  it("đổi số hàng mỗi trang vẫn ở quanh hàng đang xem", () => {
    expect(pageOf(8, 8, 21)).toEqual({ page: 1, pageCount: 3 });
    expect(pageOf(8, 3, 21)).toEqual({ page: 2, pageCount: 7 });
  });
  it("bớt hàng hoặc không còn hàng nào thì không ra ngoài trang cuối", () => {
    expect(pageOf(16, 8, 5)).toEqual({ page: 0, pageCount: 1 });
    expect(pageOf(16, 8, 0)).toEqual({ page: 0, pageCount: 1 });
  });
});

describe("liveRowKeys", () => {
  it("không đổi khi hạng đổi, và tách hai người trùng tên", () => {
    const an = row("An", { wcaId: "2020ANAN01" });
    expect(liveRowKeys([{ ...an, position: 5 }])).toEqual(liveRowKeys([an]));
    expect(new Set(liveRowKeys([row("Mới"), row("Mới")])).size).toBe(2);
  });
});
