import type { Dictionary } from "./index";

export const privacyWords: Dictionary = {
  "privacy.title": ["Chính sách quyền riêng tư", "Privacy policy"],
  "privacy.subtitle": [
    "Cubivance thu thập ít dữ liệu nhất có thể. Trang này nói rõ dữ liệu nào được lưu, lưu ở đâu và bạn xóa nó thế nào.",
    "Cubivance collects as little data as possible. This page explains what is stored, where, and how you can delete it.",
  ],
  "privacy.updated": ["Cubivance · cập nhật lần cuối 28/12/2026", "Cubivance · last updated 28 December 2026"],

  "privacy.local.title": ["Dữ liệu chỉ nằm trên thiết bị", "Data that stays on your device"],
  "privacy.local.body": [
    "Lịch sử solve (tối đa 10.000 lượt gần nhất, ít hơn nếu bộ nhớ đầy), phiên bấm giờ, tiến độ lộ trình, thiết lập và dữ liệu luyện tập được lưu trong bộ nhớ của trình duyệt hoặc ứng dụng (localStorage). Khi bạn không đăng nhập, những dữ liệu này không bao giờ được gửi lên máy chủ. Xóa dữ liệu trình duyệt hoặc gỡ ứng dụng sẽ xóa chúng.",
    "Your solve history (up to the latest 10,000 solves, fewer if the storage is full), timer sessions, roadmap progress, settings and practice data are kept in the browser or app storage (localStorage). While you are signed out they are never sent to the server. Clearing browser data or uninstalling the app removes them.",
  ],

  "privacy.account.title": ["Dữ liệu khi bạn tạo tài khoản", "Data when you create an account"],
  "privacy.account.body": [
    "Email, tên hiển thị, giới thiệu và mục tiêu thời gian bạn nhập; mật khẩu được băm bằng scrypt trên máy chủ (không lưu dạng chữ thường); ngày tạo và lần đăng nhập gần nhất. Nếu bạn tải ảnh đại diện hoặc ảnh nền lên, ảnh được cắt nhỏ ngay trên thiết bị rồi lưu trong cơ sở dữ liệu của chúng tôi; ảnh đại diện hiện cho người dùng khác ở phòng thi và bảng xếp hạng, ảnh nền chỉ mình bạn thấy. Bạn xóa ảnh bất cứ lúc nào trong Hồ sơ.",
    "The email, display name, bio and time goal you enter; your password hashed with scrypt on the server (never stored in plain text); creation date and last sign-in. If you upload a profile photo or a background image, it is cropped and shrunk on your device and then stored in our database; your profile photo is shown to other users in rooms and leaderboards, while the background is visible only to you. You can remove either at any time from Profile.",
  ],

  "privacy.sessions.title": ["Phiên đăng nhập", "Sign-in sessions"],
  "privacy.sessions.body": [
    "Mỗi lần đăng nhập tạo một phiên hết hạn sau 30 ngày. Máy chủ chỉ giữ bản băm của mã phiên, kèm loại thiết bị, hệ điều hành, trình duyệt, lần hoạt động gần nhất và địa chỉ IP đã che bớt (ví dụ 113.161.x.x), để bạn nhận ra các thiết bị đang đăng nhập và đăng xuất từ xa trong Hồ sơ. Trình duyệt giữ mã phiên trong một cookie bắt buộc để đăng nhập. Khi bạn vào phòng Multiplayer mà không đăng nhập, trình duyệt giữ thêm một cookie mã giữ chỗ trong 7 ngày (ứng dụng di động lưu mã này trên máy); máy chủ chỉ giữ bản băm của mã, biệt danh bạn đặt, kết quả và tin nhắn trong phòng đó, và xóa chúng khi phòng đã không còn ai quá 7 ngày. Ngoài hai cookie này, ứng dụng không dùng cookie nào khác.",
    "Each sign-in creates a session that expires after 30 days. The server keeps only a hash of the session token, together with the device type, operating system, browser, last activity and a partly hidden IP address (for example 113.161.x.x), so you can recognise signed-in devices and sign them out remotely from Profile. The browser keeps the session token in a cookie that sign-in needs. When you join a Multiplayer room without signing in, it also keeps a seat cookie for 7 days (the mobile apps store this token on the device); the server keeps only a hash of that token, the nickname you chose, and your results and messages in that room, and deletes them once the room has had nobody in it for more than 7 days. Apart from these two cookies the app uses no cookies.",
  ],

  "privacy.signIn.title": ["Đăng nhập bằng Google, Facebook và WCA", "Signing in with Google, Facebook and WCA"],
  "privacy.signIn.body": [
    "Khi đăng nhập bằng Google hoặc Facebook, ứng dụng chỉ nhận email, tên và mã định danh của nhà cung cấp đó để nhận ra tài khoản, và chỉ lưu mã định danh cùng email. Khi liên kết WCA, ứng dụng lưu WCA ID của bạn và đọc dữ liệu công khai (hồ sơ, ảnh đại diện, thành tích, các giải đã đăng ký) từ World Cube Association. Bạn gỡ từng liên kết trong Hồ sơ. Việc bạn dùng các nút đăng nhập này còn chịu chính sách riêng của Google, Meta và WCA.",
    "When you sign in with Google or Facebook, the app receives only your email, name and that provider's identifier to recognise your account, and stores only the identifier and the email. When you link WCA, the app stores your WCA ID and reads public data (profile, photo, results, registered competitions) from the World Cube Association. You can remove each link from Profile. Using these sign-in buttons is also covered by Google's, Meta's and the WCA's own policies.",
  ],

  "privacy.sync.title": ["Đồng bộ đám mây và thi đấu", "Cloud sync and competition"],
  "privacy.sync.body": [
    "Khi đã đăng nhập, bản sao lịch sử solve, phiên và tiến độ học được lưu kèm tài khoản để dùng trên nhiều thiết bị. Bản đám mây giữ tối đa 10.000 lượt và khoảng 3,5 MB; lịch sử dài hơn mức đó, nhất là khi nhiều lượt có ghi chú, thì lượt cũ nhất không được gửi lên mà chỉ còn trên thiết bị, và dữ liệu từng nước chỉ gửi cho 200 lượt mới nhất. Vì vậy đồng bộ không thay cho sao lưu: muốn giữ toàn bộ lịch sử giải, hãy tự xuất file sao lưu ở trang Kết quả. Dữ liệu thi đấu (phòng thi, tin nhắn trong phòng, kết quả, thử thách hằng ngày, bảng xếp hạng) cũng gắn với tài khoản và hiển thị tên, ảnh đại diện của bạn cho người chơi khác.",
    "While you are signed in, a copy of your solve history, sessions and study progress is stored with your account so you can use several devices. The cloud copy holds at most 10,000 solves and about 3.5 MB; with a longer history, especially one with many notes, the oldest solves are not uploaded and stay only on your device, and move-by-move data is uploaded for the latest 200 solves only. Sync is therefore not a backup: to keep your whole solve history, export a backup file yourself on the Results page. Competition data (rooms, room messages, results, daily challenges, leaderboards) is also tied to your account and shows your name and profile photo to other players.",
  ],

  "privacy.notifications.title": ["Thông báo", "Notifications"],
  "privacy.notifications.body": [
    "Thông báo chỉ bật khi bạn cho phép. Nhắc ôn tập và thử thách hằng ngày lưu địa chỉ đăng ký push của thiết bị kèm tài khoản; cảnh báo kỷ lục và giải WCA lưu địa chỉ đăng ký, múi giờ, ngôn ngữ và loại cảnh báo bạn chọn, không cần tài khoản. Nội dung thông báo được chuyển qua dịch vụ push của trình duyệt, hoặc Firebase Cloud Messaging (Android) và Apple Push Notification (iPhone) trong ứng dụng di động. Tắt thông báo trong ứng dụng hoặc trong cài đặt thiết bị sẽ xóa đăng ký.",
    "Notifications are on only if you allow them. Review and daily challenge reminders store your device's push subscription with your account; WCA record and competition alerts store the subscription, time zone, language and the alert types you chose, without needing an account. Notifications are delivered through your browser's push service, or through Firebase Cloud Messaging (Android) and Apple Push Notification service (iPhone) in the mobile apps. Turning notifications off in the app or in your device settings removes the subscription.",
  ],

  "privacy.video.title": ["Phân tích video", "Video analysis"],
  "privacy.video.body": [
    "Video bạn mở hoặc quay ở trang Phân tích video chỉ được xử lý ngay trong trình duyệt và không bao giờ được tải lên máy chủ hay lưu lại; chỉ scramble, các nước và mốc thời gian bạn ghi mới vào lịch sử. Camera chỉ bật khi bạn bấm quay và tắt khi bạn dừng. Nếu bạn dán link YouTube, trình phát của YouTube (chế độ youtube-nocookie) được nhúng vào trang và YouTube nhận địa chỉ IP của bạn như khi xem video ở bất kỳ trang nào; ứng dụng không tải video YouTube về.",
    "Videos you open or record on the Video analysis page are processed in your browser only and are never uploaded or stored; only the scramble, moves and times you log go into history. The camera is on only while you record. If you paste a YouTube link, the YouTube player (youtube-nocookie mode) is embedded and YouTube receives your IP address as with any embedded video; the app never downloads YouTube videos.",
  ],
  "privacy.telemetry.title": ["Đo hiệu năng và lỗi (ẩn danh)", "Performance and error reports (anonymous)"],
  "privacy.telemetry.body": [
    "Với khoảng một phần năm lượt truy cập, trình duyệt gửi về máy chủ của chúng tôi các chỉ số tốc độ tải trang (LCP, CLS, INP, FCP, TTFB), loại màn hình (điện thoại hay máy tính) và nhóm trang đang xem; khi có lỗi JavaScript, gửi tối đa 5 thông báo lỗi mỗi phiên, đã lược bỏ đường dẫn, email và số dài. Các báo cáo này không gắn với tài khoản, không lưu địa chỉ IP, không dùng cookie và chỉ nằm trong nhật ký máy chủ của chúng tôi. Nếu trình duyệt bật Do Not Track hoặc Global Privacy Control thì ứng dụng không gửi gì cả. Ứng dụng di động (Capacitor) không gửi.",
    "For about one in five visits the browser sends our server page-load metrics (LCP, CLS, INP, FCP, TTFB), the screen type (phone or desktop) and the page group being viewed; on a JavaScript error it sends at most 5 error messages per session, with URLs, emails and long numbers removed. These reports are not tied to an account, no IP address is stored, no cookies are used, and they live only in our server logs. If your browser sends Do Not Track or Global Privacy Control, the app sends nothing. The mobile (Capacitor) apps do not send reports.",
  ],

  "privacy.analytics.title": ["Thống kê lượt xem (Umami) và báo lỗi (Sentry)", "Page-view stats (Umami) and error tracking (Sentry)"],
  "privacy.analytics.body": [
    "Để biết trang nào được dùng nhiều, chúng tôi đếm lượt xem bằng Umami Cloud, không qua công ty quảng cáo nào. Umami không dùng cookie, không lưu gì trên máy bạn và không lưu địa chỉ IP; mỗi lượt xem chỉ có đường dẫn trang (mã phòng, ID WCA và ID tài khoản được thay bằng :id, không gửi phần sau dấu ?, trừ nhãn utm_source, utm_medium, utm_campaign gắn trong link chúng tôi đăng để biết bài nào đưa người tới), trang bạn đến từ, loại trình duyệt, hệ điều hành, loại thiết bị, ngôn ngữ và quốc gia suy ra từ IP. Khi ứng dụng gặp lỗi, thông tin kỹ thuật về lỗi (loại lỗi, dòng mã, trình duyệt, nhóm trang) được gửi tới Sentry (Functional Software, Inc., máy chủ tại Mỹ) để chúng tôi sửa. Báo cáo Sentry không có tên, email, ID tài khoản, cookie, header, nội dung bạn nhập hay địa chỉ IP. Cả hai đều tắt khi trình duyệt bật Do Not Track hoặc Global Privacy Control, và không chạy trong ứng dụng di động.",
    "To see which pages are used, we count page views with Umami Cloud, not through any ad company. Umami uses no cookies, stores nothing on your device and does not store IP addresses; each page view carries only the page path (room codes, WCA IDs and account IDs are replaced by :id, and nothing after ? is sent except the utm_source, utm_medium and utm_campaign labels on links we post, so we know which post brought a visitor), the referring page, browser, operating system, device type, language and a country derived from the IP. When the app hits an error, technical details about it (error type, code location, browser, page group) are sent to Sentry (Functional Software, Inc., servers in the USA) so we can fix it. Sentry reports carry no name, email, account ID, cookies, headers, text you typed or IP address. Both are off when your browser sends Do Not Track or Global Privacy Control, and neither runs in the mobile apps.",
  ],

  "privacy.email.title": ["Liên hệ, báo lỗi và quên mật khẩu", "Contact, bug reports and password reset"],
  "privacy.email.body": [
    "Tin nhắn ở trang Liên hệ, báo lỗi và email đặt lại mật khẩu được gửi qua dịch vụ email Resend. Tin nhắn liên hệ kèm email bạn nhập để chúng tôi trả lời, và chúng tôi chỉ dùng email đó để trả lời bạn. Báo lỗi không cần email; nếu bạn chọn, nó kèm thông tin trình duyệt như trang đang xem, ngôn ngữ, giao diện và kích thước màn hình. Bản sao lưu cơ sở dữ liệu cũng được gửi qua Resend tới hộp thư của người làm app, đã mã hóa nên chỉ người làm app mở được.",
    "Messages from the Contact page, bug reports and password reset emails are sent through the Resend email service. Contact messages include the email you enter so we can reply, and we use that email only to answer you. Bug reports need no email; if you choose, they include browser details such as the current page, language, theme and screen size. Database backups are also sent through Resend to the maintainer's mailbox, encrypted so that only the maintainer can open them.",
  ],

  "privacy.thirdParty.title": ["Nơi dữ liệu được xử lý", "Where data is processed"],
  "privacy.thirdParty.body": [
    "Máy chủ và cơ sở dữ liệu chạy trên Railway; thống kê lượt xem bằng Umami Cloud; báo lỗi qua Sentry; email gửi qua Resend; đăng nhập qua Google, Meta (Facebook) và WCA; thông báo qua dịch vụ push của trình duyệt, Firebase (Google) và Apple. Các dịch vụ này có thể đặt máy chủ ngoài Việt Nam. Ứng dụng không chứa quảng cáo, không bán dữ liệu và không chia sẻ dữ liệu cho mục đích quảng cáo.",
    "The server and database run on Railway; page views are counted by Umami Cloud; errors go to Sentry; email goes through Resend; sign-in goes through Google, Meta (Facebook) and the WCA; notifications go through your browser's push service, Firebase (Google) and Apple. These services may store data outside Vietnam. The app has no ads, never sells data and never shares data for advertising.",
  ],

  "privacy.retention.title": ["Giữ dữ liệu bao lâu", "How long data is kept"],
  "privacy.retention.body": [
    "Dữ liệu tài khoản được giữ tới khi bạn xóa tài khoản. Phiên đăng nhập hết hạn sau 30 ngày, mã đặt lại mật khẩu hết hạn sau 30 phút. Nhật ký máy chủ (gồm báo cáo hiệu năng ẩn danh) chỉ được giữ trong thời gian ngắn theo nhà cung cấp máy chủ. Bản sao lưu cơ sở dữ liệu được ghi đè xoay vòng, nên dữ liệu đã xóa cũng biến mất khỏi bản sao lưu sau tối đa vài tuần.",
    "Account data is kept until you delete your account. Sign-in sessions expire after 30 days and password reset links after 30 minutes. Server logs (including the anonymous performance reports) are kept only briefly by the hosting provider. Database backups rotate, so deleted data also disappears from backups within a few weeks at most.",
  ],

  "privacy.delete.title": ["Xóa dữ liệu và tài khoản", "Deleting your data and account"],
  "privacy.delete.body": [
    "Bạn có thể xóa tài khoản bất cứ lúc nào trong Hồ sơ → Tùy chọn → Xóa tài khoản. Việc này xóa vĩnh viễn tài khoản, ảnh đại diện, ảnh nền, các phiên đăng nhập, liên kết Google/Facebook/WCA, bản đồng bộ đám mây, dữ liệu phòng thi và thử thách, và đăng ký thông báo gắn với tài khoản. Công thức bạn đã chia sẻ cho cộng đồng vẫn được giữ để người khác dùng tiếp, nhưng không còn gắn với tài khoản nào. Dữ liệu lưu trên thiết bị vẫn còn cho đến khi bạn tự xóa. Nếu bạn đăng nhập bằng Facebook, trang Xóa dữ liệu (đường dẫn /data-deletion) hướng dẫn thêm cách gửi yêu cầu xóa từ chính Facebook.",
    "You can delete your account at any time from Profile → Options → Delete account. This permanently removes the account, profile photo, background image, sign-in sessions, Google/Facebook/WCA links, the cloud copy, room and challenge data and notification subscriptions tied to the account. Algorithms you shared with the community stay available to others but are no longer linked to any account. Data stored on your device remains until you clear it. If you sign in with Facebook, the Data deletion page (at /data-deletion) also explains how to send a deletion request from Facebook itself.",
  ],

  "privacy.children.title": ["Trẻ em", "Children"],
  "privacy.children.body": [
    "Ứng dụng không nhắm đến trẻ dưới 13 tuổi và không chủ ý thu thập dữ liệu của trẻ. Tài khoản chỉ dành cho người từ 13 tuổi. Hãy dùng chế độ không đăng nhập nếu bạn không muốn chia sẻ bất kỳ thông tin nào.",
    "The app is not aimed at children under 13 and does not knowingly collect their data. Accounts are for people aged 13 and over. Use the signed-out mode if you do not want to share any information.",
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
