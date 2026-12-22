// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { fireEvent } from "@testing-library/dom";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sheet } from "./Sheet";

function Opener() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>mở</button>
      <Sheet open={open} onOpenChange={setOpen} title="Bảng">
        <button type="button">trong bảng</button>
      </Sheet>
    </>
  );
}

describe("Sheet", () => {
  afterEach(cleanup);

  it("returns focus to the button that opened it", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    render(<Opener />);
    const opener = screen.getByRole("button", { name: "mở" });
    opener.focus();
    fireEvent.click(opener);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
});
