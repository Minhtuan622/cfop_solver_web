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

## Chưa làm / cần quyết định trước khi lên store

- Đăng nhập Google, Facebook, WCA trong WebView: Google chặn OAuth trong WebView nhúng, WCA/Facebook cần redirect về app.
  Cần chuyển sang trình duyệt hệ thống (`@capacitor/browser`) + deep link/universal link. Hiện app native dùng được email + mật khẩu.
- Icon và splash screen gốc (đang là mặc định của Capacitor): tạo từ `client/public/icon-512.png`.
- Ký app: keystore Android (AAB), signing certificate và provisioning iOS.
- Chính sách quyền riêng tư (URL công khai), khai báo Data safety / App Privacy, tính năng xóa tài khoản trong app.
- Push: `push-sw.js` là Web Push, không chạy trong WebView; cần `@capacitor/push-notifications` (FCM/APNs) nếu muốn nhắc ôn tập trên app.
