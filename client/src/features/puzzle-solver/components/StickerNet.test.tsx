// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CUBE_COLORS } from "@/features/puzzle-3d/lib/cubeColors";
import { PaintPalette } from "./PaintPalette";
import { StickerNet } from "./StickerNet";

afterEach(cleanup);

it("đọc tên màu của ô và của cọ thay vì chữ cái mặt", () => {
  const onAnnounce = vi.fn();
  const sticker = (id: string, color: string, x: number) => ({ id, face: "U", points: `${x},0 ${x + 9},0 ${x + 9},9 ${x},9`, color, fill: CUBE_COLORS[color]! });
  render(
    <LanguageProvider>
      <PaintPalette faces={[{ name: "L", color: CUBE_COLORS.L! }, { name: "BL", color: "#123456" }]} brush="L" onBrushChange={() => undefined} />
      <StickerNet viewBox="0 0 30 10" stickers={[sticker("a", "D", 0), sticker("b", "L", 10)]} brush="L" onPaint={() => undefined} message="" onAnnounce={onAnnounce} />
    </LanguageProvider>,
  );
  expect(screen.getByRole("button", { name: "Màu mặt L, đỏ" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Màu mặt BL" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /màu trắng$/ }));
  expect(onAnnounce).toHaveBeenLastCalledWith(expect.stringMatching(/^Đã tô: .*màu đỏ$/));
});
