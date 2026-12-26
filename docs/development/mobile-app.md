# App di động (Capacitor)

App Android/iOS bọc bản web trong WebView bằng Capacitor. Mã định danh: `com.minhtuan622.cfopsolver`
(không đổi được sau khi phát hành). Cấu hình ở `capacitor.config.ts`; thư mục `android/` và `ios/` là project native.

## Cách app nói chuyện với backend

- Backend vẫn chạy trên Railway. Build cho app phải có `VITE_API_BASE_URL` (URL tuyệt đối, không có `/` cuối),
  ví dụ `https://cfopsolver.up.railway.app`.
- Cookie chéo origin không ổn định trong WebView (đặc biệt iOS), nên app gửi `Authorization: Bearer <token>`.
  Khi đăng nhập/đăng ký, request có header `x-cfop-client: native` thì server trả thêm token trong header
  `x-cfop-session-token`; `client/src/lib/nativeApp.ts` lưu và gửi lại. Trình duyệt web không đổi gì (vẫn cookie httpOnly).
- `server/_core/nativeCors.ts` chỉ mở CORS cho origin của app (`https://localhost`, `capacitor://localhost`), không bật credentials.
- Phòng thi: EventSource không gửi được header nên app dùng polling (đã có sẵn làm dự phòng).

## Build

Capacitor CLI 9 cần Node ≥ 24.

```bash
VITE_API_BASE_URL=https://cfopsolver.up.railway.app pnpm cap:sync
```

Android (cần Android Studio hoặc Android SDK + JDK 21):

```bash
pnpm exec cap open android
```

iOS (cần máy Mac và Xcode; chạy thử trên iPhone của chính mình dùng được Apple ID miễn phí, nhưng app hết hạn sau 7 ngày và không có push; nộp App Store và APNs cần tài khoản Apple Developer trả phí):

```bash
pnpm exec cap open ios
```

## Chạy thử trên điện thoại

Chuẩn bị chung (Node ≥ 24, đã `pnpm install`):

```bash
VITE_API_BASE_URL=https://cfopsolver.up.railway.app pnpm cap:sync
```

### Android

1. Cài [Android Studio](https://developer.android.com/studio) (kèm SDK và JDK).
2. `pnpm exec cap open android` → chờ Gradle sync xong.
3. Điện thoại: bật **Tùy chọn nhà phát triển → Gỡ lỗi USB**, cắm cáp, chấp nhận hộp thoại tin cậy. Không có máy thật thì dùng **Device Manager → Create Device** (giả lập; giả lập không nhận push nếu thiếu Google Play).
4. Chọn thiết bị ở thanh trên rồi bấm **Run**. App tự cài và mở.
5. Thử: đăng nhập email, đăng nhập Google/Facebook (mở trình duyệt rồi quay về app), bật nhắc ôn tập trong Cài đặt (cấp quyền thông báo).

### iPhone (Mac + Apple ID miễn phí)

1. Cài Xcode từ App Store.
2. `pnpm exec cap open ios`.
3. Chọn target **App → Signing & Capabilities → Team** = Apple ID cá nhân (Xcode → Settings → Accounts để thêm). Nếu báo trùng Bundle ID, đổi tạm thành chuỗi riêng (ví dụ `com.<tên>.cfopsolver`) chỉ trên máy bạn, không commit.
4. Xóa capability **Push Notifications** và thông báo entitlement nếu Xcode báo tài khoản miễn phí không hỗ trợ.
5. Cắm iPhone, bật **Cài đặt → Quyền riêng tư & Bảo mật → Chế độ nhà phát triển**, chọn máy ở thanh trên, bấm **Run**. Lần đầu vào **Cài đặt → Cài đặt chung → Quản lý VPN & thiết bị** để tin cậy chứng chỉ.
6. Bản cài bằng Apple ID miễn phí hết hạn sau 7 ngày (chạy lại từ Xcode); không có push.

## Đăng nhập OAuth trong app

Google chặn OAuth trong WebView, nên app mở trình duyệt hệ thống (`@capacitor/browser`) tới
`/api/native-auth/start?provider=google|facebook|wca`. Xong, server chuyển về deep link
`com.minhtuan622.cfopsolver://auth?code=…` (mã dùng một lần, sống 60 giây, nằm trong bộ nhớ server). App đổi mã ở
`/api/native-auth/exchange` lấy token phiên. Mã nguồn: `server/services/nativeAuth.ts`, `client/src/lib/nativeApp.ts`.
Server giữ mã trong bộ nhớ nên chỉ đúng khi chạy một instance (như Railway hiện tại).

Cần cấu hình thêm ở nhà cung cấp:

- **Google** (Web client đang dùng cho `VITE_GOOGLE_CLIENT_ID`): thêm Authorized redirect URI
  `https://cfopsolver.up.railway.app/api/native-auth/callback` (đổi host nếu dùng domain riêng). Khi đổi tên miền, nhớ cập nhật lại URL này ở cả Google và Facebook, và build lại app với `VITE_API_BASE_URL` mới.
- **Facebook**: thêm cùng URL vào Valid OAuth Redirect URIs, bật Client OAuth Login (luồng implicit `response_type=token`).
- **WCA**: dùng lại `WCA_OAUTH_REDIRECT_URI` sẵn có, không cần thêm.

## Xóa tài khoản và quyền riêng tư

Trang `/privacy` và mục **Hồ sơ → Menu → Xóa tài khoản** (`account.deleteAccount`, xác nhận bằng email) đáp ứng yêu cầu của
App Store và Google Play. Khi nộp store, dùng `https://<domain>/privacy` làm Privacy Policy URL và làm URL hướng dẫn
xóa tài khoản trong biểu mẫu Data safety.

## Thông báo đẩy (push) trong app

`push-sw.js` là Web Push, không chạy trong WebView, nên app dùng đường riêng: token thiết bị lưu trong cùng bảng
`cfop_push_subscriptions` với `endpoint = native:<android|ios>:<token>`. Android gửi qua Firebase Cloud Messaging (HTTP v1),
iOS gửi thẳng tới APNs bằng khóa `.p8` (không cần Firebase SDK trên iOS). Mã: `server/services/nativePush.ts`,
`client/src/lib/nativePush.ts`, `useReviewReminders.ts`. Vòng quét nhắc ôn tập và thử thách hằng ngày dùng chung cho web và app.

### Android (Firebase, miễn phí)

1. Vào <https://console.firebase.google.com> → **Add project** → đặt tên (ví dụ `cfop-solver-studio`), tắt Google Analytics được.
2. **Project overview → Add app → Android**: Package name `com.minhtuan622.cfopsolver` → **Register app**.
3. Tải `google-services.json`, đặt vào `android/app/google-services.json` (file này không phải bí mật, được commit). Bỏ qua các bước thêm Gradle: project đã có sẵn.
4. **Project settings (bánh răng) → Service accounts → Generate new private key** → tải file JSON. File này là **bí mật**: không commit, không gửi vào chat.
5. Railway → service `cfop_solver_web` → **Variables** → thêm `FCM_SERVICE_ACCOUNT_JSON` = toàn bộ nội dung file JSON ở bước 4 → Railway tự redeploy.

### iOS (cần tài khoản Apple Developer trả phí)

1. <https://developer.apple.com/account> → **Certificates, Identifiers & Profiles → Identifiers** → App ID `com.minhtuan622.cfopsolver` (tạo nếu chưa có) → bật **Push Notifications** → Save.
2. **Keys → +** → đặt tên, tick **Apple Push Notifications service (APNs)** → Register → tải file `.p8` (**chỉ tải được một lần**) và ghi lại **Key ID** (10 ký tự). **Team ID** nằm ở **Membership details**.
3. Railway → Variables: `APNS_KEY_P8` (nội dung file `.p8`; có thể thay xuống dòng bằng `\n`), `APNS_KEY_ID`, `APNS_TEAM_ID`. Tùy chọn: `APNS_BUNDLE_ID` (mặc định `com.minhtuan622.cfopsolver`), `APNS_ENVIRONMENT=sandbox` khi thử bản cài từ Xcode (bỏ biến này cho TestFlight và App Store).
4. Xcode: mở `ios/App/App.xcodeproj` → target **App → Signing & Capabilities** → chọn Team, kiểm tra có capability **Push Notifications** (file `App.entitlements` đã được thêm sẵn).

Server dùng một môi trường APNs tại một thời điểm: token từ bản debug (sandbox) và từ TestFlight/App Store (production) không dùng chung.

## Build APK và AAB ký sẵn bằng GitHub Actions

Workflow `.github/workflows/android-apk.yml` (chạy tay: Actions → Android APK → Run workflow) build APK release ký bằng keystore trong GitHub Secrets, in SHA-1 của chữ ký ra log và upload APK (cài thử) cùng AAB (tải lên CH Play) làm artifact. `versionCode` lấy theo số lượt chạy workflow. Không commit keystore; repo là public.

Thêm 4 secret ở Settings → Secrets and variables → Actions:
- `ANDROID_KEYSTORE_BASE64`: nội dung file `.jks` đã base64 (Linux/macOS: `base64 -w0 file.jks`; Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("file.jks"))`).
- `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

SHA-1 của keystore này dùng cho Application restrictions của Android API key trong Google Cloud Console.

## Icon và splash

Icon (Android: mipmap + adaptive icon nền `#5B5BD6`; iOS: `AppIcon-512@2x.png` 1024px không alpha) và splash (nền `#F8F7F3`, logo giữa) được vẽ lại từ `client/public/icon.svg`. Muốn đổi, thay các file trong `android/app/src/main/res` và `ios/App/App/Assets.xcassets`.

## Khác biệt của app so với web

- Tải file đi qua bảng chia sẻ của hệ điều hành (`client/src/lib/browserDownload.ts`).
- Không có mục Ủng hộ (chính sách thanh toán của store) và không nhắc tới Bluetooth (WebView không có Web Bluetooth).

## Chưa làm / cần quyết định trước khi lên store

- Ký app iOS: signing certificate và provisioning.
- Khai báo Data safety (Google Play) và App Privacy (Apple) trong console của store.
