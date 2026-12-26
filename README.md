# CFOP Solver Studio

Tiếng Việt · [English](README.en.md)

Ứng dụng web mã nguồn mở cho giải, luyện tập, bấm giờ và thi đấu Rubik trực tuyến.

[![CI](https://github.com/Minhtuan622/cfop_solver_web/actions/workflows/ci.yml/badge.svg)](https://github.com/Minhtuan622/cfop_solver_web/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## Demo

Thử ứng dụng trực tiếp: [cfopsolver.up.railway.app](https://cfopsolver.up.railway.app).

### Thử trong 5 phút (không cần tài khoản)

1. Ở [Trang chủ](https://cfopsolver.up.railway.app/), chọn **Thử giải mẫu CFOP** — không cần Rubik thật. Ứng dụng tính lời giải cho một scramble có sẵn; bấm **Tiếp** trong phần **Làm theo** để xem từng nước. Muốn thử scramble của mình, quay lại bước nhập khối trong bộ giải.
2. Nếu có Rubik thật, mở [Bấm giờ](https://cfopsolver.up.railway.app/timer) và giải 3×3 thường: giữ phím cách (hoặc chạm giữ đồng hồ), thả khi sẵn sàng (nếu bật inspection, giữ/thả lần nữa sau khi bắt đầu quan sát), rồi nhấn phím cách hoặc chạm lần nữa để dừng. Xem thời gian đã ghi trong [Kết quả](https://cfopsolver.up.railway.app/history). Lịch sử của khách nằm trong trình duyệt này; hãy xuất bản sao lưu trước khi xóa dữ liệu trang web. Xem [chính sách quyền riêng tư](https://cfopsolver.up.railway.app/privacy).
3. Mở [Rubik Coach](https://cfopsolver.up.railway.app/coach) để xem kế hoạch luyện dựa trên dữ liệu. Bắt đầu với 5 lượt 3×3 đầy đủ hợp lệ; gợi ý riêng theo giai đoạn còn cần ít nhất 5 lượt đủ mốc và không phạt. Coach không suy diễn mốc thiếu hoặc dùng lượt giải từ video.

Dùng **Tìm tính năng** trên thanh điều hướng máy tính/máy tính bảng hoặc **Thêm** trên điện thoại để mở các công cụ khác. Lần đầu ứng dụng dùng ngôn ngữ trình duyệt; có thể chọn **Tiếng Việt** hoặc **English** trong mục ngôn ngữ của menu tài khoản.

### Góp ý khi dùng thử

Gặp lỗi hoặc thao tác chưa tiện? Dùng [Báo lỗi](https://cfopsolver.up.railway.app/report-bug) hoặc [GitHub Issues](https://github.com/Minhtuan622/cfop_solver_web/issues) để báo lỗi, đề xuất tính năng. Mô tả bạn đã làm gì, kết quả thực tế và kết quả mong đợi. Ô tóm tắt và bước tái hiện lỗi bắt đầu trống, thông tin thiết bị chỉ đính kèm khi bạn chọn. Nếu email báo lỗi được cấu hình thì gửi không cần tài khoản; nếu không, form có lựa chọn GitHub hoặc sao chép nội dung. Mở GitHub sẽ gửi văn bản báo lỗi sang đó; issue đã đăng là công khai, nên bỏ thông tin cá nhân, dữ liệu lượt giải riêng tư và video trước khi gửi. Báo cáo lỗ hổng bảo mật qua kênh riêng trong [SECURITY.md](SECURITY.md).

## Ảnh chụp màn hình

| Trang chủ | Lời giải CFOP | Bấm giờ |
|---------|----------------|---------|
| ![Trang chủ](docs/screenshots/home.png) | ![Lời giải](docs/screenshots/solver-solution.png) | ![Bấm giờ](docs/screenshots/timer.png) |

| Kết quả | Lộ trình học | Cài đặt |
|---------|----------|---------|
| ![Kết quả](docs/screenshots/results.png) | ![Lộ trình học](docs/screenshots/study.png) | ![Cài đặt](docs/screenshots/settings.png) |

Ảnh (giao diện "giấy ấm" hiện tại) được sinh lại bằng `node scripts/capture-screenshots.mjs` khi dev server đang chạy. Trang Kết quả được chụp với dữ liệu demo (8 lượt giải 3×3 được nạp vào `localStorage`) để thể hiện chỉ số, biểu đồ xu hướng và danh sách lượt giải; các trang khác dùng trạng thái mặc định của ứng dụng.

### Chế độ tối (dark mode)

Ứng dụng có chế độ tối áp dụng cho mọi trang, kể cả bộ giải solver và khối 3D. Chuyển đổi **Sáng/Tối/Theo hệ thống** trong menu góc phải thanh điều hướng (nút chữ cái tên tài khoản → mục **Giao diện**) hoặc tại **Cài đặt → Giao diện**; lựa chọn được lưu trong `localStorage` và không nhấp nháy khi tải lại trang nhờ script pre-paint trong `index.html`.

| Trang chủ | Bấm giờ |
|-----------|---------|
| ![Trang chủ ở chế độ tối](docs/screenshots/home-dark.png) | ![Bấm giờ ở chế độ tối](docs/screenshots/timer-dark.png) |

### Giao diện mobile

Toàn bộ ứng dụng responsive trên màn hình nhỏ (ảnh dưới đây chụp ở khung 390×844px, tương đương iPhone): thanh điều hướng dưới cùng với 4 tab chính (Trang chủ, Cộng đồng, Bấm giờ, Kết quả) và nút **Thêm** mở bảng chọn các trang còn lại (kèm thẻ tài khoản, ngôn ngữ, giao diện), vùng chạm tối thiểu 44px, bấm giờ có rung và giữ màn hình sáng. Máy tính bảng và máy tính để bàn dùng thanh menu trên cùng; trên máy tính bảng có thể chuyển thanh này xuống dưới, sang trái hoặc phải trong Cài đặt. Điện thoại nằm ngang tự gọn lại để nhường chiều cao. Các lưới nội dung gom thành một cột và Timer, bộ giải vẫn dùng được đầy đủ trên điện thoại.

| Trang chủ | Bấm giờ |
|-----------|---------|
| ![Trang chủ trên mobile](docs/screenshots/home-mobile.png) | ![Bấm giờ trên mobile](docs/screenshots/timer-mobile.png) |

## Tính năng chính

- **Giải Rubik (CFOP/BLD):** nhập scramble hoặc trạng thái sáu mặt (gõ tay hoặc quét bằng camera), báo cáo theo phase, khối 3D hoặc 2D có phát lại từng nước. Opening chọn được Cross, XCross … XXXXCross hoặc "Tự động" (thử XXXXCross → XXXCross → XXCross → XCross); độ sâu tìm kiếm chỉnh trong Cài đặt từ 4 đến 12 nước (mặc định 8). Last Layer nhận diện OLL/PLL, ZBLL và 1LLL. Màu cross được đặt ở mặt D, lời giải ghi kèm phép xoay khối.
- **Bấm giờ:** đa event, scramble chuẩn WCA (định dạng TNoodle) với hướng tráo trắng U · xanh lá F; độ dài cross tối ưu của cả 6 màu cho mỗi scramble; inspection có âm báo, +2/DNF, metronome; chế độ tập trung (ẩn mọi thứ khi đang giải, đồng hồ ở giữa màn hình) và tuỳ chọn ẩn thời gian khi giải; kết nối Smart Cube và GAN Timer qua Bluetooth; replay, thống kê và cỡ chữ scramble tuỳ chọn.
- **Phiên và chế độ luyện:** gom lượt giải theo phiên như csTimer (tạo, đổi tên, gộp, đồng bộ giữa thiết bị); chế độ luyện cho 3×3 chọn loại F2L, OLL, PLL, COLL, OLLCP, ZBLL hoặc 1LLL rồi app random một case để bấm giờ, kết quả vào phiên luyện riêng và không tính vào hồ sơ hay so sánh WCA.
- **Nhập solution mọi event:** bảng ký hiệu riêng cho từng event (3×3 có nước rộng chữ thường, M/E/S; 4×4–7×7 có Rw/3Rw; Pyraminx có tip; Megaminx có R++/D--; Square-1 và Clock có bảng nút riêng), kiểm tra solution giải xong scramble, xem trước và phát lại 3D, chia sẻ lượt giải bằng link `/replay`.
- **Kết quả:** lịch sử lượt giải, chỉ số (PB, Ao5, Ao12…), biểu đồ xu hướng, lọc theo event, nhập từ csTimer và nhập/xuất JSON, CSV.
- **Giải Rubik (học từ con số 0):** lộ trình bốn chặng cho 3×3 (ký hiệu và thuật ngữ, phương pháp cơ bản theo ba layer, chuyển tiếp, CFOP đầy đủ) cùng lộ trình 2×2 (cơ bản, Ortega, CLL) và 4×4 (Reduction, parity), kèm bộ giải phương pháp cơ bản (3×3, 2×2), 4×4 Reduction, CFOP và Roux ở cùng một trang.
- **Ôn tập (SRS):** Last Layer (OLL, PLL, ZBLL, 1LLL), CFOP, 3-Style BLD, 2×2, Pyraminx, Skewb, Square-1, 4×4 Parity, 5×5 L2E, FTO L3T và FTO 2-Look; lịch ôn 7 ngày và mục tiêu mỗi ngày.
- **Rubik ảo:** xoay khối 2×2, 3×3, 4×4 bằng bàn phím (bộ phím giống csTimer) hoặc nút trên màn hình, chơi tự do, giải có giờ hoặc xếp hoa văn.
- **Thử thách hằng ngày:** mỗi ngày (đổi lúc 0 giờ giờ Việt Nam) một scramble chuẩn WCA chung cho 13 event, mỗi tài khoản một lượt chính thức, bảng xếp hạng ngày và tuần, chuỗi ngày liên tiếp, nhắc bằng thông báo đẩy (tuỳ chọn).
- **Thi đấu:** tài khoản, đồng bộ dữ liệu giữa thiết bị, phòng thi đấu, bảng xếp hạng tuần/tháng.
- **WCA:** trang `/wca` có lịch giải, **kết quả trực tiếp** của giải đang diễn ra (kèm chế độ toàn màn hình như màn chiếu tại địa điểm), **bảng xếp hạng** thế giới và Việt Nam từ bản export kết quả WCA cùng kỷ lục kèm scramble và lời giải dựng lại, hồ sơ và **so sánh hai người**, trang giải với vòng thi, **scramble chính thức theo vòng**, lịch xuất `.ics`, tra cứu luật; giải bạn đã đăng ký (kèm đếm ngược) nằm ở trang Hồ sơ. Chuông thông báo báo kỷ lục mới và giải sắp diễn ra (kèm Web Push tuỳ chọn).
- **Dựng lại lời giải từ video (thử nghiệm):** trang `/video` ước tính chuỗi nước xoay 3×3 từ video, có thể xem lại/sửa tay. File video cục bộ được xử lý trong trình duyệt; chưa có kiểm chứng độc lập trên video thật. Chế độ đối chiếu với lượt Timer đã ghi chỉ để xem, không sửa lịch sử hay cung cấp dữ liệu cho Coach. Xem [tài liệu kiểm chứng video](docs/validation/video-analysis.md).
- **Bố cục tuỳ chỉnh:** mỗi trang chính (Bấm giờ, Kết quả, Trang chủ, Hằng ngày, Hồ sơ, Rubik ảo, Lộ trình, Phòng, WCA) có nút **Bố cục** trong menu Tuỳ chọn: chọn preset Tập trung/Cân bằng/Phân tích, bật tắt từng khối và kéo thả sắp xếp; lưu trên máy và đồng bộ theo tài khoản.
- **Ứng dụng di động:** bản Android/iOS bọc web bằng Capacitor, xem [docs/development/mobile-app.md](docs/development/mobile-app.md).
- Bộ giải chạy hoàn toàn trong trình duyệt: viết bằng Rust, biên dịch ra
  WebAssembly (~300 KB, chỉ tải khi bấm giải lần đầu). Bộ giải và catalog
  thuật toán BLD được lưu lại trên máy người dùng, nên vẫn dùng được khi
  offline sau lần tải đầu.

## Phần chạy được khi không có Database

Ứng dụng có thể chạy phần lớn tính năng phía **client** mà không cần Database:

- Giải Rubik (solver), bấm giờ (Timer), học tập (Study), xem lịch sử solve cục bộ.
- Tùy chỉnh chủ đề, ngôn ngữ, cài đặt cá nhân.

Phần **yêu cầu Database** (DATABASE_URL):
- Tài khoản CFOP (đăng ký/đăng nhập, đổi mật khẩu).
- Đồng bộ dữ liệu giữa các thiết bị (cloud sync).
- Phòng thi đấu (Rooms) và bảng xếp hạng.
- Liên kết WCA qua OAuth.
- Xếp hạng WCA, lịch sử kỷ lục và scramble chính thức theo vòng (nhập từ bản export kết quả WCA).

## Chạy local nhanh

Yêu cầu Node.js 22+, pnpm **10.34.5**, Docker Desktop, Git và **Rust** (stable, cài qua [rustup](https://rustup.rs)) kèm target WebAssembly và `wasm-pack`. Database local dùng MySQL 8.4 trong Docker Compose nên không cần cài MySQL trực tiếp trên macOS hoặc Windows.

```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-pack --locked
```

`wasm-opt` (Binaryen) là tùy chọn: có thì file `.wasm` nhỏ hơn khoảng 35%. CI và Docker dùng bản phát hành **version_133** tải từ [GitHub](https://github.com/WebAssembly/binaryen/releases/tag/version_133); trên máy local nên dùng bản đó hoặc mới hơn (`brew install binaryen` trên macOS thường đủ mới). Đừng dùng gói `binaryen` của Debian bookworm (bản 108): nó làm hỏng module, bộ giải không khởi tạo được.

```bash
git clone https://github.com/Minhtuan622/cfop_solver_web.git
cd cfop_solver_web
corepack enable
pnpm install --frozen-lockfile
pnpm build:solver
pnpm db:setup
pnpm dev
```

`pnpm build:solver` biên dịch bộ giải Rust trong [`packages/solver`](packages/solver) ra `packages/solver/solver-wasm/pkg` (glue JS, `.wasm`, kiểu TypeScript). Thư mục này **không commit**; chạy lại lệnh sau mỗi lần sửa code Rust. `pnpm check`, `pnpm test`, `pnpm dev` và `pnpm build` đều cần nó (`pnpm dev` và `pnpm build` tự build khi thiếu và máy có `wasm-pack`).

`pnpm db:setup` sẽ khởi động MySQL tại `127.0.0.1:3307`, tạo/cập nhật `.env.local` và áp dụng Drizzle migration. Hãy bật Docker Desktop trước khi chạy lệnh này. Sau đó mở `http://localhost:3000`.

Các lệnh database local thường dùng:

```bash
pnpm db:stop   # dừng container, giữ dữ liệu
pnpm db:logs   # xem log MySQL
pnpm db:reset  # xóa volume và tạo lại database local
```

Database local trước đây là MariaDB? Xem cách chuyển dữ liệu ở mục 6 của [hướng dẫn phát triển](docs/development/project-guide.md).

Các luồng account, cloud sync, Rooms và WCA cần `DATABASE_URL`. WCA OAuth, Web Push (VAPID), email đặt lại mật khẩu, tắt/bật job nhập bản export WCA (`WCA_EXPORT_DISABLED`) và danh sách nước giữ scramble chính thức (`WCA_SCRAMBLES_COUNTRIES`, mặc định `VN`) là tùy chọn; bảng đầy đủ các biến nằm ở mục 5.6 của [hướng dẫn phát triển](docs/development/project-guide.md); xem [file biến môi trường mẫu](.env.example) và [hướng dẫn phát triển](docs/development/project-guide.md) để cấu hình.

## Kiểm tra trước khi mở Pull Request

```bash
pnpm build:solver
pnpm check
pnpm test --run
pnpm exec playwright install  # lần đầu, nếu máy chưa có Chromium
pnpm test:e2e
pnpm build
pnpm audit --prod --audit-level=high
```

`pnpm test:e2e` dùng Chromium do Playwright quản lý (tự động tải về). Không cần cài Chromium hệ thống.

Bộ giải Rust có test riêng, chạy trong `packages/solver`:

```bash
cd packages/solver
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo deny check advisories licenses          # cần cargo-deny (cargo install cargo-deny --locked)
cargo run --release -p cfop --example bench   # benchmark Cross/F2L (p50, p95)
```

`pnpm build` **đã chạy `tsc --noEmit` ở đầu chuỗi**, nên build fail ở local cũng là lỗi type chứ không chỉ lỗi bundling. `pnpm check` vẫn đáng chạy riêng vì nhanh hơn (không đóng gói).

## Cổng chất lượng tự động

Ngoài unit test và e2e, repo còn có các cổng kiểm tra riêng — tất cả đều chạy trong CI và đều **đỏ** khi vi phạm:

| Cổng kiểm tra | Lệnh | Chặn cái gì |
|---|---|---|
| Tương phản token | `pnpm test --run server/contrast.test.ts` | Cặp màu chính rơi dưới WCAG AA (4.5:1 cho chữ, 3:1 cho vòng focus và biểu tượng trạng thái) ở **cả hai** chế độ sáng và tối. |
| Tương phản trên trang thật | `pnpm exec playwright test e2e/contrast-a11y.spec.ts` | Vi phạm axe mới trên 6 trang chính × 2 chế độ, và danh sách vi phạm đã biết (`e2e/contrast-a11y.baseline.json`) bị lỗi thời. |
| Tính chất bộ giải | `cd packages/solver && cargo test --workspace` | Cross dài hơn 8 nước, F2L làm hỏng cross hoặc cặp đã giải, một trong 216 trạng thái hướng / 288 trạng thái hoán vị của last layer không giải đúng, một thuật toán OLL/PLL/ZBLL/1LLL không ra đúng case của nó, một trong 5000 scramble ngẫu nhiên không về trạng thái đã giải, hoặc một test proptest (nước đi rồi nghịch đảo, chuyển đổi 54 sticker, giải scramble ngẫu nhiên) thất bại. |
| Lỗ hổng và giấy phép Rust | `cd packages/solver && cargo deny check advisories licenses` | Dependency Rust có advisory RustSec hoặc giấy phép ngoài danh sách cho phép (`packages/solver/deny.toml`). |
| Giao diện phẳng | `pnpm test --run server/flatUi.test.ts` | Class đổ bóng, viền (`border-*`, `divide-*`), `ring` dùng làm viền trang trí, `outline-none`, khoảng cách gán cứng. |
| Hiệu năng bộ giải | `node scripts/bench-solver.mjs --check` | Bộ giải (bản WebAssembly thật) giải sai, hoặc một kịch bản vượt ngân sách: `cross` (mặc định 20s/đề, 80s tổng) hoặc `auto` (60s/đề, 200s tổng). |
| Bản phát hành có bộ giải | `node scripts/verify-solver-dist.mjs` (chạy cuối `pnpm build`) | `dist` thiếu worker hoặc file `.wasm` hợp lệ của bộ giải. |
| Xem trước khớp bộ giải | `pnpm test --run client/src/lib/fastCube.solver.test.ts` | Bảng nước đi dùng để xem trước scramble trong trang lệch với bộ giải ở bất kỳ nước nào (mặt, slice, xoay, wide). |

Báo cáo tương phản đầy đủ (bảng số đo, các cặp chưa đạt và giới hạn của phép đo) nằm ở [docs/validation/contrast-report.md](docs/validation/contrast-report.md).

## CI

Workflow `CI` chạy **3 job** song song trên mỗi push và pull request:

| Job | Nội dung |
|---|---|
| `Rust solver (fmt, clippy, test)` | `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test` và `cargo deny check advisories licenses` cho `packages/solver` |
| `check-test-build` | build bộ giải WASM (wasm-opt từ Binaryen 133, cùng bản với Docker) → typecheck → unit test → e2e → production build → audit dependency |
| `Solver benchmark (WASM)` | đo hiệu năng bộ giải ở chế độ kiểm tra, xuất JSON làm artifact để theo dõi xu hướng |

Ba job đều là **check bắt buộc** khi merge vào `main` — xem [docs/REPO-OWNER-CHECKLIST.md](docs/REPO-OWNER-CHECKLIST.md).

## Tài liệu

- [Mục lục tài liệu](docs/README.md)
- [Hướng dẫn ngắn cho agent và người đóng góp (AGENTS.md)](AGENTS.md)
- [Hướng dẫn phát triển chi tiết](docs/development/project-guide.md)
- [App di động (Capacitor)](docs/development/mobile-app.md)
- [Báo cáo tương phản màu](docs/validation/contrast-report.md)
- [Danh sách việc còn mở](TODO.md)
- [Đóng góp cho dự án](CONTRIBUTING.md)
- [Quy tắc cộng đồng](CODE_OF_CONDUCT.md)
- [Báo cáo lỗ hổng bảo mật](SECURITY.md)

## Công nghệ và cấu trúc chính

- Frontend React 19 + TypeScript 7 + Vite 8, Tailwind CSS 4 và Radix UI; giao diện phẳng (không viền, không bóng), màu theo token cho cả chế độ sáng và tối.
- Backend Express 5 + tRPC 11, Drizzle ORM và MySQL/MariaDB.
- Cubing.js và Three.js cho scramble và cube 3D.
- Bộ giải CFOP viết bằng Rust, biên dịch ra WebAssembly và chạy trong Web Worker.
- Vitest/Testing Library cho unit tests và Playwright cho browser E2E.

Bộ giải nằm ở [`packages/solver`](packages/solver), một Cargo workspace gồm bốn crate:

| Crate | Nội dung |
|---|---|
| `cube-core` | Mô hình cubie (8 góc, 12 cạnh, 6 tâm), mọi nước đi U R F D L B / M E S / x y z / wide, parse và format, chuyển đổi 54 sticker URFDLB có kiểm tra hợp lệ. Chỉ dùng thư viện chuẩn. |
| `cfop` | Cross và F2L (IDA* với bảng pruning), OLL 57 case, PLL 21 case có AUF, XCross..XXXXCross, ZBLL và 1LLL. |
| `big-cube` | Bộ giải 4×4–7×7 (Reduction, Yau, Hoya, BLD, LBL) bản Rust của engine TypeScript, bản TypeScript giữ làm dự phòng và được test đảm bảo cho kết quả y hệt. |
| `solver-wasm` | Binding wasm-bindgen cho trình duyệt (CFOP, BLD 3-Style, Megaminx, Square-1, khối lớn); kiểu TypeScript sinh bằng tsify. |

Sau khi sửa code Rust, chạy `pnpm build:solver` để build lại bản WebAssembly (`packages/solver/solver-wasm/pkg`, không commit). Kết quả kiểm chứng và benchmark của bộ giải: [docs/validation/rust-wasm-solver.md](docs/validation/rust-wasm-solver.md).

## Đóng góp

Issue, tài liệu, kiểm thử và Pull Request đều được chào đón. Vui lòng đọc [CONTRIBUTING.md](CONTRIBUTING.md) trước khi bắt đầu.

## Ghi công (credits)

- **Sơ đồ case FTO**: [CubeRoot](https://cuberoot.me/alg/fto) — các bộ PF (9 case), TL (5 case), LT (3 case) và TCP (18 case cơ bản) được dùng nguyên bản với ghi công. Các biến thể TCP "(2)" (17 case) dựng từ sheet [HCubist](https://hcubist.com/learn/algorithms) FTO 2-Look L3T (được phân phối tự do trên trang của tác giả).
- **Sơ đồ case Pyraminx**: [CubeRoot](https://cuberoot.me/alg/pyraminx) — 38/40 case (5 LL + 33 L4E) dùng nguyên bản với ghi công; 2 case không có bản trên CubeRoot (L4E-DEF-1, L4E-DEF-4) vẫn dùng ảnh từ cubingapp.com.
- **Sơ đồ case Skewb**: tự vẽ (flat art) bằng Cubing.js từ trạng thái case trong catalog (`scripts/generate-skewb-diagrams.mts`) — cùng trạng thái với preview 3D trong app, không dùng ảnh cubingapp.com. Algorithms: **Sarah Strong — Sarah Intermediate & Advanced** (nguồn cubingapp.com).
- **Thuật toán FTO**: sheet HCubist "FTO 3-Look L3T" và "FTO 2-Look L3T" (Bencisco / CubeRoot) — algorithms hiển thị đúng ký hiệu sheet.
- **Diagrams các lane khác** (lastLayer, CFOP, 4×4/5×5…): cubingapp.com — xem ghi chú trong repo.

## License

[MIT](LICENSE)
