import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CatalogExplorer } from "./CatalogExplorer";

afterEach(() => cleanup());

const Preview = () => null;
const catalog = [
  { family: "obl", id: "OBL-1", group: "1 Slash", algorithm: "/ (3,0) /", state: "" },
  { family: "obl", id: "OBL-2", group: "2 Slashes", algorithm: "/ (0,3) /", state: "" },
];

describe("CatalogExplorer with a fixed family", () => {
  it("does not count the fixed set as a filter the user can reset", () => {
    render(
      <CatalogExplorer
        catalog={catalog}
        family="obl"
        familyOptions={null}
        selectedCase={null}
        masteredKeys={new Set()}
        onFamily={() => undefined}
        onSelect={() => undefined}
        renderPreview={Preview}
        catalogTitle="Square-1"
        previewHint=""
        standalone
      />
    );
    expect(screen.queryByRole("button", { name: "Đặt lại bộ lọc" })).toBeNull();
  });

  it("shows group names through groupLabel", () => {
    render(
      <CatalogExplorer
        catalog={[{ family: "oll", id: "OLL-01", group: "oll", algorithm: "R U R'", state: "" }]}
        family="all"
        selectedCase={null}
        masteredKeys={new Set()}
        onFamily={() => undefined}
        onSelect={() => undefined}
        renderPreview={Preview}
        catalogTitle="CFOP"
        previewHint=""
        groupLabel={name => name.toUpperCase()}
        standalone
      />
    );
    expect(screen.getByText("OLL")).toBeTruthy();
  });

  it("gives group tiles the first case's algorithm so drawn previews can render", () => {
    const seen: Array<string | undefined> = [];
    render(
      <CatalogExplorer
        catalog={catalog}
        family="obl"
        familyOptions={null}
        selectedCase={null}
        masteredKeys={new Set()}
        onFamily={() => undefined}
        onSelect={() => undefined}
        renderPreview={({ algorithm }) => {
          seen.push(algorithm);
          return null;
        }}
        catalogTitle="Tiles"
        previewHint=""
        standalone
      />
    );
    expect(new Set(seen)).toEqual(new Set(["/ (3,0) /", "/ (0,3) /"]));
  });
});
