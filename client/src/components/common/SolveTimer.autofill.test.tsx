// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { SolveTimer } from "./SolveTimer";

describe("SolveTimer and browser autofill", () => {
  afterEach(cleanup);

  it("ignores a keydown event that has no key", () => {
    const failed = vi.fn((event: ErrorEvent) => event.preventDefault());
    window.addEventListener("error", failed);
    render(
      <LanguageProvider>
        <SolveTimer />
      </LanguageProvider>
    );

    window.dispatchEvent(new Event("keydown"));

    window.removeEventListener("error", failed);
    expect(failed).not.toHaveBeenCalled();
  });
});
