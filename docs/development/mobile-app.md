# App di động (Capacitor)

App Android/iOS bọc bản web trong WebView bằng Capacitor. Mã định danh: `com.minhtuan622.cfopsolver`
(không đổi được sau khi phát hành). Cấu hình ở `capacitor.config.ts`; thư mục `android/` và `ios/` là project native.

## Cách app nói chuyện với backend

- Backend vẫn chạy trên Railway. Build cho app phải có `VITE_API_BASE_URL` (URL tuyệt đối, không có `/` cuối),
  ví dụ `https://cfopsolverweb-production.up.railway.app`.
- Cookie chéo origin không ổn định trong WebView (đặc biệt iOS), nên app gửi `Authorization: Bearer <token>`.
  Khi đăng nhập/đăng ký, request có header `x-cfop-client: native` thì server trả thêm token trong header
  `x-cfop-session-token`; `client/src/lib/nativeApp.ts` lưu và gửi lại. Trình duyệt web không đổi gì (vẫn cookie httpOnly).
- `server/_core/nativeCors.ts` chỉ mở CORS cho origin của app (`https://localhost`, `capacitor://localhost`), không bật credentials.
- Phòng thi: EventSource không gửi được header nên app dùng polling (đã có sẵn làm dự phòng).

## Build

Capacitor CLI 9 cần Node ≥ 24.

```bash
VITE_API_BASE_URL=https://cfopsolverweb-production.up.railway.app pnpm cap:sync
```

Android (cần Android Studio hoặc Android SDK + JDK 21):

```bash
pnpm exec cap open android
```

iOS (cần máy Mac, Xcode và tài khoản Apple Developer):

```bash
pnpm exec cap open ios
```

## Đăng nhập OAuth trong app

Google chặn OAuth trong WebView, nên app mở trình duyệt hệ thống (`@capacitor/browser`) tới
`/api/native-auth/start?provider=google|facebook|wca`. Xong, server chuyển về deep link
`com.minhtuan622.cfopsolver://auth?code=…` (mã dùng một lần, sống 60 giây, nằm trong bộ nhớ server). App đổi mã ở
`/api/native-auth/exchange` lấy token phiên. Mã nguồn: `server/services/nativeAuth.ts`, `client/src/lib/nativeApp.ts`.
Server giữ mã trong bộ nhớ nên chỉ đúng khi chạy một instance (như Railway hiện tại).

Cần cấu hình thêm ở nhà cung cấp:

- **Google** (Web client đang dùng cho `VITE_GOOGLE_CLIENT_ID`): thêm Authorized redirect URI
  `https://cfopsolverweb-production.up.railway.app/api/native-auth/callback` (đổi host nếu dùng domain riêng).
- **Facebook**: thêm cùng URL vào Valid OAuth Redirect URIs, bật Client OAuth Login (luồng implicit `response_type=token`).
- **WCA**: dùng lại `WCA_OAUTH_REDIRECT_URI` sẵn có, không cần thêm.

## Xóa tài khoản và quyền riêng tư

Trang `/privacy` và mục **Hồ sơ → Menu → Xóa tài khoản** (`account.deleteAccount`, xác nhận bằng email) đáp ứng yêu cầu của
App Store và Google Play. Khi nộp store, dùng `https://<domain>/privacy` làm Privacy Policy URL và làm URL hướng dẫn
xóa tài khoản trong biểu mẫu Data safety.

## Icon và splash

Icon (Android: mipmap + adaptive icon nền `#5B5BD6`; iOS: `AppIcon-512@2x.png` 1024px không alpha) và splash (nền `#F8F7F3`, logo giữa) được vẽ lại từ `client/public/icon.svg`. Muốn đổi, thay các file trong `android/app/src/main/res` và `ios/App/App/Assets.xcassets`.

## Chưa làm / cần quyết định trước khi lên store

- Ký app: keystore Android (AAB), signing certificate và provisioning iOS.
- Khai báo Data safety (Google Play) và App Privacy (Apple) trong console của store.
- Push: `push-sw.js` là Web Push, không chạy trong WebView; cần `@capacitor/push-notifications` (FCM/APNs) nếu muốn nhắc ôn tập trên app.
