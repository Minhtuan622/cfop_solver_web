// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PlaybackButtons } from "./PlaybackButtons";

const labels = { restart: "Về đầu", previous: "Lùi", play: "Phát", pause: "Dừng", next: "Tiến", speed: "Tốc độ" };
const noop = () => undefined;
const props = { labels, playing: false, atStart: false, atEnd: true, onRestart: noop, onPrevious: noop, onToggle: noop, onNext: noop, speed: 1, onSpeedChange: noop };
const play = () => screen.getByRole<HTMLButtonElement>("button", { name: "Phát" });

describe("PlaybackButtons", () => {
  afterEach(cleanup);

  it("hết lời giải thì Phát chạy lại từ đầu", () => {
    const calls: string[] = [];
    render(<PlaybackButtons {...props} onRestart={() => calls.push("restart")} onToggle={() => calls.push("toggle")} />);
    fireEvent.click(play());
    expect(calls).toEqual(["restart", "toggle"]);
  });

  it("tắt nút Phát khi chưa có nước nào", () => {
    render(<PlaybackButtons {...props} atStart />);
    expect(play().disabled).toBe(true);
  });
});
