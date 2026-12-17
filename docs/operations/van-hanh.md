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

## Sao lưu MySQL trên Railway

Dữ liệu MySQL nằm trên volume gắn vào dịch vụ `MySQL`. Railway sao lưu nguyên volume theo lịch hoặc bấm tay. Bản sao lưu được tính phí lưu trữ như dung lượng volume.

Trạng thái hiện tại (17/12/2026): lịch sao lưu đang **tắt**, chủ dự án quyết định chưa bật để chưa tốn thêm phí. Trong lúc đó, cách duy nhất có bản sao là bấm **Backup now** bằng tay trước thay đổi rủi ro, hoặc chép bằng mysqldump như mục bên dưới. Khi bật lịch thì sửa dòng này.

| Lịch | Giữ trong |
| --- | --- |
| Daily | 6 ngày |
| Weekly | 27 ngày |
| Monthly | 89 ngày |

Bật lịch: vào dự án trên `https://railway.com/dashboard`, bấm dịch vụ **MySQL**, mở tab **Backups**, bấm **Edit schedule** (hoặc nút lịch tương ứng), chọn Daily và Weekly, lưu lại. Nên chọn ít nhất Daily + Weekly.

Trước mỗi thay đổi rủi ro (migration xóa cột, sửa dữ liệu hàng loạt), bấm **Backup now** trong tab Backups rồi chờ bản sao lưu hiện trong danh sách.

Một lưu ý: bấm **Wipe volume** sẽ xóa luôn mọi bản sao lưu của volume đó. Không bao giờ dùng nút này trên production.

## Khôi phục

Khôi phục bản sao lưu của Railway tạo một volume mới từ bản sao lưu và gắn vào dịch vụ, volume cũ vẫn được giữ lại (không gắn) trong dự án, nên nếu chọn nhầm bản vẫn quay lại được.

1. Quyết định mốc cần quay về và ghi lại giờ sự cố (giờ UTC trong Railway).
2. Nếu sự cố còn đang ghi dữ liệu sai, tạm dừng dịch vụ `cfop_solver_web` để không ghi thêm: tab **Deployments**, menu ba chấm của bản đang chạy, **Remove**. Khôi phục xong thì **Redeploy** lại bản đó.
3. Bấm **Backup now** cho trạng thái hiện tại, phòng khi cần lấy lại dữ liệu mới hơn mốc khôi phục.
4. Trong tab **Backups** của dịch vụ **MySQL**, tìm bản sao lưu trước sự cố, bấm menu ba chấm của nó, chọn **Restore**.
5. Railway tạo thay đổi chờ áp dụng. Bấm **Deploy** ở thanh thay đổi phía trên canvas để áp dụng; MySQL khởi động lại trên volume mới.
6. Redeploy `cfop_solver_web` nếu đã dừng, rồi mở `https://cfopsolver.up.railway.app/healthz`: cần thấy `"ok": true` và `"database": { "ok": true }`.
7. Đăng nhập thử một tài khoản, mở Lịch sử và Hồ sơ để chắc dữ liệu đúng mốc.
8. Khi đã chắc ổn vài ngày, xóa volume cũ (không gắn) trong dự án để khỏi tính phí.

Migration chạy lúc khởi động (`scripts/start.mjs`). Nếu bản sao lưu cũ hơn một migration, lần khởi động sau sẽ chạy lại migration đó lên dữ liệu đã khôi phục, đây là điều mong muốn.

### Bản sao logic (không phụ thuộc Railway)

Để có một bản nằm ngoài Railway, hoặc để thử khôi phục mà không đụng production:

```bash
# Lấy chuỗi kết nối công khai: dịch vụ MySQL > Variables > MYSQL_PUBLIC_URL
mysqldump --single-transaction --routines --no-tablespaces \
  "$(node -e 'const u=new URL(process.argv[1]);console.log(`-h${u.hostname} -P${u.port} -u${u.username} -p${decodeURIComponent(u.password)} ${u.pathname.slice(1)}`)' "$MYSQL_PUBLIC_URL")" \
  > cfop-$(date +%F).sql
```

Thử khôi phục vào MySQL cục bộ (`pnpm db:setup`), rồi chạy app trỏ vào đó và mở `/healthz`. File dump chứa email và dữ liệu tài khoản, nên giữ ở nơi riêng tư và xóa khi xong.

## Khi site sập

1. Mở `/healthz`. 503 với `database.ok: false` là lỗi MySQL; không trả lời gì là lỗi dịch vụ web hoặc Railway.
2. Xem trạng thái Railway tại `https://status.railway.com`.
3. Xem log deployment mới nhất của `cfop_solver_web` và `MySQL` trong Railway.
4. Nếu bản deploy mới gây lỗi: trong tab **Deployments** của `cfop_solver_web`, chọn bản trước đó, bấm **Redeploy**.
5. Xem Sentry để biết lỗi bắt đầu từ commit nào (trường `release` là SHA commit).
