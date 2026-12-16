import type { Dictionary } from "./index";

export const privacyWords: Dictionary = {
  "privacy.title": ["Chính sách quyền riêng tư", "Privacy policy"],
  "privacy.subtitle": [
    "CFOP Solver Studio thu thập ít dữ liệu nhất có thể. Trang này nói rõ dữ liệu nào được lưu, lưu ở đâu và bạn xóa nó thế nào.",
    "CFOP Solver Studio collects as little data as possible. This page explains what is stored, where, and how you can delete it.",
  ],
  "privacy.updated": ["Cập nhật lần cuối: 12/2026", "Last updated: December 2026"],

  "privacy.local.title": ["Dữ liệu chỉ nằm trên thiết bị", "Data that stays on your device"],
  "privacy.local.body": [
    "Lịch sử solve, phiên bấm giờ, tiến độ lộ trình, thiết lập và dữ liệu luyện tập được lưu trong bộ nhớ của trình duyệt hoặc ứng dụng (localStorage). Khi bạn không đăng nhập, những dữ liệu này không bao giờ được gửi lên máy chủ. Xóa dữ liệu trình duyệt hoặc gỡ ứng dụng sẽ xóa chúng.",
    "Your solve history, timer sessions, roadmap progress, settings and practice data are kept in the browser or app storage (localStorage). While you are signed out they are never sent to the server. Clearing browser data or uninstalling the app removes them.",
  ],

  "privacy.account.title": ["Dữ liệu khi bạn tạo tài khoản", "Data when you create an account"],
  "privacy.account.body": [
    "Email, tên hiển thị, giới thiệu và mục tiêu thời gian bạn nhập; mật khẩu được băm bằng scrypt trên máy chủ (không lưu dạng chữ thường); mã phiên đăng nhập; ngày tạo và lần đăng nhập gần nhất.",
    "The email, display name, bio and time goal you enter; your password hashed with scrypt on the server (never stored in plain text); sign-in session tokens; creation date and last sign-in.",
  ],

  "privacy.sync.title": ["Đồng bộ đám mây", "Cloud sync"],
  "privacy.sync.body": [
    "Nếu bạn bật đồng bộ, bản sao lịch sử solve, phiên và tiến độ học được lưu kèm tài khoản để dùng trên nhiều thiết bị. Dữ liệu thi đấu (phòng thi, kết quả, bảng xếp hạng) cũng gắn với tài khoản và hiển thị tên hiển thị của bạn cho người chơi khác.",
    "If you enable sync, a copy of your solve history, sessions and study progress is stored with your account so you can use several devices. Competition data (rooms, results, leaderboards) is also tied to your account and shows your display name to other players.",
  ],

  "privacy.video.title": ["Phân tích video", "Video analysis"],
  "privacy.video.body": [
    "Video bạn mở hoặc quay ở trang Phân tích video chỉ được xử lý ngay trong trình duyệt và không bao giờ được tải lên máy chủ hay lưu lại; chỉ scramble, các nước và mốc thời gian bạn ghi mới vào lịch sử. Camera chỉ bật khi bạn bấm quay và tắt khi bạn dừng. Nếu bạn dán link YouTube, trình phát của YouTube (chế độ youtube-nocookie) được nhúng vào trang và YouTube nhận địa chỉ IP của bạn như khi xem video ở bất kỳ trang nào; ứng dụng không tải video YouTube về.",
    "Videos you open or record on the Video analysis page are processed in your browser only and are never uploaded or stored; only the scramble, moves and times you log go into history. The camera is on only while you record. If you paste a YouTube link, the YouTube player (youtube-nocookie mode) is embedded and YouTube receives your IP address as with any embedded video; the app never downloads YouTube videos.",
  ],
  "privacy.telemetry.title": ["Đo hiệu năng và lỗi (ẩn danh)", "Performance and error reports (anonymous)"],
  "privacy.telemetry.body": [
    "Với khoảng một phần năm lượt truy cập, trình duyệt gửi về máy chủ của chúng tôi các chỉ số tốc độ tải trang (LCP, CLS, INP, FCP, TTFB), loại màn hình (điện thoại hay máy tính) và nhóm trang đang xem; khi có lỗi JavaScript, gửi tối đa 5 thông báo lỗi mỗi phiên, đã lược bỏ đường dẫn, email và số dài. Các báo cáo này không gắn với tài khoản, không lưu địa chỉ IP, không dùng cookie và không gửi cho bên thứ ba; chúng chỉ nằm trong nhật ký máy chủ. Nếu trình duyệt bật Do Not Track hoặc Global Privacy Control thì ứng dụng không gửi gì cả. Ứng dụng di động (Capacitor) không gửi.",
    "For about one in five visits the browser sends our server page-load metrics (LCP, CLS, INP, FCP, TTFB), the screen type (phone or desktop) and the page group being viewed; on a JavaScript error it sends at most 5 error messages per session, with URLs, emails and long numbers removed. These reports are not tied to an account, no IP address is stored, no cookies are used and nothing goes to third parties; they live only in the server logs. If your browser sends Do Not Track or Global Privacy Control, the app sends nothing. The mobile (Capacitor) apps do not send reports.",
  ],
  "privacy.thirdParty.title": ["Dịch vụ bên thứ ba", "Third-party services"],
  "privacy.thirdParty.body": [
    "Đăng nhập bằng Google hoặc Facebook chỉ nhận email, tên và mã định danh của nhà cung cấp đó để nhận ra tài khoản. Liên kết WCA lưu WCA ID của bạn và lấy dữ liệu công khai từ World Cube Association. Thông báo nhắc ôn tập (nếu bật) lưu địa chỉ đăng ký push của thiết bị. Ứng dụng không chứa quảng cáo và không bán dữ liệu.",
    "Signing in with Google or Facebook only receives your email, name and that provider's identifier to recognise your account. Linking WCA stores your WCA ID and reads public data from the World Cube Association. Review reminders (if enabled) store your device's push subscription. The app has no ads and never sells data.",
  ],

  "privacy.delete.title": ["Xóa dữ liệu và tài khoản", "Deleting your data and account"],
  "privacy.delete.body": [
    "Bạn có thể xóa tài khoản bất cứ lúc nào trong Hồ sơ → Menu → Xóa tài khoản. Việc này xóa vĩnh viễn tài khoản, các phiên đăng nhập, liên kết Google/Facebook/WCA, bản đồng bộ đám mây, dữ liệu phòng thi và đăng ký thông báo gắn với tài khoản. Công thức bạn đã chia sẻ cho cộng đồng vẫn được giữ để người khác dùng tiếp, nhưng không còn gắn với tài khoản nào. Dữ liệu lưu trên thiết bị vẫn còn cho đến khi bạn tự xóa.",
    "You can delete your account at any time from Profile → Menu → Delete account. This permanently removes the account, sign-in sessions, Google/Facebook/WCA links, the cloud copy, room data and notification subscriptions tied to the account. Algorithms you shared with the community stay available to others but are no longer linked to any account. Data stored on your device remains until you clear it.",
  ],

  "privacy.children.title": ["Trẻ em", "Children"],
  "privacy.children.body": [
    "Ứng dụng không nhắm đến trẻ dưới 13 tuổi và không chủ ý thu thập dữ liệu của trẻ. Hãy dùng chế độ không đăng nhập nếu bạn không muốn chia sẻ bất kỳ thông tin nào.",
    "The app is not aimed at children under 13 and does not knowingly collect their data. Use the signed-out mode if you do not want to share any information.",
  ],

  "privacy.contact.title": ["Liên hệ", "Contact"],
  "privacy.contact.body": [
    "Mọi câu hỏi hoặc yêu cầu xem, sửa, xóa dữ liệu, bạn gửi qua trang Liên hệ trong mục Thông tin. Tin nhắn đi thẳng tới người làm app, không công khai ở đâu cả. Khi chính sách thay đổi, ngày cập nhật ở đầu trang sẽ đổi theo.",
    "For any question, or to see, fix or delete your data, write to us from the Contact page in the Info menu. Messages go straight to the person who builds the app and are never made public. When this policy changes, the date at the top will change with it.",
  ],

  "profile.deleteAccount": ["Xóa tài khoản", "Delete account"],
  "profile.deleteTitle": ["Xóa tài khoản vĩnh viễn?", "Delete account permanently?"],
  "profile.deleteHint": [
    "Tài khoản, bản đồng bộ đám mây, dữ liệu phòng thi và các liên kết sẽ bị xóa và không khôi phục được. Công thức đã chia sẻ cho cộng đồng vẫn ở lại nhưng không còn gắn với bạn. Dữ liệu trên thiết bị này vẫn còn. Nhập email của bạn để xác nhận.",
    "Your account, cloud copy, room data and links will be removed and cannot be restored. Algorithms you shared with the community stay but are no longer linked to you. Data on this device is kept. Type your email to confirm.",
  ],
  "profile.deleteEmail": ["Email xác nhận", "Confirmation email"],
  "profile.deleteConfirm": ["Xóa vĩnh viễn", "Delete permanently"],
  "profile.deletePending": ["Đang xóa…", "Deleting…"],
  "profile.deleted": ["Đã xóa tài khoản.", "Account deleted."],
  "profile.errorDeleteMismatch": ["Email xác nhận không khớp.", "The confirmation email does not match."],
};
