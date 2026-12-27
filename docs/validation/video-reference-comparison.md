# Đối chiếu lời giải video với bộ giải tham khảo (C3)

Chỉ có trong luồng **Kết quả → chi tiết lượt 3×3 → Đối chiếu video** (lượt Timer có scramble độc lập, nguồn hợp lệ, không hình phạt, không phiên luyện). Trang Video độc lập có thể suy ra scramble bằng nghịch đảo của chuỗi đã đọc nên không dùng làm đầu vào đối chiếu độc lập. Không thay đổi lịch sử/Timer/PB/Coach, không lưu video, không tải video lên máy chủ, không ghi kết quả xem thử vào bản nháp.

1. Chọn file cục bộ, xác định hướng cầm bắt đầu rõ ràng và kiểm tra/tự sửa từng ký hiệu. Chuỗi phải giải được scramble Timer theo hướng đã chọn. Điều đó **không** chứng minh clip đúng lượt hay engine nhận diện chính xác.
2. Xác nhận đã đối chiếu đúng clip, hướng cầm và toàn bộ nước với nguồn thực. Xác nhận chỉ cho bản xem đang mở, mất khi đổi nguồn/hướng, sửa chuỗi (kể cả thời điểm), bỏ qua lượt hoặc tải lại; tua video không làm đổi bản dựng. Lượt Timer được kiểm tra lại đúng bản ghi trước và sau khi gọi bộ giải. Mất hoặc thay đổi bản ghi sẽ hủy/xóa kết quả cũ.
3. Bấm **Tạo lời giải tham khảo**: dùng solver WASM hiện có, mở worker riêng chỉ khi bấm, cấu hình CFOP Cross + F2L + OLL/PLL và ngân sách sẵn có (timeout client, thời gian/nodes Rust). Có nút hủy; request bị hủy hoặc hết hạn sẽ dừng worker của riêng phần xem thử; kết quả đến muộn sau chỉnh sửa/thoát không được hiện. Không gọi solver toàn cục, không hủy phiên solver ở chức năng khác, không warm up lúc mở trang.

## Cùng trạng thái vật lý, cùng quy ước đếm

Lấy scramble Timer rồi áp hướng cầm đã xác nhận. Đổi **nhãn màu** của sáu tâm sang URFDLB để WASM nhận đầu vào chuẩn, không xoay lại vị trí sticker; màu đang ở đáy lúc bắt đầu là Cross tham khảo D. Chuỗi bản dựng và chuỗi ký hiệu từng phase do solver trả về đều chạy lại từ trạng thái này. Kiểm tra trạng thái đầu worker, chạy lại mọi ký hiệu với phép hoán vị khối và đối chiếu trạng thái cuối, không tin cờ "valid" hoặc số nước ghi sẵn. Chuỗi viết từ reference là token phase thô, không dùng algorithm rút gọn; dùng cùng quy ước ETM/STM của C1 (wide/slice/nửa vòng mỗi ký hiệu 1, x/y/z 1 ETM/0 STM, không gộp hoặc triệt tiêu).

### Mốc trạng thái khách quan, không phải thời gian giai đoạn thực tế

Dùng phép quy đổi về tâm cố định chỉ để kiểm điều kiện trạng thái, **không** dùng số nước sau quy đổi làm ETM/STM. Cứ mỗi ký hiệu gốc (wide/slice có thể gồm nhiều phép thành phần, xoay khối có thể không đổi trạng thái tâm cố định) mới kiểm một lần; không kiểm trạng thái trung gian nhân tạo. Cả hai chuỗi dùng cùng màu đáy được chọn lúc đầu và các vị trí sticker giống nhau:

- Cross: đủ bốn cạnh Cross đúng vị trí/hướng.
- F2L: Cross đúng và đủ bốn cặp F2L đúng.
- OLL: đủ F2L đúng và toàn mặt đối diện có hướng màu đúng.
- Giải xong: toàn khối đã giải (tâm cố định).

Mỗi số là **chỉ số ký hiệu tích lũy đầu tiên** đạt điều kiện lồng nhau, 0 nếu đã đạt từ trạng thái đầu. Nếu điều kiện tạm mất khi thực hiện thuật toán tiếp theo, bảng đánh dấu **Tạm mất sau đó**. Đây không phải mốc kết thúc giai đoạn thực, không phải phán đoán người giải dùng CFOP hay lựa chọn màu Cross. Không lấy mốc thời gian của video áp sang lời giải sinh bởi solver, không tính tốc độ/skill hoặc gợi ý điểm yếu từ so sánh này. Chỉ đối chiếu hai chuỗi hợp lệ và các mốc trạng thái có thể kiểm lại.

Độ chính xác nhận diện thực tế vẫn cần dữ liệu video thực có nhãn độc lập (quy trình `video-ground-truth.md`). Mọi test nhập chuỗi và chạy WASM chỉ chứng minh cơ chế so sánh, **không** chứng minh clip đúng lượt, video/phase/timestamp đã xác minh độc lập.
