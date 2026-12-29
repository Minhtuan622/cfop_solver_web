import type { SeoLanguage } from "@shared/seo";

/**
 * Tên tab trình duyệt theo việc đang làm cho các trang con vốn dùng chung tên của trang cha. Chỉ đổi
 * `document.title`; canonical, thẻ chia sẻ và robots vẫn theo `shared/seo`. Không đưa tên người, nội dung hay mã vào.
 */
const TASK_TITLES: readonly (readonly [pattern: RegExp, vi: string, en: string])[] = [
  [/^\/learn\/solve$/, "Giải Rubik từng bước", "Step-by-step solver"],
  [/^\/learn\/review$/, "Ôn công thức", "Algorithm review"],
  [/^\/learn\/catalog$/, "Thư viện công thức", "Algorithm library"],
  [/^\/learn\/keyhole$/, "Bài tập Keyhole", "Keyhole exercise"],
  [/^\/community\/explore$/, "Khám phá cộng đồng", "Explore the community"],
  [/^\/community\/friends$/, "Bạn bè", "Friends"],
  [/^\/community\/groups$/, "Nhóm cuber", "Cuber groups"],
  [/^\/community\/messages$/, "Tin nhắn", "Messages"],
  [/^\/community\/saved$/, "Bài đã lưu", "Saved posts"],
  [/^\/community\/chat\//, "Trò chuyện", "Conversation"],
  [/^\/community\/p\//, "Bài viết", "Post"],
  [/^\/community\/tag\//, "Bài theo hashtag", "Tagged posts"],
  [/^\/community\/u\//, "Hồ sơ trong cộng đồng", "Community profile"],
  [/^\/community\/g\/[^/]+\/comps\//, "Giải của nhóm", "Group competition"],
  [/^\/community\/g\//, "Nhóm", "Group"],
  [/^\/competition\/player\//, "Hồ sơ thi đấu", "Competition profile"],
  [/^\/wca\/compare$/, "So sánh vận động viên", "Compare competitors"],
  [/^\/wca\/persons\/[^/]+\/details$/, "Chi tiết thành tích WCA", "WCA results in detail"],
  [/^\/wca\/persons\//, "Hồ sơ vận động viên WCA", "WCA competitor profile"],
  [/^\/wca\/competitions\//, "Giải WCA", "WCA competition"],
  [/^\/wca\/live\//, "Kết quả trực tiếp WCA", "WCA live results"],
  [/^\/admin$/, "Quản trị", "Admin"],
];

export const NOT_FOUND_TITLE = { vi: "Không tìm thấy trang", en: "Page not found" } as const;

export function taskTitle(pathname: string, language: SeoLanguage): string | null {
  const path = pathname.split(/[?#]/)[0].replace(/(.)\/+$/, "$1");
  const match = TASK_TITLES.find(([pattern]) => pattern.test(path));
  return match ? match[language === "vi" ? 1 : 2] : null;
}
