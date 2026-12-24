// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Badge } from "./Badge";

describe("Badge", () => {
  it("ẩn được theo cỡ màn hình: class hidden không bị inline-flex đè", () => {
    render(<Badge className="hidden sm:inline-flex">D0011</Badge>);
    expect(screen.getByText("D0011").className.split(" ")).not.toContain("inline-flex");
  });
});
