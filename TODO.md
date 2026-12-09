# TODO

Danh sách công việc **còn mở**. Các mục đã hoàn thành được liệt kê ở cuối
file; những ghi chú nghiên cứu cũ nằm trong `docs/archive/`.

## Việc còn mở

- [ ] Kiểm tra bằng mắt trên trình duyệt thật cho các trang đã thiết kế lại:
      xem lại bố cục, khoảng cách, độ tương phản và hành vi trên màn hình
      nhỏ lẫn màn hình lớn. *(Đã rà tự động bằng ảnh chụp ở 1440px và đã sửa
      những điểm không đều: cube trang trí che nút, tiêu đề trang thiếu ở Lịch
      sử/Phòng thi, biểu đồ quá cao, ô số liệu xếp dọc, tương phản chữ trên
      nền tím. Vẫn cần người xem bằng mắt trên thiết bị thật, và ở kích thước
      điện thoại thật.)*
- [ ] Thử bằng tay trên điện thoại thật (Android và iPhone) các tính năng mới
      chỉ được kiểm bằng test tự động: rung và giữ màn hình sáng khi bấm giờ,
      vuốt +2/DNF, bảng nhập solution Square-1 và Clock, phiên và chế độ luyện,
      trang `/replay`, thông báo nhắc thử thách hằng ngày (cần cấu hình VAPID).
      iPhone không có Vibration API nên rung chỉ chạy trên Android.

- [ ] Thử trang `/video` trên điện thoại thật: mở video quay từ iPhone (HEVC .mov) và Android (mp4), kiểm phát chậm và bước khung hình; thử nút "Quay bằng camera" (camera sau, xin quyền, quay 10 giây, phát lại) và dán một link YouTube.

- [ ] Thử Smart Cube thật trong Bấm giờ (cần Chrome/Edge hoặc Chrome Android): GAN đời mới (356 i3, i Carry, 12 ui) qua nút "GAN đời mới", cube đời đầu qua nút "Kết nối Smart Cube"; kiểm nhập MAC khi trình duyệt không tự đọc, pin, nút "Đồng bộ lại khối" sau khi xoay nhanh, tắt cube giữa chừng (phải hiện "Mất kết nối" và nút kết nối lại).
- [ ] Thử trên thiết bị thật: chia sẻ link xem lại bằng share sheet, badge số case cần ôn trên icon PWA đã cài, chia sẻ file csTimer vào app đã cài (share target, cài lại PWA để manifest mới có hiệu lực) và nút "Đọc scramble".

- [ ] Kết quả WCA trực tiếp (`/wca/live/:id`, tab Trực tiếp): mở một giải đang diễn ra thật để xác nhận truy vấn GraphQL của WCA Live khớp lược đồ (mã chưa gọi được host WCA trong môi trường phát triển), thử cả chế độ toàn màn hình trên màn chiếu thật.
- [ ] Bản export kết quả WCA: sau deploy, xem log `[WcaExport]` của lần nhập đầu tiên (xếp hạng, lịch sử WR, thống kê Việt Nam, scramble theo `WCA_SCRAMBLES_COUNTRIES`) và mở tab Xếp hạng cùng danh sách scramble của một giải Việt Nam để đối chiếu.

## Đã hoàn thành

- Bỏ lớp tương thích tRPC: client dùng thẳng `useTRPC()` với `useQuery`/`useMutation`/`useQueryClient` của TanStack Query; test component giả lập qua `client/src/test/trpcMock.ts`
- Tailwind CSS migration (A0)
- A1–A5: Bảo mật & vận hành (errorFormatter, giới hạn body, Docker, health check, headers/cache)
- B1–B5: Toàn vẹn dữ liệu (multi-session, competition integrity, cloud sync tombstones, WCA, avatar storage)
- C1: Giới hạn thời gian solver
- C2: Tách worker solve/validate
- C3: BLDDB ghim theo commit SHA + cache offline (Cache API), bộ giải đóng gói cùng ứng dụng để chạy offline
- D1: Gỡ dependency không dùng + thống nhất pnpm (đã làm lại sau merge Dependabot #23)
- D2: Dọn thành phần Manus khỏi build production
- D3: Tài liệu (FEATURES.md, TODO.md, THIRD_PARTY_NOTICES.md, README.md, README.en.md)
- D4: CI/e2e (audit, Playwright Chromium, kịch bản e2e mới, checklist chủ repo)
- D5: Ảnh chụp màn hình thật cho README (`docs/screenshots/`, script `pnpm screenshots`)
- E1: Bộ giải viết lại bằng Rust/WebAssembly (`packages/solver`): Cross, F2L,
  OLL/PLL, XCross..XXXXCross, ZBLL/1LLL, BLD 3-Style; Docker đa tầng và CI
  cho Rust; gỡ runtime cũ (xem `docs/validation/rust-wasm-solver.md`)
- Phòng thi: ngưỡng thời gian cứng theo từng thể thức (`HARD_MIN_MS` trong `server/services/competitionIntegrity.ts`), kết quả giữa ngưỡng cứng và ngưỡng gắn cờ chỉ bị gắn cờ `too_fast`
