import { describe, expect, it } from "vitest";
import { rateVital, scrubErrorMessage, telemetryRoute } from "../../../shared/telemetry";
import { isInAppBrowserNoise, telemetryAllowed } from "./webVitals";

describe("telemetry helpers", () => {
  it("rates vitals against the web.dev thresholds", () => {
    expect(rateVital("LCP", 2000)).toBe("good");
    expect(rateVital("LCP", 3000)).toBe("needs-improvement");
    expect(rateVital("LCP", 5000)).toBe("poor");
    expect(rateVital("CLS", 0.05)).toBe("good");
    expect(rateVital("INP", 600)).toBe("poor");
  });

  it("keeps only the first path segment so identifiers never leave the browser", () => {
    expect(telemetryRoute("/")).toBe("/");
    expect(telemetryRoute("/rooms/ABC123")).toBe("/rooms");
    expect(telemetryRoute("/wca/persons/2012PARK03")).toBe("/wca");
    expect(telemetryRoute("/Timer")).toBe("/timer");
  });

  it("scrubs URLs, emails and long numbers from error messages", () => {
    const cleaned = scrubErrorMessage("fail at https://x.test/a?token=abc for me@x.com id 12345678");
    expect(cleaned).toBe("fail at <url> for <email> id <n>");
    expect(scrubErrorMessage("x".repeat(500))).toHaveLength(200);
  });

  it("stays silent when the browser asks not to be tracked", () => {
    expect(telemetryAllowed()).toBe(true);
    Object.defineProperty(navigator, "doNotTrack", { value: "1", configurable: true });
    expect(telemetryAllowed()).toBe(false);
    Object.defineProperty(navigator, "doNotTrack", { value: null, configurable: true });
  });

  it("ignores errors injected by the Zalo in-app browser", () => {
    expect(isInAppBrowserNoise("ReferenceError: zaloJSV2 is not defined")).toBe(true);
    expect(isInAppBrowserNoise("zaloJSV2 is not defined")).toBe(true);
    expect(isInAppBrowserNoise("ReferenceError: solveCube is not defined")).toBe(false);
  });
});
