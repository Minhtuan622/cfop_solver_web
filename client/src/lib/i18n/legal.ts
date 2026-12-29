import type { Dictionary } from "./index";

/** Trang Xóa dữ liệu, trang Giấy phép bên thứ ba và câu đồng ý điều khoản ở màn đăng nhập. */
export const legalWords: Dictionary = {
  "nav.licenses": ["Giấy phép", "Licenses"],
  "nav.dataDeletion": ["Xóa dữ liệu", "Data deletion"],

  "legal.consent.before": [
    "Khi tiếp tục, bạn đồng ý với ",
    "By continuing you agree to the ",
  ],
  "legal.consent.and": [" và ", " and the "],
  "legal.consent.after": [".", "."],
  "legal.consent.terms": ["Điều khoản sử dụng", "Terms of use"],
  "legal.consent.privacy": ["Chính sách quyền riêng tư", "Privacy policy"],

  "dataDeletion.title": ["Xóa dữ liệu của bạn", "Delete your data"],
  "dataDeletion.subtitle": [
    "Cách xóa tài khoản Cubivance và mọi dữ liệu gắn với nó, kể cả khi bạn đăng nhập bằng Facebook.",
    "How to delete your Cubivance account and all data tied to it, including when you sign in with Facebook.",
  ],
  "dataDeletion.status.title": [
    "Mã yêu cầu xóa",
    "Deletion request code",
  ],
  "dataDeletion.status.body": [
    "Đường dẫn này mang mã {code}. Trang chỉ đọc mã từ đường dẫn nên không tự kiểm tra được trạng thái. Yêu cầu xóa gửi từ Facebook được xử lý ngay khi máy chủ nhận: liên kết Facebook bị gỡ, và nếu tài khoản được tạo bằng Facebook mà không có cách đăng nhập nào khác thì toàn bộ tài khoản bị xóa. Giữ mã này nếu bạn cần liên hệ với chúng tôi về yêu cầu.",
    "This link carries the code {code}. The page only reads the code from the link, so it cannot check the status itself. A deletion request sent from Facebook is processed as soon as the server receives it: the Facebook link is removed, and if the account was created with Facebook and has no other way to sign in, the whole account is deleted. Keep this code if you need to contact us about the request.",
  ],
  "dataDeletion.inApp.title": [
    "Xóa ngay trong ứng dụng",
    "Delete inside the app",
  ],
  "dataDeletion.inApp.step.1": [
    "Mở Cubivance và đăng nhập (bằng email, Google, Facebook hoặc WCA).",
    "Open Cubivance and sign in (with email, Google, Facebook or WCA).",
  ],
  "dataDeletion.inApp.step.2": ["Vào trang Hồ sơ.", "Go to the Profile page."],
  "dataDeletion.inApp.step.3": [
    "Bấm nút Tùy chọn ở góc trên của thẻ hồ sơ và chọn Xóa tài khoản.",
    "Press the Options button at the top of the profile card and choose Delete account.",
  ],
  "dataDeletion.inApp.step.4": [
    "Nhập email của tài khoản để xác nhận.",
    "Type the account's email to confirm.",
  ],
  "dataDeletion.inApp.step.5": [
    "Bấm Xóa vĩnh viễn. Tài khoản và dữ liệu trên máy chủ bị xóa ngay, không khôi phục được.",
    "Press Delete permanently. The account and its server data are removed at once and cannot be restored.",
  ],
  "dataDeletion.facebook.title": [
    "Gửi yêu cầu xóa từ Facebook",
    "Request deletion from Facebook",
  ],
  "dataDeletion.facebook.step.1": [
    "Trên Facebook, mở Cài đặt và quyền riêng tư rồi chọn Cài đặt.",
    "On Facebook, open Settings & privacy and choose Settings.",
  ],
  "dataDeletion.facebook.step.2": [
    "Chọn Ứng dụng và trang web.",
    "Choose Apps and websites.",
  ],
  "dataDeletion.facebook.step.3": [
    "Tìm Cubivance và bấm Gỡ.",
    "Find Cubivance and press Remove.",
  ],
  "dataDeletion.facebook.step.4": [
    "Mở mục Ứng dụng và trang web đã gỡ, bấm Xem cạnh Cubivance.",
    "Open the removed apps and websites list and press View next to Cubivance.",
  ],
  "dataDeletion.facebook.step.5": [
    "Bấm Gửi yêu cầu. Facebook sẽ đưa bạn một mã xác nhận và đường dẫn tới trang này để xem trạng thái.",
    "Press Send request. Facebook gives you a confirmation code and a link back to this page to see the status.",
  ],
  "dataDeletion.facebook.note": [
    "Yêu cầu từ Facebook xóa dữ liệu chúng tôi nhận từ Facebook. Nếu tài khoản được tạo bằng Facebook và không liên kết Google hay WCA, cả tài khoản sẽ bị xóa; nếu bạn còn đăng nhập bằng cách khác, chúng tôi chỉ gỡ liên kết Facebook. Muốn xóa hết trong trường hợp đó, hãy làm theo phần xóa trong ứng dụng ở trên.",
    "A request from Facebook deletes the data we received from Facebook. If the account was created with Facebook and has no Google or WCA link, the whole account is deleted; if you still sign in another way, we only remove the Facebook link. To delete everything in that case, follow the in-app steps above.",
  ],
  "dataDeletion.what.title": ["Những gì bị xóa", "What gets deleted"],
  "dataDeletion.what.body": [
    "Tài khoản, email, tên, giới thiệu, ảnh đại diện và ảnh nền, các phiên đăng nhập, liên kết Google/Facebook/WCA, bản đồng bộ lịch sử và tiến độ học, dữ liệu phòng thi và thử thách, đăng ký thông báo. Công thức bạn đã chia sẻ cho cộng đồng vẫn được giữ nhưng không còn gắn với ai. Dữ liệu chỉ nằm trên thiết bị của bạn thì bạn tự xóa bằng cách xóa dữ liệu trình duyệt hoặc gỡ ứng dụng. Bản sao lưu cơ sở dữ liệu được ghi đè xoay vòng nên dữ liệu đã xóa cũng biến mất khỏi đó sau tối đa vài tuần.",
    "Your account, email, name, bio, profile photo and background, sign-in sessions, Google/Facebook/WCA links, the synced copy of your history and study progress, room and challenge data, and notification subscriptions. Algorithms you shared with the community stay but are no longer linked to anyone. Data that lives only on your device is removed by clearing browser data or uninstalling the app. Database backups rotate, so deleted data also disappears from them within a few weeks at most.",
  ],
  "dataDeletion.help.title": ["Không đăng nhập được?", "Can't sign in?"],
  "dataDeletion.help.body": [
    "Gửi yêu cầu qua trang Liên hệ trong mục Thông tin, ghi email của tài khoản cần xóa. Chúng tôi sẽ xác minh qua email đó và xóa trong vòng 30 ngày.",
    "Send a request from the Contact page in the Info menu with the email of the account to delete. We will verify it through that email and delete it within 30 days.",
  ],

  "licenses.title": ["Giấy phép bên thứ ba", "Third-party licenses"],
  "licenses.subtitle": [
    "Cubivance được xây trên {count} gói mã nguồn mở và vài nguồn dữ liệu bên ngoài. Cảm ơn các tác giả.",
    "Cubivance is built on {count} open-source packages and a few outside data sources. Thanks to their authors.",
  ],
  "licenses.summary": ["Theo giấy phép", "By license"],
  "licenses.other.title": ["Bộ giải và dữ liệu", "Solver and data"],
  "licenses.other.solver.title": [
    "Bộ giải Rust/WebAssembly",
    "Rust/WebAssembly solver",
  ],
  "licenses.other.solver.body": [
    "Mã bộ giải là của dự án (MIT). File .wasm có biên dịch kèm thư viện chuẩn Rust và các crate wasm-bindgen, js-sys, serde, serde-wasm-bindgen, tsify-next, bumpalo, cfg-if, futures, pin-project-lite và slab, đều theo MIT hoặc MIT/Apache-2.0.",
    "The solver code belongs to the project (MIT). The .wasm file also contains the Rust standard library and the wasm-bindgen, js-sys, serde, serde-wasm-bindgen, tsify-next, bumpalo, cfg-if, futures, pin-project-lite and slab crates, all under MIT or MIT/Apache-2.0.",
  ],
  "licenses.other.blddb.title": ["BLDDB", "BLDDB"],
  "licenses.other.blddb.body": [
    "Dữ liệu công thức BLD 3-Style lấy từ dự án BLDDB của nbwzx trên GitHub, ghim theo một commit cố định.",
    "BLD 3-Style algorithm data comes from nbwzx's BLDDB project on GitHub, pinned to a fixed commit.",
  ],
  "licenses.other.wca.title": ["Dữ liệu WCA", "WCA data"],
  "licenses.other.wca.body": [
    "Thông tin giải đấu và xếp hạng dựa trên kết quả thi đấu do World Cube Association sở hữu và duy trì, công bố tại worldcubeassociation.org/results. Ứng dụng không thuộc WCA.",
    "Competition and ranking information is based on competition results owned and maintained by the World Cube Association, published at worldcubeassociation.org/results. The app is not affiliated with the WCA.",
  ],
  "licenses.other.self.title": ["Cubivance", "Cubivance"],
  "licenses.other.self.body": [
    "Mã nguồn của ứng dụng phát hành theo giấy phép MIT trên GitHub.",
    "The app's source code is released under the MIT license on GitHub.",
  ],
  "licenses.packages.title": ["Gói mã nguồn mở", "Open-source packages"],
  "licenses.search": ["Tìm gói hoặc giấy phép", "Search packages or licenses"],
  "licenses.empty": ["Không có gói nào khớp.", "No package matches."],
  "dataDeletion.openProfile": ["Mở Hồ sơ", "Open Profile"],
  "dataDeletion.openContact": ["Mở trang Liên hệ", "Open the Contact page"],
  "licenses.filterHint": ["Chọn một giấy phép để lọc danh sách gói.", "Pick a license to filter the package list."],
  "licenses.count": ["{shown} trên {total} gói", "{shown} of {total} packages"],
};
