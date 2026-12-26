# Vận hành: theo dõi, báo lỗi, sao lưu và khôi phục

Ghi lại cách giữ bản production (`https://cfopsolver.up.railway.app`, dự án Railway `refreshing-delight`, môi trường `production`, hai dịch vụ `cfop_solver_web` và `MySQL`) chạy ổn và cách cứu dữ liệu khi có sự cố.

## Kiểm tra sức khỏe

Máy chủ có ba đường kiểm tra, đều trả `Cache-Control: no-store`:

| Đường dẫn | Dùng cho | Kiểm tra gì |
| --- | --- | --- |
| `/_app/health` | `HEALTHCHECK` trong Dockerfile | Tiến trình Node còn trả lời |
| `/_app/ready` | `healthcheckPath` trong `railway.json`, Railway chỉ chuyển lưu lượng sang bản mới khi đường này trả 200 | Tiến trình + `select 1` vào MySQL |
| `/healthz` | Theo dõi từ bên ngoài (UptimeRobot, Better Stack, cron…) | Như `/_app/ready`, kèm độ trễ cơ sở dữ liệu, thời gian chạy, 7 ký tự đầu của commit |

Câu hỏi cơ sở dữ liệu quá 3 giây coi như hỏng, nên bộ kiểm tra không bao giờ treo. Khi MySQL không trả lời, `/healthz` trả 503 nhưng phần `server.ok` vẫn là `true`, nhìn vào là biết hỏng ở đâu.

## Báo lỗi bằng Sentry

Sentry chỉ bật khi có DSN, bỏ trống thì không tải SDK, không gửi gì.

| Biến | Đặt ở đâu | Ghi chú |
| --- | --- | --- |
| `SENTRY_DSN` | Biến dịch vụ `cfop_solver_web` | Lỗi máy chủ: lỗi tRPC loại `INTERNAL_SERVER_ERROR`, lỗi Express chưa bắt, exception và promise rejection chưa xử lý |
| `VITE_SENTRY_DSN` | Biến dịch vụ `cfop_solver_web` (được nhúng lúc build, Dockerfile có `ARG`) | Lỗi trình duyệt và app di động. Bỏ qua khi người dùng bật Do Not Track hoặc Global Privacy Control |
| `SENTRY_ENVIRONMENT` (tùy chọn) | Như trên | Mặc định lấy tên môi trường Railway, không có thì `production` |

Dùng chung một DSN cho cả hai cũng được. Để nằm trong gói miễn phí: không đo hiệu năng (`tracesSampleRate: 0`), không Session Replay, breadcrumb chỉ giữ chuyển trang. Trước khi gửi, `shared/sentryScrub.ts` bỏ thông tin người dùng, cookie, header, body, query string; URL chỉ còn đoạn đường dẫn đầu (`/profile/123?x=1` thành `/profile`); thông báo lỗi bỏ URL, email và dãy số dài. Trong cài đặt dự án Sentry nên tắt thêm "Store native crash reports" và bật "Data Scrubber", "Use Default Scrubbers", "Prevent Storing of IP Addresses".

## Giới hạn tần suất

Mọi mutation tRPC đi qua một trần chung `WRITE_RATE_LIMIT` (600 lần ghi mỗi 15 phút cho mỗi địa chỉ, và cũng 600 cho mỗi tài khoản đang đăng nhập dù đổi địa chỉ). Trần này đủ rộng cho người dùng thật, chỉ chặn script spam các API chưa có giới hạn riêng (phòng thi, công thức, thử thách ngày, đăng ký thông báo, đồng bộ). Các thao tác nhạy cảm có giới hạn chặt hơn trong `AUTH_RATE_LIMITS` (`server/_core/trpc.ts`): đăng nhập 10 lần/15 phút cho mỗi email, đăng ký 5 lần/giờ, quên mật khẩu 5 lần/giờ, gửi báo lỗi và liên hệ 5 lần/giờ cho mỗi địa chỉ… Đường đăng nhập ngoài tRPC (WCA OAuth, đăng nhập app di động, callback xóa dữ liệu Facebook) dùng `express-rate-limit` riêng.

Bộ đếm nằm trong bộ nhớ tiến trình. Railway chạy một bản nên vậy là đủ; khi chạy nhiều bản sẽ cần chuyển sang Redis.

## Sao lưu hằng ngày qua email

Máy chủ tự sao lưu mỗi ngày một lần (`server/services/backup/`): chụp toàn bộ cơ sở dữ liệu trong một ảnh chụp nhất quán, nén, mã hóa bằng khóa công khai rồi gửi qua Resend tới các email trong `CFOP_ADMIN_EMAILS`. Không tốn thêm tiền và chạy được trên gói Free: máy chủ kiểm tra lúc khởi động rồi mỗi giờ, nên khi web đang ngủ thì lần thức dậy đầu tiên sau 24 giờ sẽ gửi bản mới.

Bảng `cfop_wca_export` chỉ lưu cấu trúc (số liệu công khai của WCA, khoảng 100 MB). Sau khi khôi phục, bảng xếp hạng WCA trống cho tới khi máy chủ nhập lại, việc này cần máy có ít nhất 900 MB bộ nhớ (`WCA_EXPORT_MIN_MEMORY_MB`).

Bật lần đầu: đăng nhập bằng tài khoản quản trị, mở `https://cfopsolver.up.railway.app/admin?tab=backup`, bấm **Tạo khóa và tải về**, kiểm tra file `.pem` đã nằm trong máy rồi bấm **Đã có file, bật sao lưu**. File khóa là thứ duy nhất mở được bản sao lưu: cất ở chỗ khác hộp thư nhận bản sao lưu, không gửi cho ai, không đưa vào repo. Biến `BACKUP_PUBLIC_KEY` (PEM hoặc base64 của khóa SPKI) dùng được khi chưa tạo khóa trên trang.

Chính sách quyền riêng tư hứa dữ liệu đã xóa biến mất khỏi bản sao lưu sau tối đa vài tuần, nên xóa các email `[Sao lưu CFOP]` cũ hơn 30 ngày (tìm `subject:"Sao lưu CFOP" older_than:30d` trong Gmail, xóa rồi dọn thùng rác).

Railway cũng có sao lưu nguyên volume (tab **Backups** của dịch vụ `MySQL`) nhưng tính phí lưu trữ và nằm cùng chỗ với dữ liệu, nên hiện không bật lịch.

## Khôi phục

1. Tải hết file đính kèm của bản cần dùng (bản lớn chia thành `.001`, `.002`…).
2. Mở thành file SQL: `pnpm backup:restore cfop-khoa-sao-luu-<ngày>.pem cfop-backup-<ngày-giờ>.cfopbak`.
3. Nạp vào một database **trống** (file không xóa bảng có sẵn nên nạp đè sẽ báo lỗi ngay): `mysql <database-trống> < cfop-restore.sql`. Thử trước trên MySQL cục bộ (`pnpm db:setup`), chạy app trỏ vào đó và mở `/healthz`.
4. Đưa lên production: tạo database mới trên dịch vụ `MySQL`, nạp file vào, đổi `DATABASE_URL` của `cfop_solver_web` sang database đó rồi redeploy. Database cũ còn nguyên để quay lại.
5. Đăng nhập thử, mở Lịch sử và Hồ sơ để chắc dữ liệu đúng mốc, rồi xóa `cfop-restore.sql`.

