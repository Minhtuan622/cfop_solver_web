// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FilePicker } from "./FilePicker";

describe("FilePicker", () => {
  it("hands over the chosen file and ignores an empty choice", () => {
    const onFile = vi.fn();
    render(<FilePicker accept=".json" label="Nhập file" onFile={onFile} />);
    const input = screen.getByLabelText("Nhập file");
    const file = new File(["{}"], "backup.json");
    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.change(input, { target: { files: [] } });
    expect(onFile).toHaveBeenCalledExactlyOnceWith(file);
  });
});
