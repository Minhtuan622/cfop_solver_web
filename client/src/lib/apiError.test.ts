import { describe, expect, it } from "vitest";
import { errorMessage, isStale, mustHide, translateServerText } from "@/lib/apiError";
import { translate } from "@/lib/i18n";

const vi = (key: string, params?: Record<string, string | number>) => translate("vi", key, params);
const en = (key: string, params?: Record<string, string | number>) => translate("en", key, params);

function failure(message: string, data?: { code?: string; httpStatus?: number }) {
  return Object.assign(new Error(message), { data });
}

describe("translateServerText", () => {
  it("speaks the language of the interface", () => {
    expect(translateServerText("Email này đã có tài khoản Cubivance.", vi)).toBe(
      "Email này đã có tài khoản Cubivance.",
    );
    expect(translateServerText("Email này đã có tài khoản Cubivance.", en)).toBe(
      "This email already has a Cubivance account.",
    );
  });

  it("keeps the text a person wrote after a known sentence", () => {
    expect(
      translateServerText("Bạn đã bị quản trị viên loại khỏi phòng. Lý do: spam", en),
    ).toBe("A moderator removed you from the room. Reason: spam");
  });

  it("does not pretend to know a sentence the server never sends", () => {
    expect(translateServerText("Mạng bị ngắt.", vi)).toBeNull();
  });
});

describe("errorMessage", () => {
  it("hides the internals of a server failure", () => {
    const broken = failure("Failed query: select `id` from `cfop_accounts`", { httpStatus: 500 });
    expect(errorMessage(broken, vi)).toBe(
      "Máy chủ đang gặp sự cố. Vui lòng thử lại sau ít phút.",
    );
    expect(errorMessage(broken, en)).toBe("The server hit a problem. Please try again in a moment.");
  });

  it("translates a sentence the server sent", () => {
    const taken = failure("Email này đã có tài khoản Cubivance.", { code: "CONFLICT", httpStatus: 409 });
    expect(errorMessage(taken, en)).toBe("This email already has a Cubivance account.");
  });

  it("reads the wording of a validation failure instead of the raw payload", () => {
    const payload = JSON.stringify([
      { origin: "string", code: "too_small", minimum: 10, path: ["password"], message: "Mật khẩu cần ít nhất 10 ký tự." },
    ]);
    expect(errorMessage(failure(payload, { httpStatus: 400 }), en)).toBe(
      "The password needs at least 10 characters.",
    );
  });

  it("prefers the wording of a known error code", () => {
    const invalid = failure("Email không hợp lệ.", { code: "BAD_REQUEST", httpStatus: 400 });
    expect(errorMessage(invalid, vi, { BAD_REQUEST: "account.error.invalidInput" })).toBe(
      "Thông tin bạn nhập chưa hợp lệ. Vui lòng kiểm tra lại.",
    );
  });

  it("falls back to the generic wording for anything it does not know", () => {
    expect(errorMessage(failure("Mạng bị ngắt."), vi)).toBe("Không thể hoàn tất. Hãy thử lại.");
    expect(errorMessage("not an error", vi)).toBe("Không thể hoàn tất. Hãy thử lại.");
  });
});

describe("mustHide, isStale", () => {
  const query = (error: unknown, data?: unknown) => ({ isError: error !== null, error, data });

  it("keeps loaded content through network and server trouble", () => {
    for (const error of [new TypeError("Failed to fetch"), failure("x", { httpStatus: 500 }), failure("x", { httpStatus: 429 }), failure("x", { httpStatus: 408 })]) {
      expect(mustHide(query(error, []))).toBe(false);
      expect(isStale(query(error, []))).toBe(true);
    }
  });

  it("shows the error when nothing was loaded, or when access was taken away", () => {
    expect(mustHide(query(new TypeError("Failed to fetch")))).toBe(true);
    for (const httpStatus of [400, 401, 403, 404]) expect(mustHide(query(failure("x", { httpStatus }), []))).toBe(true);
    expect(mustHide(query(null, []))).toBe(false);
    expect(isStale(query(null, []))).toBe(false);
  });
});

describe("mất mạng", () => {
  it("máy chủ chưa trả lời mà máy mất mạng thì nói mất mạng; máy chủ đã trả lời thì giữ lời của máy chủ", () => {
    const online = Object.getOwnPropertyDescriptor(Navigator.prototype, "onLine")!;
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
    try {
      expect(errorMessage(failure("Failed to fetch"), vi)).toBe("Đang mất mạng. Có mạng lại rồi hãy thử lại.");
      expect(errorMessage(failure("x", { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 }), vi)).toBe("Máy chủ đang gặp sự cố. Vui lòng thử lại sau ít phút.");
    } finally {
      Object.defineProperty(navigator, "onLine", online);
    }
    expect(errorMessage(failure("Failed to fetch"), vi)).toBe("Không thể hoàn tất. Hãy thử lại.");
  });
});
