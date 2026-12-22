import { describe, expect, it } from "vitest";
import { words } from "../client/src/lib/i18n";
import { vitePluginWordsPerLanguage } from "../vite.config";

describe("chữ theo từng ngôn ngữ ở bản build", () => {
  const load = vitePluginWordsPerLanguage().load as (id: string) => Promise<string>;
  const table = async (language: string) => {
    const code = await load(`\0words-${language}`);
    return JSON.parse(JSON.parse(code.slice("export default JSON.parse(".length, -2))) as Record<string, string>;
  };

  it("bảng mỗi ngôn ngữ đủ mọi khoá và đúng chữ", async () => {
    for (const [index, language] of ["vi", "en"].entries()) {
      expect(await table(language)).toEqual(Object.fromEntries(Object.entries(words).map(([key, pair]) => [key, pair[index]])));
    }
  });
});
