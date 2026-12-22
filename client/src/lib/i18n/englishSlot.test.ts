import { readdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const VIETNAMESE = /[ăâđêôơưàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]/i;

// Cộng đồng có ví dụ địa danh tiếng Việt ở ô tiếng Anh nên để ngoài.
describe("bản tiếng Anh", () => {
  it("không lẫn chữ tiếng Việt", async () => {
    const dir = dirname(fileURLToPath(import.meta.url));
    const leaked: string[] = [];
    for (const file of readdirSync(dir).filter(name => name.endsWith(".ts") && !name.includes("test") && !["index.ts", "base.ts", "community.ts"].includes(name))) {
      const pack = (await import(/* @vite-ignore */ `./${file.slice(0, -3)}.ts`)) as Record<string, unknown>;
      for (const table of Object.values(pack)) {
        if (!table || typeof table !== "object") continue;
        for (const [key, value] of Object.entries(table)) {
          if (Array.isArray(value) && typeof value[1] === "string" && VIETNAMESE.test(value[1])) leaked.push(`${file} ${key}`);
        }
      }
    }
    expect(leaked).toEqual([]);
  });
});
