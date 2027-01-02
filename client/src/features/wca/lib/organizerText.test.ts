import { describe, expect, it } from "vitest";
import { organizerText } from "./organizerText";

describe("organizerText", () => {
  it("bỏ dấu tiêu đề, in đậm, in nghiêng và đường kẻ", () => {
    const source = "# **Vui lòng đăng ký**.\r\n\r\n*BTC sẽ quay phim.*\r\n\r\n____________\r\n\r\n------\r\nWelcome to __Hai Phong__";
    expect(organizerText(source)).toBe("Vui lòng đăng ký.\n\nBTC sẽ quay phim.\n\nWelcome to Hai Phong");
  });

  it("giữ địa chỉ của liên kết và bỏ ảnh", () => {
    const source = "Xem [lịch thi](https://example.com/a_(1)) ![](https://example.com/x%20(1).png)\n[https://b.vn](https://b.vn)";
    expect(organizerText(source)).toBe("Xem lịch thi (https://example.com/a_(1))\nhttps://b.vn");
  });

  it("đổi gạch đầu dòng thành chấm và không đụng email, phép nhân", () => {
    const source = "* Ngân hàng\n- nguyen_van__a@example.com\nKhối 3*3 và 4*4, #1 đứng yên";
    expect(organizerText(source)).toBe("• Ngân hàng\n• nguyen_van__a@example.com\nKhối 3*3 và 4*4, #1 đứng yên");
  });

  it("trả về chuỗi rỗng khi không có gì để hiện", () => {
    expect(organizerText(null)).toBe("");
    expect(organizerText("![](https://example.com/x.png)")).toBe("");
  });
});
