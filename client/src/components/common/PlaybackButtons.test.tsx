// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PlaybackButtons } from "./PlaybackButtons";

const labels = { restart: "Về đầu", previous: "Lùi", play: "Phát", pause: "Dừng", next: "Tiến", speed: "Tốc độ" };
const noop = () => undefined;
const props = { labels, playing: false, atStart: false, atEnd: true, onRestart: noop, onPrevious: noop, onToggle: noop, onNext: noop, speed: 1, onSpeedChange: noop };
const play = () => screen.getByRole<HTMLButtonElement>("button", { name: "Phát" });

describe("PlaybackButtons", () => {
  afterEach(cleanup);

  it("tắt nút Phát khi đã hết lời giải", () => {
    render(<PlaybackButtons {...props} />);
    expect(play().disabled).toBe(true);
  });

  it("vẫn bấm Phát được khi trang cho xem lại từ đầu", () => {
    render(<PlaybackButtons {...props} replayAtEnd />);
    expect(play().disabled).toBe(false);
  });
});
