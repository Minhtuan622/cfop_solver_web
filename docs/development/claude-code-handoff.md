# Bàn giao cho Claude Code: các đợt tính năng

Ghi lúc 22/12/2026. Các đợt 1 tới 26 đã lên web (cfopsolver.up.railway.app), đợt 27 (#390, gắn tag nhiều lượt) mở PR lúc viết. Danh sách đầy đủ ở [CHANGELOG.md](../../CHANGELOG.md).

## Việc của bạn

- Làm tiếp từng đợt, mỗi đợt gom vài tính năng nhỏ cùng chủ đề. Báo chủ repo một câu đợt sắp làm gì rồi làm luôn, không cần chờ đồng ý.
- **Chủ repo yêu cầu**: thêm các thay đổi của mỗi đợt mới vào cuối `CHANGELOG.md`, ngay trong PR của đợt đó, một dòng tiếng Việt dễ hiểu cho mỗi thay đổi, kèm số PR.
- Nếu #390 chưa merge: CI xanh thì merge, sửa dòng "chưa lên web" trong CHANGELOG.

## Quy tắc chủ repo đã nói (giữ nguyên lời)

- "làm xong, ci xanh thì cứ merge vào luôn, không cần tôi xác nhận nhé"
- "trong lúc chờ ci xanh thì làm các đợt tiếp theo đi, ci mà đỏ thì quay lại sửa sau"; "tôi không muốn thấy bạn tạm dừng nữa đâu nhé"
- "thấy lỗi sao không sửa còn báo cho tôi làm gì": thấy lỗi thì sửa luôn trong PR, và luôn kèm ảnh chụp giao diện (điện thoại và máy tính).
- "tôi không muốn xuất hiện bất kì nút điều hướng nào trong trang web ngoài thanh navbar trên máy tính và thanh điều hướng phía dưới màn hình trên điện thoại"
- "đừng có dồn quá nhiều thứ vô trong một giao diện": màn hình gọn, không chật.
- "cho thêm vài ý tưởng rồi làm một lần nhiều việc đi, đừng làm lắc nhắc mỗi một việc như vậy"
- "cố gắng ưu tiên các công cụ miễn phí ở thời điểm hiện tại"; Railway RAM nhỏ (MySQL buffer pool 128 MB), đừng thêm việc nặng ở máy chủ.
- Dùng tên nội dung như dân chơi Rubik: "3x3 OH", "PB", không viết "3x3 một tay".
- Viết cho chủ repo bằng tiếng Việt, tự nhiên, không liệt kê gạch đầu dòng, không văn phong máy. Khi nhờ họ làm gì trên một trang, đưa đúng đường dẫn và tên nút cần bấm.
- Không tự nhắc chuyện Cloudflare R2; chủ repo sẽ tự nói khi muốn làm.
- Đang để sau, chỉ làm khi chủ repo hỏi: thông báo tổng kết tuần; thẻ lịch luyện tập và hành trình kỷ lục trong Hồ sơ.
- Các ý đã bị từ chối, đừng đề xuất lại: luyện cross 15 giây, bấm giờ nhiều giai đoạn, luyện nhận diện, giả lập thi đấu.

## Cách làm một đợt

1. Nhánh `claude/roundN` từ `main` mới nhất. Theo `AGENTS.md`: i18n đủ vi và en trong `client/src/lib/i18n/`, câu từ máy chủ ở `shared/serverMessages.ts`, dùng primitive trong `components/ui` (Badge chỉ có tone neutral, primary, warning, danger), giữ nguyên key localStorage và shape cloud payload, mọi call qua tRPC.
2. Kiểm tra: `pnpm check` (tsc), vitest cho phần đã sửa cộng `server/flatUi.test.ts`, `client/src/lib/i18n`. Muốn chạy test có bộ giải thì `pnpm build:solver` trước.
3. PR nháp (draft), mô tả Before / After / How bằng tiếng Việt. CI ở GitHub Actions (check-test-build, Rust, WASM). Xanh thì bỏ nháp rồi squash merge.
4. Railway tự deploy khi `main` đổi (dịch vụ web trong project cfop_solver_web). Sau merge xem deploy SUCCESS và log lỗi/cảnh báo sau giờ deploy.
5. Nhiều đợt mở cùng lúc hay đụng nhau ở `client/src/lib/i18n/history.ts` và `client/src/pages/History.tsx`; merge `main` vào nhánh, giữ cả hai phía.

## Ảnh chụp

Nhánh tạm `tmp/roundN-shots` có `.github/workflows/tmp-shots.yml` và `tmp-shots/shots.mjs` (Playwright, dữ liệu giả, mock tRPC, chụp bản mới rồi bản `main` cũ, commit ảnh vào `shots/`). Lấy nhánh shots gần nhất (`tmp/round26-shots`), đổi tên nhánh trong workflow, chép `client server shared` của nhánh tính năng vào, sửa các lệnh `shot(...)` ở cuối script rồi push. Ô tìm ở Kết quả trên điện thoại nằm trong ngăn bộ lọc, script phải mở ngăn đó trước khi gõ. Chủ repo tự xoá các nhánh `tmp/*`.

## Chưa kiểm được

- Đồng bộ nén (gzip) cho lịch sử lớn chưa thấy chạy thật từ trình duyệt của chủ repo; khi họ đồng bộ, xem log http `cloudState.save` có lỗi 400/413 không.
- Lượt đã mất khi còn giới hạn 500 không khôi phục được.
- Bản Android cũ còn gọi tên miền cũ, cần build lại.

## Ý tưởng cho đợt sau

- Bấm giờ: dòng "Dưới X là PB" xuống hai dòng trên điện thoại với thời gian dài (6x6, 7x7), làm gọn lại.
- Kết quả: cột ao5, ao12 trong file CSV xuất ra.
- Kết quả: đổi phạt +2/DNF cho nhiều lượt đã chọn.
- Hồ sơ và Trang chủ: số liệu đang chỉ tính 3x3, cân nhắc chọn loại Rubik.
