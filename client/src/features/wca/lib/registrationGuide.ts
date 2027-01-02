import type { CompetitionInfo } from "./myCompetitions";

/** Nơi gửi đăng ký: trang riêng của ban tổ chức nếu giải có, không thì trang đăng ký của giải trên WCA. */
export function registrationUrl(info: Pick<CompetitionInfo, "id" | "externalRegistrationPage">): string {
  return info.externalRegistrationPage ?? `https://www.worldcubeassociation.org/competitions/${encodeURIComponent(info.id)}/register`;
}

export type TransferNoteInput = {
  name: string;
  email: string;
  /** Giá trị của ô ngày (yyyy-mm-dd). */
  birthDate: string;
  wcaId: string;
  events: readonly string[];
};

/** Nội dung chuyển khoản theo mẫu họ tên, email, ngày sinh, WCA ID, môn; phần để trống thì bỏ. */
export function transferNote({ name, email, birthDate, wcaId, events }: TransferNoteInput): string {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  return [
    name.trim(),
    email.trim(),
    date ? `${date[3]}/${date[2]}/${date[1]}` : "",
    wcaId.trim().toUpperCase(),
    // App ngân hàng thường không nhận dấu ×.
    events.join(" ").replaceAll("×", "x"),
  ]
    .filter(Boolean)
    .join(" ");
}
