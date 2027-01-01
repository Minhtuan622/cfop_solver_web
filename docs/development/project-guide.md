# CFOP Solver Studio

CFOP Solver Studio là ứng dụng web hỗ trợ giải, luyện tập và thi đấu Rubik trực tuyến. Dự án gồm frontend React/Vite, backend Express/tRPC, database MySQL/TiDB, solver CFOP/BLD chạy trong trình duyệt, cùng các module Timer, History, Study, tài khoản CFOP, WCA và Rooms.

> **Mục tiêu của tài liệu này:** giúp lập trình viên mới có thể clone project, cài dependency, chạy local, kiểm thử, build production và hiểu các ranh giới dữ liệu trước khi thay đổi mã nguồn.

## 1. Tổng quan tính năng

| Khu vực | Phạm vi chính |
|---|---|
| **Studio / Solver** | Nhập scramble hoặc trạng thái sáu mặt, giải theo CFOP, Cross, F2L, OLL/PLL, XCross đến XXXXCross, ZBLL/1LLL và xem CubeNet/3D. |
| **Timer** | Inspection, solve, +2/DNF, split, thành tích cá nhân, nhiều loại Rubik, scramble preview, replay solution và thống kê theo event, gồm phân bố thời gian, bản đồ nhiệt luyện tập, chuỗi sub-X và so sánh tuần/tháng. |
| **History** | Lọc theo loại Rubik, analytics, chọn nhiều solve, export/import và quản lý dữ liệu solve tập trung. |
| **Study** | Last Layer và 3-Style BLD, catalog công thức, SRS, drill, streak, learning path, profile học tập và tự kiểm tra bằng scramble. FTO Study không còn trong sản phẩm. |
| **Profile / Account** | Đăng ký, đăng nhập, đổi mật khẩu, quên mật khẩu, avatar (luôn là ảnh WCA, tự đồng bộ khi liên kết hoặc tải hồ sơ WCA), mục tiêu cá nhân, đồng bộ Timer/Study và liên kết WCA. |
| **Rooms** | Tạo/tham gia phòng, Best of 3/Ao5/Ao12, MBLD, chat, spectator, moderator, moderation log, rematch, lịch sử phòng và leaderboard. Cập nhật tức thì qua SSE; chủ phòng/moderator thấy cờ cảnh báo kết quả đáng ngờ. |
| **Khối khác** | Trang Giải có bộ chọn khối: 2×2×2, Pyraminx, Skewb, Megaminx và 3×3 FM giải bằng `cubing/search`; 3×3 có thêm phương pháp FM (Fewest Moves) tìm lời giải ít nước, không đảm bảo ngắn nhất tuyệt đối. |
| **WCA** | Trang `/wca` gồm tám tab: Lịch giải, **Trực tiếp** (kết quả đang diễn ra), Kỷ lục, **Xếp hạng**, Giải của tôi, Giải gần bạn, Tìm kiếm và Luật & đội ngũ. Có hồ sơ và so sánh hai người (`/wca/compare`), trang giải (vòng, scramble chính thức, lịch xuất `.ics`), tra cứu luật WCA, chuông thông báo kỷ lục/giải và OAuth WCA khi đủ cấu hình. |
| **Video** | `/video`: dựng lại lời giải 3×3 từ video ngay trong trình duyệt (xem `docs/validation/video-analysis.md`). |
| **Bố cục tuỳ chỉnh** | Mỗi trang chính cho bật/tắt và kéo thả sắp xếp khối, kèm ba preset (xem mục "Bố cục tuỳ chỉnh"). |

## 2. Stack công nghệ

| Lớp | Công nghệ |
|---|---|
| UI | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, Studio UI, Wouter |
| Data fetching | tRPC 11, TanStack Query, SuperJSON |
| Backend | Node.js, Express 5, tRPC server |
| Database | MySQL/TiDB, Drizzle ORM và Drizzle Kit |
| Rubik | Cubing.js, Three.js; bộ giải Rust (`packages/solver`) biên dịch ra WebAssembly, chạy trong Web Worker |
| Kiểm thử | Vitest, Testing Library, Playwright E2E |
| Build | Vite cho frontend và esbuild cho Express server |
| Deploy mẫu | `railway.json` build bằng `Dockerfile` đa tầng (Rust → Node → runtime) |

Ứng dụng thông thường chạy dưới dạng **một Node process**: Express mount tRPC tại `/api/trpc`, phục vụ SPA và các route OAuth/WCA; trong development process này dùng Vite middleware, còn production phục vụ `dist/public`.

## 2.1. Ranh giới module

Frontend được tổ chức theo hai lớp. `client/src/pages` giữ routing, state orchestration và kết nối tRPC; các component có tính trình bày hoặc thuộc một feature cụ thể nên đặt trong `client/src/features/<feature>/` và được xuất qua `index.ts`. Ví dụ, `client/src/features/timer/` chứa các metric card và dòng lịch sử Timer, trong khi `TimerLab.tsx` chỉ điều phối state và nghiệp vụ.

| Feature | Phạm vi |
|---|---|
| `features/timer/` | Metric card của Timer, phân tích phiên giải (`lib/timerAnalysis.ts`), smart cube và đồng hồ Bluetooth, ảnh export (`lib/timerImageExport.ts`), thẻ tiến bộ/so sánh WCA/chi tiết chỉ số, Multi-Blind, hộp thoại sửa và phát lại lượt giải. |
| `features/rooms/` | Sảnh (`RoomLobby`), danh sách thành viên, panel lượt thi, cột phải của phòng (`RoomSidebar`) cùng thanh `RoomSidebarSheet` cho điện thoại và hộp thoại xoá spectator. |
| `features/profile/` | Điều khiển tài khoản, dropdown, hộp thoại đăng nhập/đăng ký, biểu đồ tiến bộ, cloud sync, các khối của trang Hồ sơ (`ProfileHero`, `ProfileTimerStats`, `ProfileProgressCard`, `ProfileStudySummary`, `ProfileSyncCard`, `ProfileWcaSection`, `WcaProfileDetails`, `ProfileEditDialog`, `ProfilePasswordDialog`). |
| `features/puzzle-3d/` | Canvas 3D, toán camera, framing theo puzzle, hình học Square-1/Clock, phần thuần của renderer khối (`lib/cubeGuideFacelets.ts`, không import Three.js). |
| `features/solver/` | Thanh công cụ, panel nhập khối (kèm quét camera `CameraScanner` và tô màu `CubeStateEditor`), panel lời giải, tuỳ chọn F2L, state gần đây, báo cáo CFOP và nhãn/xuất kết quả (`lib/solverPresentation.ts`), đọc phase theo con trỏ (`lib/solutionView.ts`), hook phát lại/tuỳ chọn/kiểm trạng thái, cột lời giải và banner kết quả của trang Giải Rubik. |
| `features/settings/` | Nhóm cài đặt, panel theo nhóm và state tự lưu của trang Cài đặt. |
| `features/competition/` | Bộ lọc bảng xếp hạng, lễ kỳ hoàn thành phòng, bảng xếp hạng toàn hệ thống, trang bảng xếp hạng (`LeaderboardHome`, `LeaderboardTable`) và lịch sử người chơi (`PlayerHistory`) — hai trang này import thẳng module, không qua barrel, để chunk của trang Phòng thi không kéo theo. |
| `features/bld/` | Catalog 3-Style, lộ trình học, bảng công thức BLD, báo cáo BLD của trang Giải Rubik (`BldReport` + `lib/bldExecution.ts` ghép key flip/twist/parity theo BLDDB). |
| `features/last-layer/` | Thanh công cụ Study, panel luyện case, panel lịch ôn, catalog Last Layer và preview 2D. |
| `features/wca/` | Bộ lọc lịch giải WCA, danh sách theo tháng, dòng từng giải và so sánh thời gian Timer với thành tích WCA (`lib/wcaTimerComparison.ts`). |
| `features/history/` | Trang Kết quả: danh sách lượt giải nhóm theo ngày (`HistorySolveRow`) cùng panel chi tiết (`HistorySolveDetail`), hàng số liệu, biểu đồ xu hướng, bộ lọc, menu nhập/xuất, hộp thoại sửa và xoá; phép tính lọc/nhóm ngày/biểu đồ/CSV ở `lib/historyView.ts`. |
| `features/play/` | Trang Chơi: logic khối bằng phím (`lib/playCube.ts`), lịch sử lượt chơi (`lib/playHistory.ts`), bảng phím, bàn nút xoay, tab chế độ, lớp phủ đồng hồ, bảng đua, lịch sử và hộp thoại xoá. |
| `features/twoByTwo/` | Lane 2×2 của trang Học thêm, kèm sơ đồ mặt 2×2 `CubeNet2x2`. |
| `features/case-study/` | Khung dùng chung của các lane Học thêm: hook `useCaseStudyLane` (vòng SRS), bố cục `CaseStudyLaneShell`, thẻ case `CasePracticePanel`, khung 3D tải lười `LazyPuzzlePreview`. Bộ lưu tiến độ dùng chung nằm ở `client/src/lib/caseStudy.ts`. |

**Quy tắc import.** Bên trong một feature dùng đường dẫn tương đối (`./X`, `../lib/X`); chỉ dùng barrel `@/features/<x>` khi import từ **bên ngoài** feature đó. Nhờ vậy không phát sinh cycle barrel↔member. Khi code shell chỉ cần persistence helper (cloud sync, Settings, Profile), import từ `@/features/bld/lib` hoặc `@/features/last-layer/lib` thay vì barrel đầy đủ — barrel component sẽ kéo toàn bộ Study UI vào entry chunk. Riêng đường dẫn 3D có ngoại lệ: import động của Three.js/Cubing phải trỏ **module path cụ thể**, không bao giờ trỏ barrel, để giữ nguyên ranh giới chunk — `e2e/lazy-3d-loading.spec.ts` khóa hành vi này.

Backend tách theo domain và hạ tầng. `server/routers/` chứa procedure Account, Competition và WCA (router Competition chia 18 procedure thành `competitionStats`, `competitionRooms`, `competitionModeration`, `competitionRounds`, với bộ đệm/giới hạn tần suất dùng chung ở `competitionState.ts`; `competition.ts` chỉ ghép lại và giữ nguyên tên export); `server/services/wcaApi.ts` re-export ba module trong `server/services/wca/` (`types`, `http` có cache và giới hạn tần suất, `queries`); `server/db/` chứa helper truy vấn theo domain; `server/infrastructure/` chứa các tiện ích dùng chung như cache. Các file barrel (`server/routers.ts`, `server/db.ts`, `server/cache.ts`) được giữ lại để bảo toàn import cũ và giảm rủi ro khi mở rộng module.

Khi thêm tính năng mới, ưu tiên tạo module trong boundary phù hợp, expose API qua barrel của feature/domain và bổ sung regression cho import boundary trước khi thay đổi page hoặc router hiện hữu.

## 2.2. Quy ước UI/UX

### Design token

Mọi màu mới của app phải là **CSS token** trong `client/src/index.css`, không hardcode hex trong TSX. Token khai báo cho **cả hai** palette: block `:root, [data-theme="light"]` và block `[data-theme="dark"]`, rồi expose qua `@theme inline` để Tailwind sinh utility tương ứng (`bg-surface`, `text-ink`, `border-line`...).

| Token | Dùng cho |
|---|---|
| `--canvas`, `--surface`, `--surface-2`, `--surface-3` | Nền app và các lớp panel. |
| `--ink`, `--muted`, `--line` | Chữ chính, chữ phụ và vạch phân cách siêu nhỏ (`cube.css`, vạch `bg-line` giữa nút trong toolbar). |
| `--primary` (+ `--primary-hover`, `--primary-soft`) | Màu nhấn. |
| `--accent`, `--accent-soft` | Màu nhấn phụ. |
| `--success`, `--warning`, `--danger`, `--info` (+ biến `-soft`) | Trạng thái. |
| `--cube-stage*` | Nền khối 3D và màu nhấn của Studio. |

Giao diện của app là **kiểu phẳng**: không đổ bóng và **không có bất kỳ đường
viền hay đường kẻ phân cách nào** — các khối tách nhau chỉ bằng nền và khoảng
cách. Vòng focus bàn phím gồm **outline đặc** từ `:focus-visible` trong
`index.css` và `ring-*` trên từng phần tử; đây là chỉ dẫn tiếp cận, không phải
trang trí. Class `outline-none` / `focus-visible:outline-none` **bị cấm** vì
lớp `utilities` sẽ xoá outline toàn cục, chỉ còn hào ring 20% không đạt 3:1.
`cube.css` vẫn viền sticker vì đó là hình học của khối Rubik.
`server/flatUi.test.ts` chặn đổ bóng, viền (`border`, `border-b/t/l...`,
`divide-*`) và `outline-none` tái xuất hiện, đồng thời khẳng định khối
`:focus-visible` toàn cục vẫn còn.

Vì màu là tín hiệu duy nhất còn lại, `server/contrast.test.ts` kiểm tra tự
động tỉ lệ tương phản WCAG 2.x của các cặp màu chính ở **cả hai** chế độ
sáng và tối (4.5:1 cho chữ, 3:1 cho vòng focus và biểu tượng trạng thái).
Mọi cặp trong bảng đều **đạt**; cơ chế `KNOWN_FAILURES` vẫn được giữ để ghi
nhận cặp chưa đạt kèm lý do (hiện đang **rỗng**) — nếu đổi palette làm tụt
một cặp, test đỏ cho tới khi cặp đó được sửa hoặc được ghi lại. Bảng số đo
đầy đủ ở `docs/validation/contrast-report.md`.

Quy tắc phẳng áp dụng cho giao diện gốc và cho mọi class trong TSX. Các phong cách
người dùng tự chọn trong Cài đặt (`lib/uiStyle.ts`) được phép vẽ viền, bóng và
hoạ tiết riêng trong `styles/uiStyleDecor.css`; màu của chúng nằm ở
`styles/uiStyles.css` và được kiểm tương phản như bảng màu gốc.

Khoảng cách cũng có quy tắc riêng: chỉ dùng **scale Tailwind** (`gap-4`,
`py-3`…), không "gán cứng" bằng giá trị tuỳ ý (`px-[37px]`, `mt-[10px]`) —
scale chạy theo `--spacing` nên co giãn theo cỡ chữ, giá trị tuỳ ý thì không.
Và một khối không được **vừa có `mt-*` vừa có `pt-*`** (margin-top + padding-top
trong cùng class): đó là đệm đôi — từng dùng để né đường kẻ đã bị xoá, giờ thành
khoảng chết. Tách dọc bằng `mt-*` là đủ; `pt-*` chỉ dùng khi cần đệm bên trong
khối. `server/flatUi.test.ts` chặn cả hai (quét mọi chuỗi literals trong
client, kể cả class nằm trong `cn(…)`).

Hai nơi khác thường cần nhớ:

- **Repo không dùng Bootstrap.** Class của Bootstrap (`card`, `col-lg-4`, `row`, `d-flex`, `btn btn-primary`, `text-muted`, `rounded-pill`...) không tồn tại nên **không có tác dụng gì**, và giao diện hỏng mà không báo lỗi. Dùng utility Tailwind tương đương. `node scripts/audit-bootstrap-classes.mjs` liệt kê class Bootstrap còn sót.
- **Dark mode** do `data-theme` trên `<html>` điều khiển (`client/src/lib/theme.ts`, script inline trong `client/index.html` chạy trước first paint). Dùng utility theo token (`bg-surface`, `text-muted`) thay cho class cứng `bg-dark`/`text-white`.
- **Cỡ chữ theo vùng chứa** dùng container query (`@container` + `cqw`), không dùng `vw`: đặt trong một cột hẹp thì `vw` làm chữ tràn ra ngoài khối.

**Stage Cube 3D** phải đủ chỗ cho cả góc xoay lẫn mức zoom tối đa, không chỉ
khung mặc định: `Cube3DGuide` dùng `min-h-84` (336px) và trần zoom `1.25`
(nhân `DISPLAY_SCALE` 1.25). `e2e/cube-stage-bounds.spec.ts` đo hình học thật
để chặn cube tràn khỏi stage.

### Phong cách giao diện

Ngoài bảng màu mặc định ("giấy ấm") còn các phong cách đặt bằng `<html data-style>`, độc lập với `data-theme`. Token màu, góc bo và font của chúng ở `client/src/styles/uiStyles.css`; danh sách, font cần tải và bảng màu dùng để tính tương phản ở `client/src/lib/uiStyle.ts`. Thêm token màu mới vào `index.css` thì xem lại từng phong cách; `server/contrast.test.ts` chạy mọi cặp trên từng bảng màu.

### Trang trí theo mùa

`client/src/lib/season.ts` quyết định mùa theo ngày trên máy (bảng mùng 1 Tết và rằm Trung thu cần thêm năm mới sau 2032) và trang nào có khung cảnh hay đồ rơi. Mỗi mùa là một mục trong bảng `THEMES` của `SeasonDecor.tsx`; hình vẽ ở `client/src/components/common/season/` chỉ tải khi đang trong mùa; màu và chuyển động ở `client/src/styles/season.css`. Người ở Việt Nam thấy đủ bộ (`FIXED_DAYS`, Tết, Trung thu), nơi khác chỉ có `WORLD_DAYS`; `detectAudience` đoán từ múi giờ và ngôn ngữ, không dùng vị trí. Thêm mùa mới thì thêm cả `season.greeting.*` và `season.about.*` (bấm lời chúc sẽ hiện). Lựa chọn của người dùng lưu theo máy ở `cfop-season-decor` và `cfop-season-region`. Valentine rơi trong mùa Tết dùng bộ chung `tetvalentine`. Màu cả web theo mùa ở `client/src/styles/seasonColors.css` (đè phong cách và màu tự chọn bằng `!important`, `server/seasonColors.test.ts` giữ độ tương phản); thêm mùa mới thì thêm cả bảng sáng và tối.

### Primitive

Component trình bày dùng chung nằm ở `client/src/components/ui/`. Dùng lại thay vì viết lần thứ hai:

| Primitive | Thay cho |
|---|---|
| `EmptyState` | Trạng thái rỗng tự dựng. |
| `StatTile` | 6 bản thẻ số liệu trùng lặp. |
| `Field` | Label + control + help/error. |
| `IconButton` | Nút chỉ có icon (trước đây vá DOM runtime). |
| `PendingButton` | Nút đang chờ: disable + spinner + `aria-busy`. |
| `StatusFeedback` | Alert/empty/error banner. |
| `PageHeader`, `Eyebrow`, `SectionCard` | Tiêu đề trang và tiêu đề section. |
| `SkeletonCard`, `SkeletonList`, `SkeletonTable` | Trạng thái loading. |
| `Dialog` + `DialogContent/Header/Title/Description/Footer` | Hộp thoại theo WAI-ARIA dialog pattern. |
| `ConfirmDialog` | Xác nhận thay cho `window.confirm`. |
| `Dropdown` | Menu thả xuống dùng chung (`role="menu"`, đóng bằng Escape và bấm ra ngoài). |
| `Switch` | Công tắc bật/tắt (`role="switch"`) kèm nhãn và phần giải thích. |

Quy tắc khi viết primitive:

- **Không import Three.js/Cubing** — primitive nằm trong chunk eagerly-loaded, import 3D sẽ phá ranh giới chunk (`e2e/lazy-3d-loading.spec.ts`).
- **Không thêm `<main>`/`<h1>`** — `App.tsx` đã sở hữu `<main id="main-content">` và mỗi trang chỉ có **đúng một `<h1>`**.
- Mọi form control phải có `<label>` nhìn thấy được hoặc `aria-label`; mọi nút icon phải có accessible name.
- Không dùng `window.confirm`/`window.alert`; dùng `Dialog`/`ConfirmDialog`.

### i18n

Một convention duy nhất: **`t("namespace.key")`**.

- Từ điển nằm ở `client/src/lib/i18n/`, mỗi file là một namespace (`timer`, `history`, `profile`, `rooms`, `settings`, `solver`, `competition`, `wca`, `shell`, `common`); `index.ts` gộp chúng thành một dictionary.
- Mỗi key có **hai** giá trị: `[tiếng Việt, tiếng Anh]`. Thêm key mới thì phải đủ cả hai.
- `useLanguage()` trả `{ language, vi, setLanguage, t }`; chỉ dùng `vi` khi cần nhánh nhị phân, còn lại dùng `t()`.
- Placeholder là `{name}`: `t("timer.generating", { event: eventLabel })`.
- Khách chọn ngôn ngữ ở navbar và ở trang cài đặt (`components/nav/LanguageSwitcher.tsx`); lựa chọn được nhớ trong `localStorage["cfop-language"]`, `<html lang>` đi theo và được set trước first paint trong `client/index.html`.
- **Câu của server phải có trong `shared/serverMessages.ts`.** Server viết bằng tiếng Việt, nên client tra bảng này rồi hiện theo ngôn ngữ của giao diện; câu không có trong bảng không bao giờ hiện nguyên văn. `server/serverMessages.test.ts` quét mã nguồn server, nên thêm câu mới mà quên dịch sẽ fail.

### Thông báo

`sonner` là toast service duy nhất, mount một lần qua `<AppToaster />` trong `AppShell`. Màu toast bám theo token của theme trong `index.css` nên đọc đúng ở cả hai palette. Không tự dựng banner toast trong page.

### Điều hướng

Điều hướng đổi theo cỡ màn hình, đích đến dùng chung ở `components/nav/navDestinations.ts`:

| Màn hình | Điều hướng |
|---|---|
| Dưới 768px (điện thoại) | **Thanh tab dưới** (`BottomTabBar`, bốn tab trong `PRIMARY_TABS`): Trang chủ · Giải Rubik · Bấm giờ · Kết quả · Thêm. "Thêm" mở sheet theo nhóm (`MORE_GROUPS`): Luyện tập (Video, Rubik ảo), Cạnh tranh (Hằng ngày, Phòng thi, Xếp hạng), WCA, Thông tin. Không có thanh trên; thẻ tài khoản, ngôn ngữ và giao diện nằm ở đầu sheet. Có tính vùng an toàn (`pb-safe`). |
| 768–1023px (tablet) | **Thanh dọc gọn bên trái** (`SideRail`, danh sách `RAIL_DESTINATIONS`): icon trên, chữ dưới, cuộn được. |
| Từ 1024px (máy tính) | Thanh trên (`AppNav`): Giải Rubik, nhóm Luyện tập (Bấm giờ, Kết quả, Video, Rubik ảo), nhóm Cạnh tranh (Hằng ngày, Phòng thi, Xếp hạng), WCA, nhóm Thông tin. |

Điện thoại nằm ngang (chiều cao thấp, biến thể Tailwind `short:`) thì thanh trên thu thành một cột nhỏ ghim ở góc trái dưới để nhường chiều cao cho nội dung. Ở máy tính và tablet, đầu trang chỉ còn logo và **menu tài khoản** (avatar). **Cài đặt không còn là tab trên thanh**: nó nằm trong menu tài khoản, kể cả khi chưa đăng nhập. Thanh tab và thanh dọc có `data-focus-hide` nên tự ẩn khi bấm giờ ở chế độ tập trung.

- Nút tài khoản hiện avatar; `aria-label` là "Tài khoản và tuỳ chọn".
- Menu nào cũng dùng chung primitive `Dropdown` (`components/ui/Dropdown.tsx`) — `role="menu"`, `menuitem`/`menuitemradio`, đóng bằng Escape và bấm ra ngoài. **Rê chuột là mở** (trễ 80 ms, đóng sau 150 ms khi rời; chỉ với chuột; tắt bằng `openOnHover={false}`). Ô chọn trong form (`Select`) không mở khi rê. Trong menu tài khoản, đổi ngôn ngữ hoặc giao diện **không đóng menu** (`onSelect` gọi `preventDefault`).

### Giao diện cảm ứng (điện thoại và tablet)

- **Vùng chạm tối thiểu 44px** cho mọi điều khiển trên thiết bị chạm (`pointer: coarse`): luật CSS trong `index.css` cho `button`, tab, menu item, ô nhập, và `coarse:` (biến thể Tailwind) trong `Button`, `IconButton`, `Checkbox`, `Switch`. `e2e/touch-layout.spec.ts` kiểm bốn trang chính. Điều khiển mới phải đạt 44px; không dùng `hover:` làm cách duy nhất để lộ nội dung.
- Ô nhập luôn **16px trên cảm ứng** để iOS không tự phóng to; `touch-action: manipulation` bỏ trễ chạm đúp.
- **Bottom sheet**: `Sheet` (`components/ui/Sheet.tsx`), `Dialog` (từ dưới lên trên điện thoại) và `Dropdown` (khi `useSheetMode()` = cảm ứng + dưới 768px) đều trượt từ đáy, có tay nắm và vùng an toàn. Từ `sm` trở lên hộp thoại vẫn nằm giữa.
- Đệm vùng an toàn dùng utility `pb-safe`, `pb-sheet`, `pb-tabbar` (khai báo trong `index.css`), không viết giá trị tuỳ ý.
- Toast nổi phía trên thanh tab dưới (`mobileOffset` trong `AppToaster`).
- Bấm giờ: chạm giữ rồi thả để bắt đầu, chạm lần nữa để dừng; vùng bấm cao tối thiểu 18rem trên cảm ứng.

### Bố cục tuỳ chỉnh

Người dùng tự chọn trang hiện những khối nào và theo thứ tự nào. Nút **Bố cục** nằm trong menu **Tuỳ chọn** của từng trang và mở `components/common/LayoutSheet.tsx`.

- Trạng thái ở `client/src/lib/layoutPrefs.ts`: mỗi trang có `preset` (`focus` · `balanced` · `analysis`), `overrides` (khối bị bật/tắt tay) và `order` (thứ tự kéo thả, dùng `@dnd-kit`). Lưu ở `localStorage["cfop-layout-v1"]` và đi theo cloud sync (`cloudSync.ts` có trường `layout`, gộp theo `mergeLayout`).
- Mỗi trang khai báo một danh sách `BlockDef` (`id` + preset nào hiện khối đó) rồi gọi `useLayoutPrefs(pageId, defs)`. Trang đang dùng: `timer`, `history`, `home`, `daily`, `profile`, `play`, `learn`, `rooms`, `wca`.
- Khối mới xuất hiện sau cùng theo thứ tự mặc định; id đã bỏ khỏi mã tự bị loại khi đọc (`normalizePageLayout`), nên đổi tên id là mất tuỳ chỉnh của người dùng.
- Trang `wca` dùng chính các tab làm khối; tab mở bằng `?tab=` vẫn hiện dù đã bị ẩn.
- Thêm khối mới: thêm `BlockDef`, bọc phần giao diện bằng `isVisible(id)`, thêm chuỗi i18n; test gài dây ở `client/src/lib/layoutPrefs.test.ts` và `components/common/LayoutSheet.test.tsx`.

### Trang cài đặt

Trang Cài đặt chia theo **nhóm** thay vì một dải cài đặt dài:

- Danh sách nhóm là `role="tablist"` (`features/settings/components/SettingsGroupTabs.tsx`), mỗi nhóm một `role="tabpanel"`; **chỉ một panel hiện tại một lúc**, điều hướng bằng phím mũi tên.
- Năm nhóm: **Lời giải** (solver) · **Bấm giờ** (timer) · **Học tập** (study) · **Giao diện** (appearance) · **Tài khoản liên kết** (chỉ khi đã đăng nhập, `visibleSettingsGroups`). Danh sách nhóm có icon, dính khi cuộn trên màn rộng và thành hàng chip cuộn ngang trên điện thoại.
- Mọi thay đổi vẫn **tự lưu** (debounce 350 ms) — xem `features/settings/lib/useSettingsState.ts`; trạng thái lưu nằm ở `actions` của `PageHeader`.
- Giải thích dài được **gập lại** trong `<details class="cfop-settings-note">` thay vì để nguyên một khối màu xanh.
- Nút “Khôi phục mặc định” nằm dưới panel, canh phải.

### Kết quả WCA trực tiếp

Tab **Trực tiếp** của `/wca` và trang `/wca/live/:id` (`client/src/features/wca-live/`, server `server/services/wca/live.ts`, kiểu dùng chung `shared/wcaLive.ts`) đọc kết quả thi đấu đang diễn ra từ GraphQL của WCA Live; người dùng không cần đăng nhập.

- Tuyến tRPC: `wca.liveCompetitions` (danh sách giải đang chạy), `wca.liveCompetition` (nội dung giải và các vòng) và `wca.liveRound` (kết quả một vòng). Server cache ngắn (danh sách ID 24 giờ, giải 30 giây, kết quả vòng `LIVE_RESULTS_TTL_MS` = 8 giây) để nhiều người xem không đè lên WCA.
- Client tự làm mới: giải 30 giây một lần, kết quả vòng đang chọn theo `RESULTS_REFRESH_MS`.
- **Chế độ toàn màn hình** (`ResultsProjector`) giống màn chiếu tại địa điểm: chia trang vừa màn hình, mỗi trang giữ 10 giây, thoát bằng Escape.
- Lược đồ GraphQL viết theo schema công khai của `thewca/wca-live`; chưa kiểm với một giải đang diễn ra thật (sandbox phát triển không gọi được host WCA), nên sau deploy hãy mở một giải đang chạy để xác nhận.

### Trang lịch giải WCA

Trang `/wca` đọc lịch giải như một **lịch**, không phải một bức tường thẻ:

- Giải được gom theo **tháng bắt đầu**; mỗi tháng là một `<section>` có `<h2>` riêng và một pill đếm số giải.
- Mỗi giải là **một dòng**: cột ngày (số ngày + tháng) · tên giải · dòng meta (cờ quốc gia, thành phố, nước, địa điểm).
- **Tên giải là link** tới trang giải của WCA — không còn 21 nút “Trang giải WCA” giống hệt nhau.
- Địa điểm trong feed WCA viết dạng markdown `[Tên](url)`; `features/wca/lib/wcaCalendar.ts` bóc ra **tên + link** để raw markdown không bao giờ lộ lên giao diện.
- Bộ lọc gồm **khoảng thời gian** (3 preset + 2 ô ngày), **quốc gia** và **tìm kiếm tức thì**; số kết quả hiện bằng `role="status"` để screen reader nghe được.
- Badge trạng thái chỉ hiện khi giải **không** ở trạng thái “đã duyệt”; badge “Đã duyệt” lặp lại ở mọi dòng chỉ là nhiễu.

### Trang giải Rubik

Trang `/` là một **không gian làm việc** hai cột, không phải một card chồng card:

- **Thanh công cụ gọn** ở trên: hai nhóm nút `aria-pressed` (chế độ solver · nguồn đầu vào) và trạng thái `role="status" aria-live="polite"`. Dưới hàng là dòng gợi ý + link “Đặt lại”.
- **Cột trái — “Khối của bạn”**: ô nhập có `<label>` thật, badge nhị phân theo chế độ, nút “Scramble ngẫu nhiên”, và các khối gập bằng `<details>` native (cài đặt slot F2L · quét camera · dán 54 sticker).
- **Cột phải — “Lời giải”**: khối cube 2D/3D và **khối phát lại chỉ hiện khi đã có lời giải** — trước đó có một dòng nhắc bấm nút.
- **Báo cáo CFOP** nằm full-width dưới cả hai cột; số lượt và số chặng gộp vào header của chính báo cáo nên không còn thẻ số liệu trùng lặp.
- Các khối gập dùng `<details>` native, không cần JS.

### Link chia sẻ, luyện case và phân tích solve

- **Trang Giải: ba màn và bảng phương pháp** (`pages/Home.tsx`, `features/solver/lib/solveMethods.ts`, `features/solver/components/SolverWizardStepper|SolverChooseStep|SolverFollowGuide.tsx`, `features/solver/lib/followSteps.ts`): vào `/` là màn **Chọn phương pháp** (thẻ lấy từ `SOLVE_METHODS`: CFOP, Roux, FM (Fewest Moves) và 3×3 BLD; khối khác như 2×2, Pyraminx nằm ở phần mở rộng), rồi **Nhập khối** (mặc định tô màu khối thật, có quét camera và smart cube; ký hiệu scramble là tab phụ, ô không điền sẵn), rồi **Làm theo** (một bước một lần, nước đang làm được đánh dấu, Lùi/Tiếp theo từng nước, cách xoay khối trước khi giải nằm ngay trên các nước, cả lời giải và chú giải ký hiệu gập bên dưới). **Thêm phương pháp giải 3×3 mới không phải sửa `Home.tsx`**: (1) nếu dùng bộ giải kiểu puzzle (`engine: "puzzle"`), đăng ký bộ giải trong `features/puzzle-solver/lib/puzzleSolve.ts` (`OTHER_PUZZLES`, nên trả `phases` để thẻ Làm theo chia theo giai đoạn, tên giai đoạn dịch bằng khoá `phase.<tên>`; không có `phases` thì lời giải chia nhóm 7 nước); (2) thêm một dòng vào `SOLVE_METHODS`; (3) thêm chuỗi `solveMethod.<id>.label|hint|badge` vào `lib/i18n/solver.ts`. `solveMethods.test.ts` kiểm id, kind chia sẻ, giá trị loại khối không trùng, bộ giải có thật, link chia sẻ chấp nhận và chuỗi đủ hai ngôn ngữ. Bước nhập dùng chung cho mọi phương pháp: trạng thái tô màu đổi bằng `faceletsToPainting` rồi `solveFromPainting(puzzleId)`, scramble đi `solveOtherPuzzle(puzzleId)`. Riêng CFOP (`engine: "cfop"`) dùng bộ giải tích hợp có báo cáo OLL/PLL, cài đặt F2L và banner kết quả, BLD (`engine: "bld"`) có thẻ ở màn chọn nhưng giữ giao diện memo riêng (`legacy` trong `Home.tsx`, như các khối 2×2, Pyraminx...). Link chia sẻ `?k=` theo `shareKind` của phương pháp (`cfop`, `333roux`, `fm`...) vào thẳng màn Làm theo và tự giải; `?k=bld` và khối khác vào bộ giải riêng.
- **Link chia sẻ trang Giải** (`features/puzzle-solver/lib/shareLink.ts`): `/?k=<khối>&s=<scramble>` hoặc `&f=<54 sticker>` (chỉ cfop/bld). `k` ∈ `cfop | bld | fm | 222 | pyram | skewb | minx | clock | 333roux`. Mở link thì điền sẵn đầu vào và **tự giải một lần**; mọi giá trị bị kiểm (khối trong danh sách, ký tự `[A-Za-z0-9'+\- ]`, ≤ `MAX_SCRAMBLE_LENGTH` = 600 ký tự, đủ cho scramble WCA 7×7, đúng 54 chữ `URFDLB`), link sai bị bỏ qua. Ở chế độ Trạng thái của khối khác, link mang scramble dựng lại từ lời giải. Nút "Chia sẻ link" (`ShareLinkButton`) nằm cạnh thanh công cụ.
- **Scramble thật cho từng case** (Học thêm): `CaseScrambleRow` hiện chuỗi lượt đưa khối **đã giải** về case (nghịch đảo thuật toán, đúng chuỗi mà khung xem trước dùng), nút sao chép, "Mở trong Timer" (`/timer?event=<id>&scramble=…`, kiểm bởi `lib/timerLink.ts`) và, với 3×3, "AUF ngẫu nhiên". Có ở 2×2, Skewb, Pyraminx, Square-1, 5×5 L2E, 4×4 Parity, Roux và CFOP/Last Layer/BLD; **không có** ở hai lane FTO vì thuật toán dùng `{…}` mà KPuzzle FTO không đọc được. Timer giữ nguyên component khi chuyển từ `/learn/review` sang `/timer` nên đọc link bằng `useSearch`, không chỉ lúc mount. `?case=<id>` chọn sẵn case trong `useCaseStudyLane`.
- **Phân tích solve smart cube**: `useSmartCube` ghi thời điểm từng nước (nước đầu = 0, đo bằng `performance.now()` lúc nhận) và Timer lưu `solution` (chuỗi nước) cùng `moveTimes` vào lịch sử. `features/timer/lib/solveAnalysis.ts` (hàm thuần, kiểm bằng lời giải của bộ giải thật) tách từng giai đoạn thành **nhận diện** (từ lúc xong giai đoạn trước tới nước đầu) và **thực hiện**, TPS theo HTM (gộp `R R` thành `R2`), quãng dừng ≥ 0,4 s dài nhất, và nhận diện **OLL/PLL** bằng catalog CFOP (OLL theo mặt nạ định hướng + kiểm bằng thuật toán, PLL khớp toàn khối, đều cho phép AUF). `SolveAnalysisDialog` (nạp lười) thêm phát lại đúng nhịp (quãng nghỉ giữ trong 0,11–2,5 s), so với bộ giải (cross ở D, OLL + PLL) và liên kết `/learn/review?lane=cfop&case=OLL-xx`.
- **Giải từ smart cube**: ở chế độ Trạng thái của trang Giải, nút "Đọc từ smart cube" (`SmartCubeStateButton`) kết nối, đọc `getPattern()`, điền 54 sticker rồi ngắt (không giữ kết nối với Timer).
- `moveTimes` dài tối đa 400 phần tử, không giảm dần, và phải cùng số nước với `solution` (sửa lời giải thì bị bỏ). Khi đồng bộ cloud chỉ **200 solve mới nhất** giữ `moveTimes` (`MAX_CLOUD_MOVE_TRACES`, ~0,5 KB mỗi solve, để payload không vượt 1,5 MB).

### Phiên, chế độ luyện và nhập solution theo event

- **Phiên** (`lib/solveSessions.ts`): key `cfop-solve-sessions-v1`, mỗi phiên `{id, name, eventId, kind: "normal" | "practice", createdAt, deletedAt?}`. Lượt giải có `sessionId` tùy chọn; thiếu hoặc trỏ tới phiên đã xoá nghĩa là phiên **Mặc định** (id `default`, không lưu). Xoá phiên là tombstone và **không xoá lượt giải**: gộp phiên chuyển lượt sang phiên đích (`reassignSolveSession`). Danh sách phiên đi cùng payload cloud (`sessions?` tùy chọn, `mergeSessions` theo id, tombstone thắng); payload cũ không có `sessions` vẫn hợp lệ.
- **Phiên luyện** (`kind: "practice"`) bị loại khỏi Hồ sơ và Kỷ lục bằng `competitiveEntries`; Timer chỉ tính thống kê cho phiên đang chọn, Lịch sử lọc theo phiên.
- **Trang "Giải Rubik" (`/learn`)**: một trang hai việc, ba tab trong `pages/Learn.tsx`: **Lộ trình** (`/learn`, `features/learn/`), **Giải khối** (`/learn/solve`, `pages/Home.tsx`, trước đây là `/`) và **Ôn tập** (`/learn/review`, trước đây là `/study`). `/` và `/study` chuyển hướng và giữ nguyên query (link chia sẻ, `?lane=`); `/` có query vào thẳng `/learn/solve`. Lộ trình là dữ liệu tĩnh trong `features/learn/lib/curriculum.ts` (bốn chặng: Làm quen, Cơ bản, Chuyển tiếp, CFOP đầy đủ; mỗi bài có chữ `learn.<id>.title|summary|step<N>` trong `lib/i18n/learn.ts`). Tiến độ lưu ở khoá `cfop-learn-progress-v1` (bài đã đánh dấu và điểm kiểm tra ký hiệu); mốc qua chặng đọc từ lịch sử bấm giờ (`readSolveHistory`) trong `lib/progress.ts`. Công thức trong bài được `curriculum.test.ts` kiểm bằng `fastCube` (tầng dưới còn nguyên, mô tả nhận dạng đúng với tình huống thật). Thêm bài hoặc chặng: thêm vào `LESSONS`/`STAGES` và chuỗi i18n tương ứng. Lộ trình có ba loại khối (`TrackId`: 3×3, 2×2, 4×4, bộ chọn nhớ ở khoá `cfop-learn-track-v1`): bài 2×2/4×4 nằm ở `TWO_LESSONS`/`FOUR_LESSONS` (chữ trong `lib/i18n/learnTracks.ts`, id `p2-*`/`p4-*`, chặng `learn.stage.<loại>.<n>`), mọi id bài không trùng nhau nên dùng chung một khoá tiến độ; mốc của 2×2/4×4 đọc từ lịch sử bấm giờ theo `eventId` (`milestoneFor`).
- **Phương pháp cơ bản (layer-by-layer)** (`features/beginner/lib/lblSolver.ts`): bộ giải thuần TypeScript trên 54 sticker của `fastCube`, đăng ký như phương pháp `lbl` (`solveMethods.ts`, engine `puzzle` `333lbl`). Lời giải = `x2` (úp mặt U xuống, màu tầng 1 ở dưới), hoa cúc, cross, bốn góc (sexy move), tầng giữa (chèn phải/trái), cross vàng, xoay góc (Sune), hoán vị góc (A-perm), hoán vị cạnh (U-perm), rồi `x2` trả khối về hướng ban đầu. Khoảng 140 nước; `lblSolver.test.ts` giải 150 scramble ngẫu nhiên. Tên giai đoạn dịch bằng `phase.lbl*`.
- **2×2 cơ bản** (`features/beginner/lib/twoByTwoBeginner.ts`, puzzle `222lbl`): dùng lại hạ tầng `lblSolver` trên 54 sticker (cạnh và tâm để như khối đã giải, chỉ góc có ý nghĩa). Xoay cả khối cho góc DLB về chỗ cũ (giai đoạn `twoRotate`, chỉ có khi trạng thái nhập bị xoay), layer 1 bằng sexy move, orient bằng Sune/Anti-Sune, permute bằng T-perm/Y-perm/A-perm. Từ kpuzzle 2×2 sang sticker: `cornersToFacelets`. Hiện trong "Khối khác" ở màn Chọn phương pháp.
- **4×4 Reduction** (`features/beginner/lib/fourByFourReduction.ts`, puzzle `444red`, chỉ nhập bằng scramble): tự viết trên mô hình 96 nhãn dán của `lib/nxnCube.ts`. Chỉ dùng R, U, F và các lớp 2X, 3X, Xw nên góc DLB đứng yên; khối được xoay cả khối cho góc DLB về chỗ cũ và tâm ghép theo màu mặt. Tâm và cạnh ghép bằng 3-cycle: macro gốc (`fourByFourCenterMacros.ts` cho tâm, `fourByFourEdgeMacros.ts` cho wing) bọc bởi chuỗi chuẩn bị T tìm bằng BFS trên vị trí ba mảnh, nên mọi bộ ba đều đạt được; mỗi bước chọn tham lam macro tăng nhiều nhất số mảnh đúng. Parity (OLL, PLL) phát hiện bằng `threeByThreeParity` rồi sửa bằng alg trong `PARITY_ALGS`; phần 3×3 giao cho `solveBeginner`. Khoảng 330 đến 410 nước, giải trong dưới nửa giây. Hai file macro sinh bằng cách duyệt hai nửa (meet-in-the-middle) trên mô hình `nxnCube`, `fourByFourReduction.test.ts` kiểm lại, và `fourByFourKpuzzle.test.ts` đối chiếu kết quả với kpuzzle 4×4 của cubing (bộ đọc ký hiệu của khối 3D).
- **4×4 Yau và Hoya** (`features/beginner/lib/fourByFourYauHoya.ts`, puzzle `444yau` và `444hoya`; cả scramble và tô màu trạng thái): dùng lại macro 3-cycle, `CycleBase` và macro parity của Reduction (các hàm được export từ `fourByFourReduction.ts`) nhưng ghép theo thứ tự khác và bảo vệ phần đã xong. Yau: hai tâm D và U, ba cạnh Cross (F, R, L), bốn tâm còn lại, cạnh Cross cuối, rồi ghép tám cạnh. Hoya: bốn tâm R, L, D, B, bốn cạnh Cross, hai tâm U và F, rồi ghép tám cạnh. Mỗi bước chỉ nhận macro không chạm vào nhãn dán đã khoá (`solveCenters` có `solved`/`cycles`, `pairEdges` có `preserved`), parity ưu tiên macro giữ Cross. Phần 3×3 cuối chạy CFOP Rust/WASM qua `solveInBrowser` (Cross đã có nên engine không dựng lại); nước 3×3 đổi sang 4×4 bằng `threeByThreeToFourMoves` (M → `2R' 3R'`, r, l tương tự) và lỗi engine thì rơi về `solveBeginner`. Phase hiển thị: `yau*`/`hoya*` rồi `cfopCross|cfopF2l|cfopOll|cfopPll`. Khoảng 320 nước, trung vị dưới 0,4 giây (trừ vài đề CFOP chậm). `fourByFourYauHoya.test.ts` kiểm bất biến sau từng giai đoạn; bài học Yau/Hoya nằm ở `curriculum.ts` (`p4-yau`, `p4-hoya`).
- **4×4 BLD** (`features/beginner/lib/fourByFourBld.ts`, puzzle `444bld`, event `444bf`; cả scramble và tô màu trạng thái): lời giải là dãy 3-cycle kiểu 3-style, mỗi cặp đích là một bước buffer → đích 1 → đích 2 (`planCycles` lần theo chu trình và ngắt chu trình khi buffer đã đúng chỗ). Macro thuần (chỉ đổi đúng ba mảnh cùng loại: commutator góc, `EDGE_MACRO_SOURCE` cho wing, `CENTER_MACRO_SOURCE` cho tâm) bọc bởi chuỗi chuẩn bị T tìm bằng BFS trên bộ ba nhãn dán gốc, nên mọi 3-cycle có hướng đều đạt được (`fourByFourBld.test.ts` kiểm phủ). Wing là 24 mảnh phân biệt nhờ thứ tự nhãn dán cố định theo vật cứng; tâm cùng màu nên gán đích chẵn; góc hoán vị trước rồi sửa xoắn bằng cặp 3-cycle cùng ba góc nhưng khác xoắn (cộng xoắn tính bằng `SUCC` và `twistAt`). Parity: góc lẻ dùng alg đổi hai góc và hai wing (`BLD_PARITY_ALG`), wing lẻ dùng `2R`; thử bốn tổ hợp cho tới khi cả hai chẵn. Thứ tự: xoay khối về góc DLB, parity, wing, góc, xoắn, tâm. Mỗi phase kèm `note` là dòng ghi nhớ (`buffer: cặp, cặp…`) hiện dưới tiêu đề giai đoạn. Khoảng 330 đến 400 nước, giải trong dưới một giây.
- **5×5, 6×6 và 7×7 (Reduction, Yau, Hoya, BLD)** (`features/beginner/lib/bigCube/`, puzzle `555red|555yau|555hoya|555bld`, `666red|666yau|666hoya|666bld` và `777red|777yau|777hoya|777bld`, event `555`/`555bf`, `666` và `777` (không có `666bf`/`777bf` trong `TimerEventId`, nên `666bld`/`777bld` dùng event thường); cả scramble và tô màu 150/216/294 nhãn dán qua `solveBigCubeState(n, …)` trong `puzzle-solver/lib/fourByFourState.ts`, `FourByFourStatePainter` nhận `size` 4 đến 7; `isBigCubePuzzle`/`bigCubeSize` ở `puzzleSolve.ts`): engine tổng quát cho khối N×N trên mô hình nxnCube. `bigCubeModel.ts` tự dò các orbit (góc, wing, cạnh giữa, tâm X, tâm T, tâm cố định) cùng hướng và chirality; `bigCubeMacros.ts` là macro thuần sinh offline (commutator `[A,B]` và `[A B A', C]` chỉ đổi ba mảnh cùng orbit); `bigCubeOps.ts` bọc macro bằng chuỗi chuẩn bị T (BFS trên bộ ba nhãn dán gốc, lớp trong `dX`), lập kế hoạch 3-cycle với buffer (`planCycles`) và sửa xoắn/lật bằng cặp op cùng lớp 3-cycle (`fixOrientation`). `bigCubeSolver.ts`: Reduction (tâm rồi ghép wing quanh cạnh giữa), Yau (tâm D/U, ba cạnh Cross, bốn tâm, cạnh Cross cuối, ghép tám cạnh) và Hoya (bốn tâm, bốn cạnh Cross, hai tâm, ghép cạnh); parity thử các tiền tố `2R`/`3R` đến khi hoán vị góc và cạnh giữa cùng chẵn lẻ; phần 3×3 chạy CFOP Rust/WASM (M, r, l đổi sang lớp trong bằng `threeByThreeToBigMoves`), Yau và Hoya giữ Cross nên không dựng lại. `bigCubeBld.ts`: ghi nhớ và thực thi 3-cycle cho wing, góc, cạnh giữa, tâm X và tâm T, kèm dòng ghi nhớ; parity bằng tập con của `R`, `3R`, `2R`. `kitFor(n)` hỗ trợ N=5, 6 và 7. 7×7 đi đường khối lẻ như 5×5 (tâm cố định, cạnh giữa làm mốc, `pairingHome` ghép từng orbit wing quanh cạnh giữa) với hai orbit wing (`wing4` ngoài, `wing2` trong, chiral) và sáu orbit tâm (`center:4,4`, `2,2`, `0,4`, `0,2`, `2,4`, `2,4#2`); macro `[R X R', Y]` cho cả mười orbit nằm trong `BIG_CUBE_MACROS[7]` và phủ đủ mọi 3-cycle có hướng. Parity: `2R` đổi tính chẵn lẻ của `wing4`, `3R` của `wing2`; BLD 7×7 gom sáu orbit tâm thành `bldCenters`. Khối chẵn (6×6): không có tâm cố định nên `rotationToCornerHome` xoay khối cho góc DLB về nhà (màu mặt do góc này định); hai orbit wing (`wing1`, `wing3`, chiral) và bốn orbit tâm (`center:1,1`, `3,3`, `1,3`, `1,3#2`) nhưng không có cạnh giữa; `evenPairingHomes` chọn cách ghép cặp màu cho mỗi cạnh sao cho cả hai orbit wing chẵn và 3×3 thu được hợp lệ (`threeByThreeParity`), nếu không có cách nào thì ném `BigCubeParityError` và thử tiền tố parity kế tiếp (`2R`, `3R`, `2R 3R`). BLD 6×6 gom hai orbit wing thành một giai đoạn và bốn orbit tâm thành một giai đoạn (`bldCenters`). Lộ trình bài học: `FIVE_LESSONS`/`SIX_LESSONS` trong `features/learn/lib/curriculum.ts` (track `555`: mốc `fiveBasic` 3 lần dưới 15 phút, `fiveSpeed` Ao5 dưới 4 phút, chữ ở `lib/i18n/learn5x5.ts`; track `666`: `sixBasic` 3 lần dưới 25 phút, `sixSpeed` Ao5 dưới 7 phút, chữ ở `lib/i18n/learn6x6.ts`; bài parity 6×6 chỉ dạy parity OLL đã kiểm chứng, bộ giải tự tránh parity PLL khi ghép cạnh). Track `777`: `SEVEN_LESSONS`, mốc `sevenBasic` 3 lần dưới 35 phút và `sevenSpeed` Ao5 dưới 10 phút, chữ ở `lib/i18n/learn7x7.ts`; alg bài học (3-cycle từng loại tâm, wing, cạnh giữa, parity cạnh `2R2 B2 U2 2L …` và bản `3R`) được `curriculumTracks.test.ts` kiểm là thuần. Test 6×6/7×7: `bigCubeOps.test.ts`, `bigCubeSolver.test.ts`, `e2e/learn-six-track.spec.ts`, `e2e/learn-seven-track.spec.ts`. Test: `bigCube/*.test.ts`, `puzzleSolve.test.ts`, `fourByFourState.test.ts`, `curriculumTracks.test.ts`, `e2e/two-four-methods.spec.ts`, `e2e/learn-five-track.spec.ts`, `e2e/learn-six-track.spec.ts`, `e2e/other-puzzles-solver.spec.ts`.
- **Trang Học thêm (nay là tab Ôn tập): Luyện và Thư viện** (`features/last-layer/components/StudyHome.tsx`, `StudyPracticeCard.tsx`, `lib/studyPath.ts`): vào `/learn/review` (trước đây `/study`, vẫn chuyển hướng) là tab **Luyện**: một thẻ "Tiếp theo cho bạn" với một nút, kèm lộ trình PLL → OLL → F2L → Nâng cao (thứ tự gợi ý cho người mới; muốn đổi thì sửa `STUDY_PATH`). Bấm "Bắt đầu học" vào thẻ luyện (hình case, công thức ẩn/hiện, scramble, timer, chấm "Chưa nhớ"/"Nhớ rồi" kèm Khó/Dễ). Dùng chung dữ liệu SRS của lane CFOP (`cfopLaneStore`, khoá `cfop-cfop-study-v1`) nên tiến độ khớp với Thư viện; hook `useCaseStudyLane({ reviewFirst: true })` ôn case đến hạn trước rồi mới tới case mới. Bước mở đầu là bước đầu tiên có case đến hạn, không có thì bước đầu tiên chưa xong. Tab **Thư viện** là giao diện chọn loại cũ: nhóm event rồi loại/phương pháp. Link có `?lane=`, `?case=` hoặc `?tab=library` mở thẳng Thư viện.
- **Nhóm loại luyện tập trong Thư viện** (`features/last-layer/lib/studyLaneGroups.ts`): chọn event trước (3×3×3, 2×2, Pyraminx, Skewb, Square-1, 4×4, 5×5, FTO), rồi chọn loại/phương pháp ở hàng bên dưới (luôn hiện, kể cả nhóm chỉ có một loại, để có chỗ thêm phương pháp mới). 3×3×3: Last Layer, 3-Style BLD, CFOP, Roux; FTO: L3T, 2-Look; 4×4: Parity; 5×5: L2E. Muốn thêm phương pháp mới thì thêm vào `lanes` của nhóm và `STUDY_LANE_LABEL_KEYS`. Tham số URL `?lane=` giữ nguyên.
- **Bộ OH (3×3 một tay)** (`features/cfop/lib/cfopOHData.ts`): 57 OLL + 21 PLL thuộc lane CFOP của trang Học thêm, family `oh-oll` / `oh-pll`, id `OH-OLL-xx` / `OH-PLL-x`. Nguồn: bộ One-Handed OLL/PLL của Feliks Zemdegs và Andy Klise (CubeSkills), lấy công thức đề xuất đầu tiên của mỗi case. `cfopOH.audit.test.ts` kiểm từng alg ra đúng case cùng số với bộ chuẩn, giữ nguyên cross + F2L và cân bằng khung khối. Sơ đồ sinh bằng `scripts/generate-case-diagrams.mts`.
- **Chế độ luyện** (`features/timer/lib/practiceScrambles.ts`): F2L, OLL, PLL, COLL, OLLCP, ZBLL, 1LLL. Scramble = nghịch đảo công thức của case rồi thêm AUF ngẫu nhiên; không lặp case liền nhau; ZBLL/1LLL nạp lười từ `directCaseCatalogData`. Mỗi lượt gắn tag là id case (ví dụ `OLL-21`).
- **Nhập solution theo event** (`lib/solutionNotation.ts` + `solutionValidation.ts` + `entrySolution.ts`): bảng ký hiệu theo event; 3×3 dùng bộ kiểm nhanh `fastCube`, event khác kiểm bằng cubing.js (`validateSolutionForEvent`, Square-1 bằng mô hình riêng). 333mbf không nhập solution.
- **Link xem lại** (`lib/replayLink.ts`, trang `/replay`): toàn bộ dữ liệu nằm trong URL (event, scramble, solution, `ms`, `pen`), được kiểm ký tự, độ dài và kiểm lại solution có giải xong scramble.

### Hoa văn, bảng công thức, luyện memo BLD và khu FMC

- **Thư viện hoa văn** (`features/play/lib/patterns.ts`, tab thứ ba của `/play`, link `/play?pattern=<id>`): 23 hoa văn 3×3 do repo tự viết công thức, không chép từ trang nào; `patterns.test.ts` kiểm từng công thức ra đúng hoa văn (kể cả khi xoay cả khối) và mốc độ khó (≤10 dễ, 11–20 vừa, >20 khó, đếm theo `fastCube`). "Làm trên Rubik ảo" đặt hoa văn làm đích trong `Play.tsx`.
- **Công thức riêng cho từng case** (`features/cfop/lib/cfopAlgorithmCheck.ts`, `cfopCustomAlgorithms.ts`): kiểm bằng cách áp nghịch đảo công thức lên trạng thái đã giải rồi so với trạng thái của case; cho phép AUF U/U'/U2 ở hai đầu. Lưu ở khoá `cfop-custom-algorithms-v1` (mỗi case `{algorithm, updatedAt}`, algorithm rỗng là tombstone "về mặc định") và đi cùng payload cloud (`customAlgorithms?`, tùy chọn, gộp theo `updatedAt`).
- **Công thức cộng đồng** (`server/routers/algorithms.ts`, `server/services/algorithmSubmissions.ts`, bảng `cfop_algorithm_submissions` và `cfop_algorithm_adoptions`, migration `0025`): máy tự kiểm lại bằng chính `cfopAlgorithmCheck` (client và server dùng chung); đúng thì hiện ngay, không cần duyệt. Tối đa 10 đề xuất trong 24 giờ mỗi tài khoản, trùng công thức không tạo dòng mới, xếp hạng theo số người chọn làm công thức riêng.
- **Bảng công thức in được** (`cfopSheet.ts`, `cfopSheetRender.ts`, `cfopSheetExport.ts`, `lib/pdfWriter.ts`): A4, 4 cột × 6 hàng (OLL 57 case = 3 trang), đọc được khi in đen trắng. Mỗi trang vẽ ra canvas rồi dùng chung cho `window.print()` (class `.cfop-print-sheet` trong `index.css`) và PDF (`pdfWriter` tự ghép PDF từ ảnh JPEG, không thêm thư viện). Trên app điện thoại (Capacitor, không có `window.print()`) nút In bị ẩn và PDF đi qua Web Share API kèm file.
- **Luyện ghi nhớ BLD** (`features/bld/lib/bldMemoCheck.ts`, `components/BldMemoPractice.tsx`, nằm trong làn BLD của trang Luyện): chấm bằng mô phỏng hoán vị sticker (mỗi chữ = đổi buffer với ô đích, căn theo sticker), nên chấp nhận mọi cách phá chu trình hợp lệ, parity và mảnh lật/xoay; mảnh buffer được bỏ ra khỏi so sánh hướng vì hướng cuối của nó do tổng hướng quyết định. `bldMemoCheck.test.ts` kiểm bảng facelet bằng cách chạy từng nước xoay cơ bản. Bảng chữ tuỳ chỉnh (`LetterScheme`: 24 ô cạnh, 24 ô góc, buffer) nằm trong `BldProfile` (version 4, thêm `letterScheme`, `letterSchemeUpdatedAt`, `practiceAttempts`; hồ sơ cũ đọc ra Speffz mặc định), gộp cloud theo `letterSchemeUpdatedAt`. Cặp chữ sai được ghi vào `memoRecords` (khoá `memo:<loại>:<cặp>`) để ôn lại.
- **Khu FMC** (`features/timer/lib/fmc.ts`, `components/FmcPanel.tsx`, hiện khi chọn event 3×3 FM ở `/timer`): đồng hồ 60 phút (cảnh báo còn 5 phút, hoặc không giới hạn), ghi chú nhiều dòng có nhãn (`EO: …`), ngoặc là nước trên scramble nghịch đảo (NISS), lời giải cuối = nước thường + nghịch đảo của nước trong ngoặc. Đếm OBTM (nước mặt và lớp ngoài = 1, M/E/S = 2, xoay cả khối = 0), tối đa 80 nước, kiểm bằng `fastCube`. Bài đang làm lưu ở khoá `cfop-fmc-attempt-v1` (giờ bắt đầu theo đồng hồ thật nên đóng tab không dừng giờ) và tiến độ Mo3 ở `cfop-fmc-mo3-v1`; cả hai chỉ ở máy. Kết quả vào **cùng lịch sử** với Timer: `eventId: "333fm"`, `moves` = số nước, `elapsedMs` = số nước × 1000 (như csTimer, để thống kê và kỷ lục dùng chung), thêm trường tùy chọn `fmc: {timeUsedMs, notes}`; `formatSolveResult` hiện "N bước". Sau khi nộp có nút xem lời giải máy (`solveOtherPuzzle("333fm")`, nạp lười). Insertion Finder chưa có.

### Thử thách hằng ngày

- Ngày đổi lúc 0 giờ **giờ Việt Nam** (`shared/dailyChallenge.ts`, `DAILY_UTC_OFFSET_HOURS = 7`); tuần tính từ thứ Hai.
- Bảng `cfop_daily_scrambles` lưu scramble chuẩn WCA tạo bởi cubing.js một lần cho mỗi (ngày, event); ràng buộc duy nhất giải quyết hai máy chủ tạo cùng lúc (bản lưu trước thắng). Không tạo được thì dùng scramble dự phòng có hạt giống (`seededDailyScramble`). Bảng `cfop_daily_results` có ràng buộc một lượt cho mỗi (tài khoản, ngày, event); chặn thời gian dưới ngưỡng cứng `HARD_MIN_MS`.
- Nhắc bằng Web Push là **tùy chọn từng thiết bị** (cột `dailyReminder`): `runDailyReminderSweep` chỉ nhắc trong khung 19:00–22:00 giờ địa phương của thiết bị, nếu hôm nay chưa nộp kết quả, mỗi ngày một lần (`lastDailyKey`). Migration `0017` đến `0019` chỉ **thêm** bảng/cột nên áp an toàn trước khi deploy code.

### Roux (lane Học thêm và bộ giải)

- **Lane Roux** (`features/roux`, `/study?lane=roux`): 42 case CMLL (O, H, Pi, U, T, Sune, Antisune, L) và 16 công thức LSE (EO, UL/UR, L4E). Dữ liệu ở `lib/rouxData.ts`, nguồn ghi trong đầu file; `rouxData.test.ts` chạy cubing.js thật kiểm từng công thức (chỉ đổi 4 góc U, giữ hai khối và tâm; 42 case phân biệt nhau). Chưa có EOLR/EOLRb vì nguồn không liệt kê công thức.
- **Bộ giải Roux** (mục "3×3 Roux" trong dropdown trang Giải): `lib/rouxSolver.ts` giải từng giai đoạn — First Block (bảng khoảng cách đầy đủ, tối ưu), Second Block (⟨U,R,r,M⟩, tối ưu), CMLL (tra danh mục + AUF), LSE (BFS đầy đủ trên ⟨M,U⟩). Chạy trong Web Worker (`rouxWorker.ts`, dựng bảng vài giây lần đầu); lời giải trung bình ~40 nước. Test `rouxSolver.test.ts` giải 25 scramble ngẫu nhiên và kiểm khối về đúng trạng thái đã giải.

### Giải khối khác trong trang Giải

**Trạng thái tô màu (mọi khối, kể cả 3×3 CFOP/BLD).** Chế độ "Trạng thái cube" dùng một bộ tô màu chung: lưới sticker lấy từ SVG của cubing.js (2×2×2, 3×3×3: SVG vẽ tay vì `KPuzzle` viết tay, đánh thứ tự sticker ngược `pg` nên `orientSign = -1`; Pyraminx, Skewb, Megaminx: hình học `pg`, `orientSign = 1`). `lib/puzzleState.ts` đổi màu ↔ `KPattern`; `lib/faceletMap.ts` nối 3×3 với chuỗi 54 ký tự của bộ giải CFOP/BLD (`FaceletStatePainter`). Test `faceletMap.test.ts` đối chiếu với `kpatternToFacelets` thật. Megaminx dùng ký hiệu `R++`/`D--` nên `invertAlgorithm` có tuỳ chọn `fifthTurns`.

Bộ chọn khối ở đầu trang Giải cho phép giải 2×2×2, Pyraminx và Skewb (chọn 3×3 thì giữ nguyên bộ giải CFOP): nhập hoặc tạo scramble ngẫu nhiên, bấm **Giải** để nhận lời giải ngắn của `cubing/search` (không theo phương pháp học) và xem lại trên mô hình 3D. `cubing/*` chỉ nạp khi bấm Giải. Namespace i18n `otherPuzzles.*` trong `client/src/lib/i18n/solver.ts`.

**Clock.** `lib/clockSolver.ts` giải bằng đại số: mỗi lượt (UR, DR, DL, UL, U, R, D, L, ALL) là một véc-tơ cộng giờ lên 18 mặt số nên hệ phương trình tuyến tính modulo 12, giải bằng dạng Smith trên Z/3 và Z/4 rồi ghép CRT; cần mặt sau thì thêm `y2`. `lib/clockEngine.ts` đọc véc-tơ lượt và hoán vị `y2` từ KPuzzle của cubing.js và luôn áp lại lời giải để kiểm. Chế độ Trạng thái dùng `ClockDialEditor` (18 mặt số; thứ tự ô theo KPuzzle: 0–8 mặt trước, 9–17 mặt sau). Nhập tay thường ra trạng thái không có thật nên báo "trạng thái không hợp lệ". Khung phát dùng bản 2D của cubing.js. Megaminx dùng `solveMegaminx` (~150–165 lượt); gộp lượt/đổi hướng chỉ giảm ~0,5% nên không thêm tối ưu hậu kỳ.

### Trang học thêm

Trang `/study` là **một màn hình làm việc**, không phải một bảng tra cứu dài:

- **Thanh gọn** ở trên gộp hết phần số liệu: đổi làn (Last Layer · 3-Style BLD), mục tiêu ôn hôm nay kèm thanh tiến độ, và hai con số (hàng đợi · đã thuộc). Trước đây nằm cạnh nhau năm thẻ số liệu.
- **Cột trái — case đang học**: khối 2D/3D, nút xem/ẩn công thức, timer luyện nhớ và bốn nút tự chấm (Quên · Khó · Nhớ · Dễ) để SRS lên lịch lần gặp lại.
- **Cột phải — lịch ôn**: bảy ngày tới, hôm nay được tô đậm; nút “Ôn case yếu nhất” đưa thẳng tới case yếu nhất.
- **Catalog** gập trong `<details>` và **đóng mặc định**; mở ra là **lưới bốn cột các nhóm case**, bấm vào một nhóm mới xem các case trong nhóm đó.
- Toàn bộ copy của trang nằm trong namespace i18n `study.*` (`client/src/lib/i18n/study.ts`).

## 3. Yêu cầu môi trường

| Công cụ | Phiên bản khuyến nghị | Ghi chú |
|---|---:|---|
| Node.js | 22 LTS trở lên | Dùng cho Vite, server và build. |
| pnpm | 10.34.5 | Phiên bản được khai báo trong `packageManager`; phải dùng lockfile hiện tại, không trộn npm/yarn trong project. |
| Git | Phiên bản mới | Dùng để clone và quản lý thay đổi. |
| MySQL/TiDB | MySQL 8 hoặc tương thích | Cần khi bật tài khoản, cloud sync, WCA account và Rooms. |
| Rust | stable (CI dùng 1.97) + target `wasm32-unknown-unknown` + `wasm-pack` | Bắt buộc: bộ giải là Rust biên dịch ra WebAssembly (`pnpm build:solver`). `wasm-opt` (Binaryen) là tùy chọn, giúp file `.wasm` nhỏ hơn. |
| Chromium | Chromium của Playwright hoặc bản cài hệ thống | `pnpm test:e2e` ép dùng `/usr/bin/chromium`; nếu máy không có Chromium ở đường dẫn đó thì chạy `npx playwright test` để dùng browser do Playwright quản lý. |

Kiểm tra nhanh:

```bash
node --version
pnpm --version
git --version
mysql --version
rustc --version
wasm-pack --version
```

Cài Rust qua [rustup](https://rustup.rs), rồi thêm target và `wasm-pack`:

```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-pack --locked
```

## 4. Clone và cài dependency

```bash
git clone <URL_REPOSITORY> cfop_solver_web
cd cfop_solver_web
corepack enable
pnpm install --frozen-lockfile
pnpm build:solver
```

`pnpm build:solver` biên dịch bộ giải ra `packages/solver/solver-wasm/pkg`. `pnpm dev` và `pnpm build` tự chạy bước này khi thư mục đó còn thiếu và máy có `wasm-pack` (`scripts/ensure-solver.mjs`).

Không commit các file sau:

```text
.env
.env.local
.env.*.local
node_modules/
dist/
test-results/
packages/solver/target/
packages/solver/solver-wasm/pkg/
```

Các file media lớn không nên đặt trong `client/public` hoặc `client/src/assets`. Dùng object storage/CDN phù hợp và chỉ lưu URL/metadata trong ứng dụng.

## 5. Cấu hình biến môi trường

Tạo `.env.local` cho local development. Không commit file này vào Git.

### 5.1. Tối thiểu cho server full-stack

```dotenv
NODE_ENV=development
PORT=3000
DATABASE_URL=mysql://cfop:cfop_local@127.0.0.1:3307/cfop_solver
```

`DATABASE_URL` cần thiết cho account CFOP, cloud sync, profile và Rooms. Luồng solver, Timer và History local có thể chạy mà không cần database, nhưng các route server vẫn nên được kiểm tra với cấu hình đầy đủ. Account CFOP dùng `scrypt` để băm mật khẩu và SHA-256 cho session token nên **không cần secret nào** — không có `JWT_SECRET` trong cấu hình.

### 5.2. WCA OAuth tùy chọn

```dotenv
WCA_CLIENT_ID=
WCA_CLIENT_SECRET=
WCA_OAUTH_REDIRECT_URI=https://your-domain.example/api/wca/oauth/callback
```

Chỉ điền các giá trị này sau khi đã đăng ký OAuth application tương ứng. Redirect URI phải trùng với domain đang chạy; local và production thường cần hai cấu hình riêng.

Cặp này là của **ứng dụng** (một cặp cho cả website), không phải của từng người dùng. Cùng một Redirect URI phục vụ hai luồng: *liên kết WCA ID* (đã đăng nhập, scope `public`) và *đăng nhập bằng WCA* (scope `public email`, nonce nằm trong cookie `cfop_wca_login_state`). Đăng nhập chỉ khớp tài khoản theo WCA ID đã xác minh; nếu email WCA trùng một tài khoản CFOP có sẵn thì từ chối (không gộp theo email), tài khoản WCA chưa có WCA ID cũng bị từ chối. Ứng dụng OAuth trên WCA cần cho phép scope `email`.

**Đăng ký ứng dụng trên WCA (làm một lần):**

1. Đăng nhập worldcubeassociation.org → menu tài khoản → **OAuth applications** (`/oauth/applications`) → **New Application**.
2. Name: `CFOP Solver Studio`. **Redirect URI**: `https://<domain-production>/api/wca/oauth/callback` (đúng từng ký tự, https). **Scopes**: `public email`. Bỏ chọn *Confidential* nếu có hỏi ngược lại — giữ **Confidential = có** vì server đổi code lấy token bằng secret.
3. Lưu, copy **Application ID** và **Secret**.
4. Railway → service web → **Variables**: `WCA_CLIENT_ID` = Application ID, `WCA_CLIENT_SECRET` = Secret, `WCA_OAUTH_REDIRECT_URI` = đúng URI ở bước 2. Redeploy.
5. Kiểm tra: Cài đặt → Tài khoản → nút **Liên kết WCA** hết mờ.

### 5.3. Quên mật khẩu tùy chọn

```dotenv
RESEND_API_KEY=
RESEND_FROM_EMAIL=
CFOP_APP_URL=http://localhost:3000
```

Nếu thiếu một trong ba biến này, tài khoản vẫn có thể đăng ký/đăng nhập nhưng email đặt lại mật khẩu sẽ không được bật.

### 5.4b. Nhắc ôn tập bằng Web Push (tùy chọn)

```dotenv
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:you@example.com
```

Tạo cặp khoá một lần bằng `pnpm exec web-push generate-vapid-keys`, rồi đặt vào biến môi trường của host. Thiếu một trong ba biến thì server tự tắt tính năng (`push.config` trả `enabled: false` và công tắc trong Cài đặt bị khoá). `VAPID_PRIVATE_KEY` là secret: không commit, không đưa vào `.env.example`. Đổi khoá VAPID làm mọi đăng ký cũ mất hiệu lực; người dùng bật lại công tắc để đăng ký lại.

### 5.4c. Thông báo WCA: kỷ lục bị phá và giải đấu sắp diễn ra

Chuông trên thanh điều hướng (`client/src/features/alerts/`), không cần đăng nhập; cài đặt (quốc gia, môn, loại kỷ lục, giờ yên tĩnh) lưu ở `localStorage` và gửi kèm khi đăng ký push.

- **Quét nền** (`server/services/wcaAlerts.ts`, mỗi 30 phút, chạy cả khi chưa cấu hình VAPID): lấy kỷ lục gần đây từ WCA Live và danh sách giải 120 ngày tới từ WCA API, ghi vào `cfop_alert_events` với `dedupeKey` duy nhất nên không bao giờ báo trùng. Lần chạy đầu (bảng trống) chỉ ghi nhận thầm.
- **Loại sự kiện:** `record` (WR/CR/NR, single/average), `comp-new` (chỉ khi `announced_at` trong 3 ngày), `comp-reg` (hạn đăng ký còn 7 ngày / 1 ngày), `comp-start` (còn 7 ngày / 1 ngày), `comp-mine` (đếm ngược 30/14/7/3/1 ngày cho giải người dùng đã đăng ký).
- **Đếm ngược giải đã đăng ký:** `prefs.wcaId` tự điền từ WCA ID của tài khoản đã liên kết; quét nền lấy `upcoming_competitions` của từng WCA ID có trong đăng ký push (tối đa 200) và ghi `comp-mine`, chỉ khớp đúng `wcaId`. Chuông còn hiện khối "Giải đã đăng ký" đếm ngày ngay trong menu.
- **Lọc** (`shared/wcaAlerts.ts`, dùng chung server và client): WR luôn gửi; CR theo châu lục của các quốc gia đã chọn; NR và mọi sự kiện giải đấu theo quốc gia đã chọn.
- **Push:** bảng `cfop_alert_subscriptions` (ẩn danh, khoá theo `endpoint`, có con trỏ `lastEventId`). Dùng chung VAPID/FCM/APNs với nhắc ôn tập. Giờ yên tĩnh giữ con trỏ lại, bỏ tin quá 12 giờ; nhiều hơn 3 tin thì gộp một bản tóm tắt.
- Migration `0022` chỉ **thêm** hai bảng nên áp an toàn trước khi deploy code.
- `comp-open` (còn dưới 24 giờ là mở đăng ký) dùng chung công tắc "hạn đăng ký".
- Chưa làm: lọc giải theo bán kính vị trí, email.

### 5.4d. Dữ liệu từ bản export kết quả WCA (tab Xếp hạng)

`server/services/wcaExport/` đọc bản export TSV của WCA (`/api/v0/export/public` → `tsv_url`, ~390 MB) **theo luồng** bằng `fflate`, không giải nén ra đĩa, chỉ giữ số liệu gọn: top 100 thế giới và top 300 Việt Nam mỗi môn/loại, lịch sử kỷ lục thế giới, vài thống kê Việt Nam. Kết quả lưu JSON nén (`gz:` + base64, `server/db/packed.ts`) vào bảng `cfop_wca_export` (migration `0023`, chỉ thêm bảng); dòng meta ghi sau cùng, nên lần nhập lỗi giữa chừng sẽ được làm lại.

- Việc nhập **không chạy trong web** (cần khoảng 350 MB heap, quá sức máy gói Free). Workflow `.github/workflows/wca-export.yml` chạy `pnpm wca:import` hai lần mỗi ngày (và chạy tay được ở tab Actions), đọc bản export trên máy của GitHub rồi gửi từng lô đã nén gzip vào `/api/internal/wca-import`. Chỉ nhập khi `export_date` đổi và cách lần nhập trước ≥ 2 ngày, hoặc khi cách lưu/cách tính giải đổi.
- Web xác thực bằng token OIDC của GitHub (không có khóa bí mật): chỉ workflow trên nhánh `main` của repo được gửi (đổi repo bằng `WCA_IMPORT_REPOSITORY`).
- Tên cột đọc theo header (snake_case của định dạng v2); thiếu cột hoặc thiếu file thì job báo lỗi rõ ràng thay vì ghi dữ liệu rỗng.
- Xem kết quả mỗi lần nhập ở tab Actions của repo.
- Dữ liệu phải ghi nguồn "dựa trên kết quả do WCA sở hữu" (đã hiện ở chân tab).
- **Scramble chính thức theo vòng** (`wca.competitionScrambles`, `features/wca/components/ScramblesView.tsx`): lấy từ file `scrambles.tsv` của cùng bản export, lưu theo từng giải với khoá `scr:<competitionId>` (`exportKeys.scrambles`). Bảng này quá lớn để giữ cho mọi giải, nên chỉ giữ giải của các quốc gia trong `WCA_SCRAMBLES_COUNTRIES` (danh sách mã ISO2 cách nhau bằng dấu phẩy, mặc định `VN`). Đổi biến này rồi chờ lần nhập kế tiếp mới có dữ liệu cho nước mới. Mỗi scramble có nút mở thẳng trong Bấm giờ hoặc bộ giải (`features/wca/lib/scrambleLinks.ts`).
- **Dùng chung bản export:** tab Xếp hạng, lịch sử kỷ lục thế giới, thống kê Việt Nam và scramble đều đọc từ bảng `cfop_wca_export`; chưa nhập xong lần đầu thì các tab này báo chưa có dữ liệu.

### 5.4e. Chạy vừa gói Free của Railway

Gói Free cho 0,5 GB RAM mỗi dịch vụ, volume 0,5 GB và 5 USD dùng mỗi tháng (RAM khoảng 10 USD cho mỗi GB-tháng).

- MySQL chạy bằng start command đã hạ bộ nhớ (đặt trong Railway, không nằm trong repo): `docker-entrypoint.sh mysqld --innodb-use-native-aio=0 --disable-log-bin --performance_schema=0 --mysqlx=0 --innodb-buffer-pool-chunk-size=32M --innodb-buffer-pool-size=96M --innodb-redo-log-capacity=32M --innodb-log-buffer-size=8M --max-connections=40 --table-open-cache=200 --table-definition-cache=400 --thread-cache-size=4 --temptable-max-ram=32M --tmp-table-size=16M --max-heap-table-size=16M --key-buffer-size=1M --innodb-ft-cache-size=1600000 --innodb-ft-total-cache-size=32000000`, biến `MALLOC_ARENA_MAX=2`. Đổi lệnh này xong phải **deploy mới** (đổi biến hoặc Deploy); nút Redeploy dùng lại cấu hình cũ. Kiểm bằng `SELECT @@innodb_buffer_pool_size`.
- Web giới hạn heap bằng `NODE_OPTIONS` trong `Dockerfile`; kết nối MySQL rảnh đóng sau 1 phút.
- Lịch sử bấm giờ đồng bộ lên được lưu nén (`{"__gz": ...}`); dòng cũ dạng JSON thường vẫn đọc được. Đừng quay code về trước thay đổi này khi đã có dòng nén.

### 5.5. TRUST_PROXY

```dotenv
# Bật khi máy chủ đứng sau một reverse proxy (Railway, nginx, Cloudflare…)
TRUST_PROXY=1
```

`X-Forwarded-For` do chính client gửi lên nên **không đáng tin** nếu máy chủ
không đứng sau proxy đã cấu hình. Vì vậy:

- **Bật** (`TRUST_PROXY=1`): địa chỉ client lấy từ hop cuối cùng của
  `X-Forwarded-For` — đó là địa chỉ proxy vừa ghi, không thể giả.
- **Không bật**: địa chỉ client lấy từ địa chỉ socket, header bị bỏ qua.

Hệ quả trực tiếp lên hạn mức tần suất:

| Tình huống | Hậu quả |
|---|---|
| Có proxy nhưng quên bật `TRUST_PROXY` | Mọi người dùng dùng chung một địa chỉ ⇒ dùng chung hạn mức (đăng nhập, tra lịch sử, gọi WCA). |
| Bật `TRUST_PROXY=1` | Mỗi người dùng có hạn mức riêng. |

Vì vậy khi triển khai sau reverse proxy, **luôn đặt `TRUST_PROXY=1`**.

Nếu có **hai lớp** (CDN rồi tới bộ định tuyến, ví dụ Railway bật CDN) thì `X-Forwarded-For` là `khách, CDN`; đặt
`TRUST_PROXY=2` để lấy địa chỉ của khách. Giá trị này chỉ an toàn khi lớp ngoài cùng bỏ `X-Forwarded-For` do khách tự
gửi trên đường không qua CDN; hạn mức theo email (đăng nhập, đăng ký) không phụ thuộc địa chỉ.

### 5.6. Bảng biến môi trường

Danh sách đủ các biến mà mã nguồn đọc. Mẫu có sẵn ở `.env.example`.

| Biến | Bắt buộc | Dùng cho |
|---|---|---|
| `DATABASE_URL` | Cho tài khoản, sync, Rooms, WCA | Chuỗi kết nối MySQL/MariaDB/TiDB. |
| `NODE_ENV`, `PORT` | Có | Chế độ chạy và cổng (mặc định 3000). |
| `VITE_SITE_URL` | Khuyến nghị | Địa chỉ công khai cho canonical URL và dữ liệu có cấu trúc. |
| `VITE_GOOGLE_CLIENT_ID`, `VITE_FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | Tuỳ chọn | Đăng nhập Google và Facebook. |
| `WCA_CLIENT_ID`, `WCA_CLIENT_SECRET`, `WCA_OAUTH_REDIRECT_URI` | Tuỳ chọn | Liên kết tài khoản WCA (mục 5.2). |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CFOP_APP_URL` | Tuỳ chọn | Email đặt lại mật khẩu (mục 5.3). |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Tuỳ chọn | Web Push cho nhắc ôn tập, thử thách hằng ngày và thông báo WCA (mục 5.4b, 5.4c). |
| `WCA_IMPORT_REPOSITORY` | Tuỳ chọn | Repo GitHub được gửi bản export WCA vào web (mục 5.4d). |
| `WCA_SCRAMBLES_COUNTRIES` | Tuỳ chọn | Mã ISO2 các nước giữ scramble chính thức, mặc định `VN` (đặt trong workflow, mục 5.4d). |
| `TRUST_PROXY` | Khi chạy sau proxy | Số hop proxy tin cậy (mục 5.5). |
| `VITE_API_BASE_URL` | Chỉ app di động | URL tuyệt đối của backend khi build Capacitor (`docs/development/mobile-app.md`). |
| `VITE_ANALYTICS_ENDPOINT`, `VITE_ANALYTICS_WEBSITE_ID` | Tuỳ chọn | Script analytics, chỉ chèn vào build khi đặt cả hai. |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`, `SCREENSHOT_BASE_URL` | Chỉ dev/test | Chromium tuỳ chỉnh cho e2e; địa chỉ app cho `pnpm screenshots`. |

## 6. Database local nhanh bằng Docker

Để tránh phải cài MySQL/MariaDB riêng trên cả macOS và Windows, môi trường phát triển dùng **MySQL 8.4 trong Docker Compose**, cùng họ với production. MariaDB không dùng được: migration `0046` cần parser `ngram` của MySQL.

Yêu cầu duy nhất là [Docker Desktop](https://www.docker.com/products/docker-desktop/) đang chạy. Từ thư mục project, chạy:

```bash
pnpm install
pnpm db:setup
pnpm dev
```

`pnpm db:setup` sẽ tự động:

1. Khởi động container MySQL local trên `127.0.0.1:3307`.
2. Tạo `.env.local` nếu chưa có với `DATABASE_URL` trỏ vào container local.
3. Chờ database healthy.
4. Sinh và áp dụng Drizzle migration.

Dữ liệu được giữ trong Docker volume `cfop_solver_local_mysql`, nên có thể tắt/mở Docker Desktop mà không mất dữ liệu. Các lệnh hữu ích:

```bash
pnpm db:stop   # dừng container, giữ dữ liệu
pnpm db:logs   # xem log MySQL
pnpm db:reset  # xóa container và toàn bộ database local rồi tạo lại
```

### Chuyển dữ liệu từ volume MariaDB cũ

Volume MariaDB cũ (`…_cfop_solver_local_db`) không bị xóa và không bị `pnpm db:reset` đụng tới. Nếu cần dữ liệu trong đó, chạy `pnpm db:setup` trước, xem tên volume cũ bằng `docker volume ls`, rồi chạy (thay `<volume-cũ>`):

```bash
docker run -d --name cfop-mariadb-old -v <volume-cũ>:/var/lib/mysql mariadb:11.8
docker exec cfop-mariadb-old mariadb-dump -ucfop -pcfop_local --no-create-info --complete-insert --replace --hex-blob --skip-triggers --ignore-table=cfop_solver.__drizzle_migrations --result-file=/tmp/data.sql cfop_solver
docker exec cfop-mariadb-old sed -i "1{/sandbox mode/d}" /tmp/data.sql
docker cp cfop-mariadb-old:/tmp/data.sql ./cfop-local-data.sql
docker cp ./cfop-local-data.sql cfop-solver-db-local:/tmp/data.sql
docker exec cfop-solver-db-local sh -c "mysql -ucfop -pcfop_local cfop_solver < /tmp/data.sql"
docker rm -f cfop-mariadb-old
```

Nếu `mariadb-dump` báo chưa kết nối được thì đợi vài giây rồi chạy lại. `cfop-local-data.sql` là bản sao lưu, chứa dữ liệu tài khoản local nên đừng commit, và xóa đi khi đã chuyển xong.

Không cần chạy các lệnh này trong production. Khi deploy production, chỉ cần cung cấp `DATABASE_URL` MySQL/TiDB thật và chạy migration theo quy trình backup/staging.

## 7. Database và migration

Schema nằm trong `drizzle/schema.ts`; migration SQL nằm trong `drizzle/`. Database hiện có các nhóm dữ liệu sau:

| Nhóm bảng | Vai trò |
|---|---|
| `cfop_accounts`, `cfop_account_sessions` | Account CFOP riêng và session hash. |
| `cfop_account_cloud_states` | Snapshot versioned của Timer/Study để đồng bộ tài khoản. |
| `cfop_account_backgrounds` | Ảnh nền người dùng tự tải lên (data URL WebP/JPEG/PNG, tối đa 2 MB), mỗi tài khoản một dòng. |
| `cfop_password_reset_tokens`, `cfop_wca_oauth_states` | Token reset/OAuth dạng hash, có thời hạn. |
| `cfop_competition_rooms`, `members`, `rounds`, `results`, `messages` | Phòng thi, thành viên, lượt thi, kết quả và chat. |
| `cfop_competition_moderation_logs` | Nhật ký moderator loại spectator. |

Với máy dev hoặc CI đã cài đủ dependency (có `drizzle-kit`):

```bash
pnpm drizzle-kit migrate
```

Trong image production (và container Railway) **không có** `drizzle-kit` vì image chỉ cài dependency production, nên lệnh trên báo `Command "drizzle-kit" not found`. Ở đó migration đã chạy tự động mỗi lần khởi động qua `scripts/start.mjs`; muốn chạy tay thì dùng cùng script (cần `DATABASE_URL` trong môi trường):

```bash
node scripts/migrate.mjs
```

Cả hai cách chỉ áp dụng các file SQL trong `drizzle/` (đã được review) lên database.

Không dùng `pnpm db:push` trong deploy: script này chạy `drizzle-kit generate` trước, tức là vừa sinh lại SQL mới trong lúc deploy, vừa có thể ghi đè nội dung file migration đang track trong repository. `db:push` chỉ dành cho máy dev khi đang thử nghiệm schema.

Migration `0013` (bảng `cfop_push_subscriptions`) và `0014` (cột `cfop_competition_results.flags`) chỉ **thêm** nên áp dụng an toàn trước khi deploy code mới. Thứ tự cho production: (1) backup; (2) `pnpm drizzle-kit migrate`; (3) đặt `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (mục 5.4b; thiếu thì chỉ tắt nhắc ôn tập); (4) deploy code. Rollback: code cũ vẫn chạy với schema mới vì cả hai thay đổi chỉ thêm.

Quy trình triển khai database:

1. Backup database trước mọi lần migration.
2. Xoá lại các file SQL mới trong `drizzle/` đã được review trước khi chạy `drizzle-kit migrate` (vì vậy dùng `drizzle-kit migrate`, không dùng `db:push`).
3. Đọc các SQL chuẩn bị áp dụng và chạy thử trên staging nếu có thay đổi phá vỡ schema (đổi cột, đổi kiểu dữ liệu).
4. Không đặt migration tự động trong bước deploy nếu chưa có quy trình backup/rollback.

## 8. Chạy development

```bash
pnpm dev
```

Server mặc định bắt đầu từ `PORT` hoặc cổng `3000`. Nếu cổng ưu tiên bận, tiến trình khởi tạo tìm một cổng trống trong phạm vi kế tiếp. Development dùng Vite middleware và vẫn mount API tại `/api/trpc`.

Các route chính:

```text
/              Studio / CFOP Solver
/timer         Timer Lab
/study         Study Lab
/history       History
/settings      Settings
/profile       Profile và account CFOP
/rooms         Danh sách/tạo phòng
/rooms/:code   Phòng thi cụ thể
/wca           WCA competitions
```

## 9. Scripts thường dùng

| Lệnh | Mục đích |
|---|---|
| `pnpm dev` | Chạy Express + Vite development server. |
| `pnpm check` | TypeScript check, không tạo output. |
| `pnpm test` | Chạy toàn bộ Vitest server/client. |
| `pnpm test:e2e` | Chạy Playwright bằng Chromium hệ thống tại `/usr/bin/chromium`; dùng `npx playwright test` nếu máy không có Chromium ở đường dẫn đó. |
| `pnpm build:solver` | Build bộ giải Rust ra WebAssembly (`packages/solver/solver-wasm/pkg`); chạy lại sau mỗi lần sửa code Rust. |
| `pnpm build` | Build frontend và bundle Express server production. |
| `pnpm start` | Chạy `dist/index.js` ở production mode. |
| `pnpm db:push` | Generate và apply Drizzle migration; không chạy tự động trong deploy nếu chưa kiểm soát. |
| `pnpm format` | Format bằng Prettier. |
| `node scripts/bench-solver.mjs` | Đo hiệu năng bộ giải (chính bản WebAssembly mà trình duyệt tải, chạy trong Node). |
| `node scripts/bench-solver.mjs --check` | Đo **kèm kiểm tra ngưỡng thời gian**; thoát mã khác 0 khi vi phạm. |

### Bộ đo bộ giải và ngưỡng thời gian

`scripts/bench-solver.mjs` giải 11 đề cố định (`scripts/bench-scrambles.json`)
bằng chính module WebAssembly mà trình duyệt tải và in ra bảng: đề, đúng/sai,
số nước, thời gian.

Thêm `--check` để **kiểm tra ngưỡng thời gian** — đây là chế độ CI dùng
(job `Solver benchmark (WASM)`):

```bash
node scripts/bench-solver.mjs --check
node scripts/bench-solver.mjs --check --json-file bench-result.json
```

Job đỏ (thoát mã khác 0) khi:

| Điều kiện | Ngưỡng | Ghi chú |
|---|---|---|
| Có đề giải sai | — | Không bao giờ thử lại. |
| Có đề chậm hơn ngưỡng mỗi đề | `PER_SCRAMBLE_LIMIT_SEC` (mặc định 20s) | Đề vượt ngưỡng được **chạy lại đúng một lần**; chỉ tính là lỗi khi lần chạy lại vẫn vượt ngưỡng (loại nhiễu đo). |
| Tổng thời gian vượt ngưỡng | `TOTAL_LIMIT_SEC` (mặc định 80s) | Tổng tính trên **lần chạy chính**. |

### Hai kịch bản đo

Bộ đo chạy **hai kịch bản**, mỗi kịch bản một bộ ngưỡng riêng:

| Kịch bản | `opening` | Ngưỡng mỗi đề | Ngưỡng tổng | Vì sao tách riêng |
|---|---|---|---|---|
| `cross` | `cross` | `PER_SCRAMBLE_LIMIT_SEC` (20s) | `TOTAL_LIMIT_SEC` (80s) | Kịch bản mặc định của app. |
| `auto` | `auto` | `AUTO_PER_SCRAMBLE_LIMIT_SEC` (60s) | `AUTO_TOTAL_LIMIT_SEC` (200s) | Bộ giải thử bậc cross **cao nhất trước** (XXXXCross → XXXCross → XXCross → XCross) nên đắt hơn kịch bản `cross`. |

`opening: "auto"` là lựa chọn có sẵn trong phần cài đặt của app, nên nó phải
có ngân sách thời gian riêng — dùng chung ngưỡng với kịch bản `cross` thì kịch
bản `auto` đỏ ngay, còn nếu nới ngưỡng chung thì kịch bản `cross` mất tác dụng
bảo vệ.

Ngưỡng hiện rất rộng so với bộ giải WebAssembly (đề chậm nhất của cả hai kịch
bản dưới 0,1s); chúng chặn được hồi quy nghiêm trọng mà không làm CI dễ đỏ vì
máy chậm.

Logic chấm điểm nằm trong `scripts/bench-check.mjs` (hàm thuần, không cần nạp
bộ giải) và được kiểm thử bằng dữ liệu giả lập trong
`server/benchSolver.test.ts`.

Báo cáo còn in thêm **`totals.wallClockSeconds`** = tổng lần chạy chính +
tổng thời gian các lần chạy lại, và ghi trường này vào JSON artifact. Ngưỡng
tổng **chỉ áp dụng cho lần chạy chính**; `wallClockSeconds` là số đo bổ sung để
đối chiếu ngân sách thời gian của job (ví dụ khi nhiều đề phải chạy lại),
**không** tham gia quyết định PASS/FAIL. Artifact cũ không có trường này vẫn đọc
được — chỉ là thiếu số đo bổ sung.
JSON artifact (`--json-file`) có thêm các trường cấp cao nhất `engine`
(`"wasm"`), `wasmBytes` (kích thước thật của file `.wasm` đã đo), `nodeVersion`,
`platform`, `arch` — nhờ vậy mỗi artifact tự mô tả bản build đã đo.
Artifact còn có mảng `scenarios` chứa đầy đủ cả hai kịch bản; các trường ở
cấp cao nhất vẫn mô tả kịch bản `cross` như trước nên artifact cũ vẫn đọc
được.

### Lưu ý quan trọng về `pnpm build`

`pnpm build` **có chạy `tsc --noEmit` ở đầu chuỗi**, trước bước đóng gói. Lý do: Vite và esbuild chỉ *transpile*, **không type-check** — nên một lỗi TypeScript vẫn tạo ra bundle chạy được. Đường deploy gọi `pnpm build` (`railway.json` build bằng `Dockerfile`, trong đó có `RUN pnpm build`), tức là không có cổng type-check nào khác ở phía deploy. Chạy type-check trong `pnpm build` đóng lại lỗ hổng đó: lỗi TS làm **build fail**, nên bundle hỏng không bao giờ lên production.

`server/build.config.test.ts` chặn việc gỡ bước `tsc --noEmit` khỏi script build (và chặn mất các bước build bắt buộc khác).

`pnpm build` bắt đầu bằng `scripts/ensure-solver.mjs` (dừng với hướng dẫn rõ ràng nếu thiếu bản build WebAssembly của bộ giải) và kết thúc bằng `scripts/verify-solver-dist.mjs` (dist phải có worker `solverWorker-*.js` và đúng một file `solver_wasm_bg-*.wasm` hợp lệ).

### Bộ giải Rust/WebAssembly

Bộ giải nằm ở `packages/solver`, một Cargo workspace riêng (không thuộc pnpm workspace):

| Crate | Nội dung |
|---|---|
| `cube-core` | Mô hình cubie, nước đi, parse/format, chuyển đổi 54 sticker URFDLB có kiểm tra hợp lệ. Chỉ dùng thư viện chuẩn. |
| `cfop` | Cross, F2L, OLL/PLL, XCross..XXXXCross, ZBLL/1LLL, pipeline `Cfop`. Bảng pruning dựng lười một lần (~3,7 MB). |
| `solver-wasm` | wasm-bindgen: `solve`, `scrambleToStickers`, `analyzeBld`, `warmUp`, `minxPlaceSearch` (Megaminx), `squareOneSolve` (Square-1); trả đúng tài liệu `SolverResult` mà client dùng. |

Quy trình khi sửa bộ giải:

```bash
cd packages/solver
cargo fmt --all
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cd ../..
pnpm build:solver          # build lại packages/solver/solver-wasm/pkg
pnpm test                  # gồm test client chạy với module WASM thật
```

- `pnpm build:solver` chạy `wasm-pack build --target web --release`, rồi `wasm-opt -Os` nếu máy có Binaryen. Thư mục `pkg/` **không commit**; Docker build nó trong tầng Rust riêng.
- Client nạp bộ giải qua alias `@solver-wasm` (`vite.config.ts`, `vitest.config.ts`, `tsconfig.json`). Worker là `client/src/lib/solverWorker.ts`; phần chuyển request ↔ lời gọi WASM nằm ở `client/src/lib/wasmSolverCore.ts` để test chạy được trên Node.
- Bảng case ZBLL/1LLL mà trang Last Layer hiển thị (`client/src/features/last-layer/lib/directCaseCatalogData.ts`) được sinh từ `packages/solver/cfop/src/one_look_data.rs` bằng `pnpm build:solver && node scripts/export-last-layer-catalog.mjs`.
- Kết quả kiểm chứng và benchmark: `docs/validation/rust-wasm-solver.md`.

### Dữ liệu thuật toán BLD (BLDDB)

Catalog thuật toán 3-Style được tải từ repo
[nbwzx/blddb](https://github.com/nbwzx/blddb) vào trình duyệt. Toàn bộ URL
nằm trong một module duy nhất:
`client/src/features/bld/lib/bldCatalogSource.ts`.

Hai điều cần nhớ khi sửa module này:

- **URL phải ghim theo commit SHA**, không dùng tên nhánh (`main`, `v2`). Nhánh
  upstream là điểm di chuyển: một lần cập nhật có thể đổi hoặc xoá thuật toán mà
  app đã phân giải. Muốn nâng cấp dữ liệu thì lấy SHA mới từ GitHub rồi sửa
  `BLDDB_COMMITS`.
- **Response được cache bằng Cache API** để app vẫn dùng được khi offline và
  không tải lại ~13 MB catalog mỗi lần mở. Khi mạng lỗi, module tự dùng bản
  cache; khi không có cả cache thì ném `BldCatalogUnavailableError` để UI báo
  lỗi thay vì hiện dữ liệu sai.

Có CSP cho phép `connect-src https://raw.githubusercontent.com`, nên không cần
mở thêm origin nào.

### Bộ giải chạy offline

Worker và file `.wasm` (~300 KB) của bộ giải nằm trong `dist/public/assets`, phục vụ cùng ứng dụng, không dùng CDN. Worker chỉ được tạo khi người dùng bấm giải lần đầu (`e2e/solver-wasm-lazy.spec.ts`); PWA tải trước file `.wasm` của bộ giải trong quá trình cài service worker ở nền, không khởi tạo worker hay thực thi WASM. Sau khi service worker cài xong và kiểm soát trang, bộ giải dùng được ngay khi offline, kể cả chưa từng bấm giải. Các asset khác vẫn có runtime cache `CacheFirst`. Kiểm thử bản production bằng `pnpm build` rồi `pnpm exec playwright test --config=playwright.offline.config.ts`; `e2e/solve-offline.spec.ts` kiểm tra thêm lần giải tiếp theo offline.

Alias ổn định `assets/search-worker-entry.js` của Cubing không có hash trong tên, nhưng nội dung trỏ tới chunk có hash của mỗi bản build. Alias được HTTP revalidate (`Cache-Control: no-cache`) và Workbox dùng revision theo nội dung để khi cập nhật PWA không giữ worker cũ; các asset có hash vẫn cache immutable.

### Cập nhật PWA sau khi deploy

`registerType: "autoUpdate"` không tự đặt `skipWaiting` khi dùng `injectRegister: false` và tự đăng ký SW. Workbox cũ chờ
mọi tab đóng, vẫn trả `index.html` cũ từ precache ngay cả khi tải lại; route mới có thể báo 404 phía client dù server
đã phục vụ bản mới. Khi kiểm tra bản deploy bcea0cc, HTML mạng trỏ tới `index-5lAny1U9.js` có route Coach, trong khi tab
đang mở vẫn tải `index-9X0y05kc.js` và báo 404. Không phải bằng chứng bản deploy/server thiếu route.

Cấu hình nay đặt rõ `skipWaiting: true` để SW mới kích hoạt sau khi cài precache thành công, kể cả còn tab cũ.
Không dùng `clientsClaim` và **không tự tải lại trang** khi SW đổi: lượt bấm giờ đang chạy vẫn là trạng thái trong tab.
Sau khi dừng và lưu lượt/việc đang làm, người dùng có thể tải lại trang để mở bản mới. Nếu bản quá cũ còn kẹt,
đóng mọi tab/cửa sổ app đã lưu lượt rồi mở lại khi có mạng. Không cần xóa site data, cache hay lịch sử.
Chunk lazy của tab cũ có thể không còn sau deploy/cập nhật precache; cơ chế lỗi tải chunk hiện có thử reload một lần,
không cam kết mọi chunk của mọi bản cũ vẫn offline. Bản mới vẫn precache WASM và hỗ trợ lần giải offline đầu tiên.


Đường dẫn `/assets/` không có file trả 404 JSON chứ không rơi vào `index.html` (`server/_core/vite.ts`, `server/assetRoute.test.ts`): một tab cũ xin worker hoặc `.wasm` của bản deploy trước sẽ nhận lỗi rõ ràng thay vì HTML.

### Nâng cấp toolchain Rust

Phiên bản được ghim ở các nơi sau và phải đổi **cùng lúc**:

| Nơi | Nội dung |
|---|---|
| `.github/workflows/ci.yml` | `dtolnay/rust-toolchain@1.97`, `wasm-pack@0.15.1` |
| `Dockerfile` (tầng `solver`) | image `rust:1.97-slim-bookworm`, `WASM_PACK_VERSION`, `WASM_BINDGEN_VERSION` (bản nhị phân, đổi phiên bản thì đổi cả `--checksum`) |
| `packages/solver/Cargo.lock` | crate `wasm-bindgen`: phiên bản `wasm-bindgen-cli` trong Dockerfile phải trùng với phiên bản này |

Sau khi đổi, chạy lại toàn bộ test Rust, `pnpm build:solver`, `pnpm test`, `node scripts/bench-solver.mjs` và build Docker.


## 10. Kiểm thử trước khi commit

Chạy tối thiểu:

```bash
pnpm check
pnpm test
pnpm test:e2e
pnpm build
git diff --check
```

`pnpm build` **đã chạy `tsc --noEmit` ở đầu chuỗi**, nên build fail ở local
cũng là lỗi type — không phải chỉ lỗi bundling. Chạy `pnpm check` riêng vẫn
hữu ích vì nó nhanh hơn (không đóng gói).

Sửa code Rust thì chạy thêm `cargo fmt --all -- --check`, `cargo clippy
--workspace --all-targets -- -D warnings` và `cargo test --workspace` trong
`packages/solver`.

Playwright dùng `playwright.config.ts`, tự khởi động hoặc tái sử dụng `pnpm dev`, chạy Chromium headless và mặc định truy cập `http://127.0.0.1:3000`. E2E account/Room dùng fixture tRPC trong bộ nhớ, không ghi account, cloud state hoặc phòng thật. E2E lazy-load kiểm tra Studio không tải Cubing/Three.js ban đầu, Timer tải Cubing khi cần scramble và event 3D tải Three.js khi mở canvas.

**Tương phản trên trang thật.** `e2e/contrast-a11y.spec.ts` quét 6 trang chính
(`/`, `/timer`, `/history`, `/rooms`, `/profile`, `/settings`) ở **cả hai** chế độ
sáng và tối bằng axe-core. Danh sách vi phạm **đã biết** nằm trong
`e2e/contrast-a11y.baseline.json`; bài kiểm tra bảo vệ danh sách đó theo **hai
chiều**:

- vi phạm **mới** (không có trong baseline) → test đỏ, để không lọt lỗi vào sản phẩm;
- vi phạm **đã biết nhưng không còn xuất hiện** (tức đã được sửa mà baseline chưa
  cập nhật) → test đỏ, để danh sách không lỗi thời âm thầm.

Cùng tinh thần với cơ chế `KNOWN_FAILURES` của `server/contrast.test.ts`. Sau khi
sửa một lỗi a11y, cập nhật baseline:

```bash
AXE_UPDATE_BASELINE=1 pnpm exec playwright test e2e/contrast-a11y.spec.ts
```

Xem toàn bộ kết quả mà không fail: `AXE_REPORT_ONLY=1 pnpm exec playwright test e2e/contrast-a11y.spec.ts`.

Khi thay đổi schema, router hoặc Room state, cần bổ sung regression tương ứng trước khi chạy full suite. Khi thay đổi localStorage, phải giữ nguyên key/schema hiện hữu hoặc viết migration có test; không dùng `localStorage.clear()`.

## 11. Persistence và dữ liệu người dùng

Các dữ liệu Timer, History, Settings, Study/SRS, mastered case và BLD profile được lưu local bằng các helper trong `client/src/lib/browserStorage.ts`. Helper này có guard cho SSR/private mode và giữ nguyên key/schema cũ.

Account CFOP lưu profile/session trong MySQL. Khi người dùng đăng nhập, cloud sync có thể lưu snapshot versioned gồm Timer, Last Layer, BLD profile và learning path vào `cfop_account_cloud_states`. Dữ liệu local và cloud cần được xem như hai lớp khác nhau:

1. Local browser là nguồn thao tác nhanh và vẫn phải được export trước khi đổi origin hoặc thiết bị.
2. Cloud account là snapshot đồng bộ, không nên bị ghi đè bằng payload chưa kiểm tra.
3. Không thay đổi key localStorage, shape cloud payload hoặc version mà không có migration và regression.
4. Trước migration database hoặc thay đổi sync, phải backup dữ liệu và kiểm tra conflict/last-write behavior.

Ảnh nền tự tải lên (Cài đặt → Giao diện → Ảnh nền) đi đường riêng, không nằm trong cloud payload. Trình duyệt thu nhỏ và nén ảnh (WebP, tối đa 2 MB), giữ trong IndexedDB `cfop-background` (`client/src/lib/backgroundImage.ts`) và vẽ sau toàn trang bằng `AppBackground`. `BackgroundSync` đẩy ảnh lên `cfopAccount.background.save` khi đã đăng nhập; máy khác hỏi `background.get` với mốc `knownUpdatedAt` nên chỉ tải ảnh khi ảnh thật sự đổi. Máy chủ kiểm tra lại kích thước và chữ ký tệp (`server/services/backgroundImage.ts`). Độ rõ của ảnh (`cfop-background-prefs-v1`) và màu giao diện vẫn chỉ lưu trên máy. Gam màu của ảnh do `client/src/lib/imagePalette.ts` tìm (OKLCH, gom theo sắc độ), rồi gợi ý cặp màu chủ đạo và màu nhấn cho `customColors`.

## 12. Build production và Railway

Build production:

```bash
pnpm install --frozen-lockfile
pnpm build:solver        # cần Rust + wasm-pack
pnpm build
NODE_ENV=production PORT=3000 pnpm start
```

Hoặc build image Docker (tầng Rust build bộ giải, tầng Node build web, tầng cuối chỉ có `dist` và dependency production):

```bash
docker build -t cfop-solver-studio .
```

`pnpm build` chạy Vite với `NODE_ENV=production` tường minh, nên `.env.local` không thể vô tình biến build thành development bundle. Manus preview runtime chỉ được chèn khi chạy dev server hoặc khi đặt `MANUS_RUNTIME=1`; build Railway mặc định không kèm runtime đó.

Output:

```text
dist/
├── index.js       # Express/tRPC production server
└── public/        # Vite static assets
```

`railway.json` đã có sẵn cấu hình mẫu:

```text
builder:     Dockerfile (Railpack không có Rust nên không build được bộ giải)
start:       node scripts/start.mjs
healthcheck: /_app/ready
restart:     ON_FAILURE, tối đa 3 lần
```

`scripts/start.mjs` chạy `scripts/migrate.mjs` (áp migration Drizzle) rồi nạp `dist/index.js`, và ghi log từng bước (`[start] ...`, `[migrate] ...`, `Server running on ...`). Không nối hai lệnh bằng `&&` trong start command: Railway chạy start command không qua shell, nên `node a.mjs && node b.js` chỉ chạy `a.mjs` với `&&` là tham số, server không bao giờ khởi động và deploy hỏng healthcheck.

**Start command có thể đến từ hai nơi** (`railway.json` và cài đặt service trong dashboard: Settings → Deploy → Custom Start Command). Tài liệu Railway nói file cấu hình đè dashboard, nhưng với service này đã quan sát được điều ngược lại: bản deploy build từ commit có `railway.json` ghi `node scripts/start.mjs` vẫn chạy lệnh cũ đặt trong cài đặt service. Đừng giả định nơi nào thắng; xác nhận bằng deploy logs (có dòng `[start]` hay không). Khi đổi start command trong dashboard, "Redeploy" một bản cũ vẫn dùng cấu hình cũ; phải tạo deployment mới (push commit) để cấu hình mới có hiệu lực. Báo cáo lỗi của Railway hiện start command lấy từ cấu hình hiện tại, không chắc là lệnh bản deploy đó đã chạy.

**Migration chạy tự động mỗi lần khởi động** (`scripts/start.mjs` gọi `scripts/migrate.mjs`). Đây là ngoại lệ so với quy tắc ở mục 7 ("không đặt migration tự động trong bước deploy nếu chưa có quy trình backup/rollback"). Vì vậy: chỉ merge PR có migration khi migration đó chỉ **thêm** (bảng/cột mới, giữ tương thích với code cũ); migration có thể phá dữ liệu phải backup MySQL trước khi merge, vì Railway sẽ áp nó ngay khi deploy.

Khi deploy lỗi healthcheck, đọc deploy logs: phải thấy `[start] node ... PORT=...` rồi `Server running`. Thiếu dòng `[start]` nghĩa là container không chạy `scripts/start.mjs`.

Khi deploy, cần khai báo secret/database trong dashboard của nhà cung cấp, không commit vào repository. Phải chạy production Node server; static host thuần như GitHub Pages hoặc Cloudflare Pages chỉ phù hợp cho `dist/public` nếu tách backend riêng, không đủ cho account, sync và Rooms.

## 13. Cấu trúc thư mục bàn giao

```text
cfop_solver_web/
├── client/
│   ├── index.html
│   └── src/
│       ├── components/       # AppNav, UI dùng chung, Cube/3D, Account, Study, Rooms...
│       ├── features/         # Feature boundary: timer, history, rooms, profile, puzzle-3d, solver, settings, bld, competition, wca, wca-live, alerts, learn, play, video-analysis...
│       ├── contexts/         # Language/theme và context dùng chung
│       ├── hooks/             # React hooks dùng chung
│       ├── lib/               # persistence, solver, scramble, analytics, download, presentation
│       ├── pages/             # Welcome, Learn, Home (bộ giải), TimerLab, History, Daily, Play, Settings, Profile, Rooms, WCA và trang con, VideoAnalysis...
│       ├── App.tsx            # App shell, routes, lazy page loading
│       ├── main.tsx           # React providers và tRPC client
│       └── index.css          # Global styles + theme Tailwind
├── server/
│   ├── _core/                # Framework/runtime; không sửa tùy tiện
│   ├── db.ts, db/            # Query helpers và data access
│   ├── routers.ts            # Gộp router; từng feature nằm trong routers/ (account, competition*, daily, push, alerts, wca, telemetry)
│   ├── services/             # Logic nghiệp vụ: competition*, cfopAccountAuth, wcaApi, wcaOAuth, wcaAlerts,
│   │   ├── wca/              #   WCA: live, explore, compare, myCompetitions, queries
│   │   └── wcaExport/        #   Nhập bản export kết quả WCA (ingest, job, tsv)
│   ├── infrastructure/       # Hạ tầng dùng chung
│   └── *.test.ts              # Backend regression
├── shared/
│   ├── timerEvents.ts        # Event IDs/metadata dùng chung
│   ├── wcaLive.ts, wcaExport.ts, wcaAlerts.ts, telemetry.ts, serverMessages.ts
│   ├── multiBlind.ts
│   └── types.ts
├── drizzle/
│   ├── schema.ts              # MySQL schema và types
│   ├── *.sql                  # Migration đã sinh (mới nhất 0023, bảng cfop_wca_export)
│   └── meta/                  # Drizzle metadata
├── packages/solver/           # Bộ giải Rust (Cargo workspace: cube-core, cfop, big-cube, solver-wasm)
├── scripts/
│   ├── build-solver.mjs       # Build bộ giải ra WebAssembly (pnpm build:solver)
│   ├── ensure-solver.mjs      # Đầu pnpm dev/build: bảo đảm đã có bản build WASM
│   ├── verify-solver-dist.mjs # Cuối pnpm build: dist phải có worker + .wasm
│   └── ...                    # Validation/build utilities
├── e2e/                       # Playwright browser workflows
├── .github/workflows/         # ci.yml, android-apk.yml (APK ký bằng secret), dependabot-automerge.yml
├── Dockerfile                 # Build đa tầng: Rust → Node → runtime
├── railway.json               # Deploy config mẫu (build bằng Dockerfile)
├── playwright.config.ts
├── vite.config.ts
├── vitest.config.ts
├── tsconfig.json
├── drizzle.config.ts
├── package.json
├── pnpm-lock.yaml
├── docs/architecture/refactor-audit.md # Ranh giới và lịch sử refactor
├── TODO.md                  # Danh sách việc còn mở
└── README.md                  # Entry point; tài liệu chi tiết nằm trong docs/
```

`server/_core/` là framework plumbing của template, gồm khởi tạo server, Vite bridge, tRPC context và cookie helper. Không chỉnh sửa thư mục này trong feature work nếu chưa hiểu rõ contract runtime.

## 14. Quy tắc phát triển an toàn

Khi thêm tính năng, trước hết xác định module sở hữu state và data contract. Tách pure helper khỏi page/component lớn, tái sử dụng metadata trong `shared/` hoặc `client/src/lib/`, và giữ UI feature ở `components/`/`pages/` phù hợp.

Tất cả backend call phải đi qua tRPC hiện có; không thêm fetch/Axios wrapper riêng cho API app. Database schema phải được cập nhật trước, migration phải được review và feature cần regression server/client tương ứng. Các thao tác auth, cloud sync, avatar, WCA và Rooms phải được kiểm tra với trạng thái lỗi, loading, unauthorized và dữ liệu rỗng.

Khi thay đổi solver, giữ invariant direct search: XCross đến XXXXCross chỉ được ghi nhận nếu chuỗi direct từ state ban đầu đồng thời đạt Cross và đủ slot mục tiêu. Khi thay đổi Timer/History, giữ event ID, storage key, penalty và format export hiện có.

## 15. Chiến lược scale Rooms

Rooms hiện là mô hình server-backed trong MySQL. State quan trọng gồm room, member, round, result, message và moderation log; presence hiện dựa trên `lastSeen` với cửa sổ online ngắn. Vì vậy, điểm nghẽn đầu tiên khi số người thi tăng thường là polling state, các lần cập nhật presence, query lặp lại theo room và kết nối database, không phải renderer 3D phía client.

### Giai đoạn 1: ổn định trên một service Node

Giữ API Node stateless ở mức có thể, đặt pool kết nối MySQL có giới hạn, bật timeout và đo p95 latency. Bổ sung metric cho `competition.state`, `startRound`, `submit`, `sendMessage`, số member/room, lỗi database và thời gian query. Xác nhận các index room/member/round/result/message hiện có bằng `EXPLAIN`; bổ sung index theo workload thực tế, không tạo index tùy tiện.

Giới hạn tần suất gửi chat và state refresh ở server. Presence không cần ghi database ở mọi request nếu có thể gom nhịp; giữ MySQL làm nguồn sự thật cho membership, result và moderation. Đặt giới hạn `maxPlayers`, độ dài message và kích thước cloud payload như validation hiện có.

### Giai đoạn 2: giảm tải polling

**Đã làm (một instance).** `GET /api/competition/events?code=ABC123` là luồng Server-Sent Events: event `ready` khi nối, `change` (`member | round | result | message | room`) mỗi khi phòng đổi, `closed` khi người xem bị loại. Sự kiện **không mang dữ liệu**, client chỉ làm mới `competition.state`, nên không lộ gì qua kênh này. Kênh cần đăng nhập (hoặc mã giữ chỗ của khách ở phòng Multiplayer) và là thành viên chưa bị loại; mỗi người tối đa 6 kết nối. Khi kênh sống, polling hạ xuống 30 s làm dự phòng, mất kết nối thì quay lại 2,5 s. Bus ở `server/services/competitionEventBus.ts` chỉ phát trong một tiến trình; nhiều instance cần Redis Pub/Sub thay phần `publish/subscribe`.

Khi polling bắt đầu chiếm nhiều request, chuyển notification state sang WebSocket hoặc SSE. Database vẫn lưu round/result/message; kênh realtime chỉ phát event như `round_started`, `result_submitted`, `member_joined` và `message_created`. Nếu chạy nhiều instance Node, dùng Redis Pub/Sub hoặc dịch vụ realtime managed để fan-out event; không giữ state phòng duy nhất trong RAM của một process.

Tách presence ngắn hạn sang Redis với TTL nếu `lastSeen` trở thành write hotspot. Chỉ ghi snapshot/presence tổng hợp vào database khi cần audit. Đây là thay đổi hạ tầng, cần E2E cho reconnect, duplicate event, tab đóng đột ngột và moderator removal.

### Giai đoạn 3: scale ngang

Đặt load balancer trước nhiều instance API. Mỗi instance phải đọc state từ database/cache chung; không phụ thuộc sticky session nếu session là HTTP-only cookie và state phòng nằm ở MySQL/Redis. Cache dữ liệu ít thay đổi như event metadata, country list và leaderboard theo period; không cache kết quả submit theo cách có thể gây race.

Dùng optimistic concurrency hoặc unique constraint hiện có để bảo vệ submit một lần/người/lượt. Khi start round hoặc submit đồng thời, kiểm tra transaction/isolation và retry có giới hạn. Giữ kết quả bất biến sau submit; việc chốt round/room cần idempotency để retry không tạo round hoặc result trùng.

### Giai đoạn 4: tách workload

Khi Rooms và WCA tăng cùng lúc, tách các workload đọc nặng: leaderboard/history có thể đi qua read replica hoặc bảng aggregate; WCA calendar có thể cache theo khoảng ngày/quốc gia; chat có thể archive theo room. Các tác vụ không cần phản hồi tức thì như aggregate thống kê, email reset và cleanup token nên đi qua worker/queue.

CDN chỉ nên phục vụ static assets và chunk Cubing/Three.js. Lazy-load theo event hiện có giúp giảm tải ban đầu nhưng không giải quyết database contention. Không đưa dữ liệu auth, room state hoặc kết quả thi vào CDN cache công khai.

### Thứ tự ưu tiên đề xuất

| Ưu tiên | Việc nên làm | Điều kiện kích hoạt |
|---:|---|---|
| 1 | Metrics, slow query log, EXPLAIN, connection pool và rate limit | Ngay trước khi tăng traffic |
| 2 | Giảm polling/presence writes, thêm cache event/leaderboard | p95 state hoặc DB write tăng |
| 3 | WebSocket/SSE + Redis Pub/Sub, test reconnect/idempotency | Cần nhiều instance hoặc polling quá lớn |
| 4 | Load balancer, worker queue, read replica/aggregate | DB/API trở thành bottleneck ổn định |
| 5 | Sharding theo room/event và data retention | Chỉ khi một database/partition không còn đủ |

Đừng sharding quá sớm. Với dữ liệu thi đấu cần tính toàn vẹn, một MySQL primary có index và transaction đúng thường dễ vận hành hơn nhiều database phân mảnh. Hãy load-test các flow `state → startRound → submit → state` bằng dữ liệu tổng hợp trước khi chọn ngưỡng scale thực tế.

## 16. Tài liệu tham khảo kỹ thuật

- [React documentation](https://react.dev/learn)
- [Vite guide](https://vite.dev/guide/)
- [Tailwind CSS documentation](https://tailwindcss.com/docs)
- [tRPC documentation](https://trpc.io/docs)
- [Drizzle ORM documentation](https://orm.drizzle.team/docs/overview)
- [Playwright documentation](https://playwright.dev/docs/intro)
- [Railway configuration reference](https://docs.railway.com/config-as-code/reference)
- [MySQL indexing documentation](https://dev.mysql.com/doc/refman/8.4/en/mysql-indexes.html)

## 17. Checklist bàn giao

- [ ] Clone đúng repository và cài bằng `pnpm install --frozen-lockfile`.
- [ ] Đã cấu hình `DATABASE_URL` nếu dùng account/Rooms.
- [ ] Đã chạy migration trên database staging trước production.
- [ ] `pnpm check` đạt.
- [ ] `pnpm test` đạt.
- [ ] `pnpm test:e2e` đạt với Chromium.
- [ ] `pnpm build:solver` và `pnpm build` đạt trong môi trường checkout mới (có Rust + wasm-pack); `cargo test --workspace` đạt trong `packages/solver`.
- [ ] Đã kiểm tra `git diff --check`.
- [ ] Đã backup/export dữ liệu local quan trọng trước khi đổi origin/domain.
- [ ] Đã kiểm tra redirect URI, cookie domain, CORS và secrets trên host thật.
- [ ] Đã xác nhận rollback/checkpoint trước thay đổi schema hoặc realtime Rooms.

## License

Giữ license hiện có của repository khi phát hành hoặc fork dự án. Nếu chưa có policy riêng, hãy bổ sung license và quy tắc đóng góp trước khi mở repository công khai.

---

**Maintainer note:** `README.md` mô tả cấu trúc và scripts tại thời điểm bàn giao. Khi thay đổi package scripts, environment variables, schema, routes hoặc deployment provider, hãy cập nhật README và bổ sung regression tương ứng trong cùng một pull request.


### References

[1]: https://react.dev/learn "React documentation"
[2]: https://vite.dev/guide/ "Vite guide"
[3]: https://tailwindcss.com/docs "Tailwind CSS documentation"
[4]: https://trpc.io/docs "tRPC documentation"
[5]: https://orm.drizzle.team/docs/overview "Drizzle ORM documentation"
[6]: https://playwright.dev/docs/intro "Playwright documentation"
[7]: https://docs.railway.com/config-as-code/reference "Railway configuration reference"
[8]: https://dev.mysql.com/doc/refman/8.4/en/mysql-indexes.html "MySQL indexing documentation"


## Bấm giờ và Kết quả (một khu, hai màn)

`/timer` và `/history` dùng chung thanh `TimerResultsTabs` (link thật, `aria-current` cho tab đang mở), nên link cũ vẫn chạy.

- **Bấm giờ**: cột trái là chọn event/phiên, scramble, đồng hồ, hình xem trước; cột phải (từ `lg`) là `TimerRecentAside`: Ao5/Ao12/PB bấm được để mở chi tiết và 10 lượt gần nhất. Dưới `lg` cột phải thành thanh `TimerRecentSheet` dính đáy, bấm thì mở bottom sheet. Menu ⋯ của mỗi dòng (`SolveActionsMenu`) có +2, DNF, sửa, xóa. Hai thanh kết nối Smart Cube và GAN Timer nằm sau nút "Thiết bị".
- **Kết quả**: danh sách nhóm theo ngày bên trái, chi tiết lượt đang chọn kèm biểu đồ xu hướng bên phải (cột phải dính khi cuộn). Dưới `lg` chi tiết mở bằng bottom sheet. Xem lại 3D và phân tích sâu dùng chung `useSolveReplay` với trang Bấm giờ.
- Chỉ `features/timer` biết cách phát lại/phân tích; trang Kết quả gọi hook, không nhân bản state.


## Thi đấu và Xếp hạng (một khu, hai màn)

`/rooms` và `/competition` dùng chung thanh `CompetitionTabs` (xây trên `PageTabs`, như `TimerResultsTabs`), link cũ giữ nguyên.

- **Sảnh** (`RoomLobby`): "Phòng của bạn" đứng đầu (tên, loại khối, thể thức, trạng thái, mã), rồi form tạo phòng gọn (tên và loại khối; thể thức và số người nằm trong "Tuỳ chọn") và ô nhập mã, cuối cùng là top 3 tuần này kèm hạng của bạn (`LeaderboardTeaser`). Chưa đăng nhập thì chỉ có thẻ mời đăng nhập và nút xem xếp hạng.
- **Trong phòng** (`/rooms/<mã>`): scramble, đồng hồ (hoặc hộp "Đã nộp" kèm số người đã nộp) và hình xem trước ở cột chính; cột phải (từ `lg`) gồm bảng điểm, chat, thành viên và các nhật ký thu gọn. Dưới `lg` cột phải thành bottom sheet mở từ thanh dính đáy. Hai thanh kết nối thiết bị nằm sau nút "Thiết bị". Nút "Lượt tiếp" của chủ phòng nằm ở đầu trang.
- **Xếp hạng** (`LeaderboardHome`): thẻ hạng của bạn, bảng dạng hàng (dòng của bạn được tô), bộ lọc kỳ và môn một hàng; lịch sử của tôi và cách tính điểm ở cột phải. Server không đổi.

### Phòng Multiplayer (`format = "free"`)

Chế độ chơi tự do cho nhiều người, tạo ở sảnh bằng nút chế độ "Multiplayer".

- **Luật**: không giới hạn scramble (`roundLimit` là `null`), vào phòng được cả khi đang chơi, chủ phòng được rời đi (quyền chủ phòng chuyển cho người chơi online gần nhất), không có nút "Hoàn tất" hay "Đấu lại".
- **Mở scramble mới**: chủ phòng bất cứ lúc nào; người chơi khác chỉ khi chính họ đã nộp và mọi người đang online (nhịp tim trong 20 giây) cũng đã nộp. Server báo qua `canStartRound` trong `competition.state`. Tối thiểu 3 giây giữa hai scramble của một phòng.
- **Kết thúc**: khi người chơi cuối cùng rời đi, hoặc khi không thành viên nào có nhịp tim trong 2 phút (kiểm tra lúc có người mở phòng, `competitionRoomState`). Phòng đã kết thúc không vào lại được.
- **Khách**: phòng Multiplayer cho vào không cần tài khoản (`competition.guestJoin`, biệt danh 2–24 ký tự). Khách nằm ở bảng `cfop_competition_guests`, giữ chỗ bằng cookie httpOnly `cfop_room_guest` (app native gửi header `x-cfop-guest`); trong code mỗi người trong phòng là một số, dương là tài khoản, âm là khách. Khách không tạo phòng, không làm chủ phòng, không báo cáo, không tính vào điểm hay giải thưởng; phòng Thi đấu không nhận khách. Chủ phòng mời người chơi ra (`removePlayer`, không vào lại được) và tắt "Cho khách vào" (`setAllowGuests`). Dữ liệu khách bị xoá khi phòng không còn ai quá 7 ngày (chạy lúc có người tạo phòng).
- **Xếp hạng trong phòng**: theo Ao5 của 5 lượt gần nhất (người chưa đủ 5 lượt hoặc Ao5 là DNF đứng sau), hòa thì lấy single tốt nhất. Phòng Multiplayer **không cộng điểm** vào bảng Xếp hạng.
- **Dữ liệu**: migration `0020_competition_free_format` thêm giá trị `free` vào enum `format` (chỉ thêm, code cũ vẫn chạy với schema mới). Migration tự chạy khi khởi động (`scripts/start.mjs`); chạy tay trong container bằng `node scripts/migrate.mjs`, trên máy dev bằng `pnpm drizzle-kit migrate`.

### Cách xếp hạng trong phòng và điểm xếp hạng

Hạng của mỗi người trong một phòng tính theo **điểm thể thức**, không theo lượt giải cuối: Ao5 (phòng Ao5), Ao12 (phòng Ao12) hoặc single tốt nhất (Best of 3). Hòa thì lấy single tốt nhất. Người có điểm là DNF đứng sau người có điểm, người chưa đủ lượt đứng cuối (trong phòng đang chơi thì đây là xếp tạm). Multi-Blind giữ cách xếp riêng. Phép so sánh là `compareRoomStandings` ở `server/services/competition.ts`, dùng chung cho trạng thái phòng (`competitionRoomState`), lịch sử (`standingsFromResults`) và bảng Xếp hạng toàn hệ thống (`buildCompetitionLeaderboard`, cộng 10, 6, 4, 3, 2, 1 điểm theo hạng này). Hạng của các phòng cũ được tính lại theo luật mới khi mở trang vì không lưu sẵn.

## Scramble và lời giải của kỷ lục thế giới

Tab Kỷ lục của trang `/wca` (`/records` chuyển hướng về `/wca?tab=records`), thẻ kỷ lục thế giới có nút **Scramble & lời giải** khi dữ liệu còn khớp kỷ lục hiện tại (`wrEntriesFor`: cùng event, cùng loại single/average, cùng giá trị). Hộp thoại (`WrReconstructionDialog`) hiện người giữ, cuộc thi, scramble, lời giải (có chú thích từng bước), người dựng lại và link video, kèm "Giải thử scramble này" (trang Bấm giờ) và "Xem lại 3D" (chỉ 3×3 và 3×3 một tay).

Dữ liệu là file tĩnh `wrReconstructions.data.ts`, sinh bằng `scripts/wr-reconstructions/` từ bản export kết quả của WCA và reco.nz, không sửa tay. Kỷ lục bị phá thì phần này tự ẩn; chạy lại script để cập nhật. Chi tiết nguồn, quy tắc nhận dữ liệu và độ phủ: [scripts/wr-reconstructions/README.md](../../scripts/wr-reconstructions/README.md).
