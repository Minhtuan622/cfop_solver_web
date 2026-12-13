import { getTableConfig } from "drizzle-orm/mysql-core";
import { describe, expect, it } from "vitest";
import { cfopAlgorithmSubmissions } from "../../drizzle/schema";

describe("cfop_algorithm_submissions", () => {
  it("giữ công thức cộng đồng khi người gửi xoá tài khoản", () => {
    const config = getTableConfig(cfopAlgorithmSubmissions);
    const accountColumn = config.columns.find(column => column.name === "accountId");
    expect(accountColumn?.notNull).toBe(false);
    const accountFk = config.foreignKeys.find(fk =>
      fk.reference().columns.some(column => column.name === "accountId")
    );
    expect(accountFk?.onDelete).toBe("set null");
  });
});
