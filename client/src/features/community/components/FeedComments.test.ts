import { describe, expect, it } from "vitest";
import { orderComments } from "./FeedPost";

describe("xếp bình luận và câu trả lời", () => {
  it("đặt câu trả lời ngay dưới bình luận gốc, giữ thứ tự cũ trước mới sau", () => {
    const rows = [
      { id: 1, parentId: null },
      { id: 2, parentId: null },
      { id: 3, parentId: 1 },
      { id: 4, parentId: 2 },
      { id: 5, parentId: 1 },
    ];
    expect(orderComments(rows).map(({ comment, reply }) => `${comment.id}${reply ? "r" : ""}`)).toEqual(["1", "3r", "5r", "2", "4r"]);
  });

  it("câu trả lời mà bình luận gốc chưa tải thì đứng riêng", () => {
    expect(orderComments([{ id: 8, parentId: 7 }])).toEqual([{ comment: { id: 8, parentId: 7 }, reply: false }]);
  });
});
