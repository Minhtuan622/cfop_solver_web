import { describe, expect, it } from "vitest";
import { insertTag, tagQueryAt } from "./FeedTags";

describe("gợi ý hashtag trong ô viết bài", () => {
  it("chỉ nhận chữ ngay sau # ở đầu dòng hay sau khoảng trắng", () => {
    expect(tagQueryAt("Sub 9 rồi #3x3", 14)).toEqual({ start: 10, query: "3x3" });
    expect(tagQueryAt("#cf", 3)).toEqual({ start: 0, query: "cf" });
    expect(tagQueryAt("abc#cf", 6)).toBeNull();
    expect(tagQueryAt("#cf xong", 8)).toBeNull();
    expect(tagQueryAt("#", 1)).toBeNull();
  });

  it("thay chữ đang gõ bằng hashtag đã chọn và đặt con trỏ sau nó", () => {
    expect(insertTag("Sub 9 #3x tối nay", 6, 9, "3x3oh")).toEqual({ value: "Sub 9 #3x3oh tối nay", caret: 13 });
    expect(insertTag("Sub 9 #3x", 6, 9, "3x3oh")).toEqual({ value: "Sub 9 #3x3oh ", caret: 13 });
  });
});
