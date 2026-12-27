# Solver chuyên sâu: lộ trình kiểm chứng

## Phạm vi bước đầu

Từ màn **Làm theo** của bộ giải 3×3 CFOP, phần **So sánh lời giải CFOP** cho
phép tìm thêm đúng một phương án bằng worker WASM hiện tại (Cross → XCross;
yêu cầu mở đầu khác → Cross). Không tự động chạy thêm lượt giải. Giữ nguyên
trạng thái đầu, màu Cross, tùy chọn slot, tầng cuối và giới hạn tìm kiếm của lượt
gốc. Hiển thị cả opening yêu cầu và opening thực sự đạt được, kể cả fallback.

Chuỗi thực thi của cả lời giải gốc và phương án khác được phát lại độc lập bằng
mô hình sticker của trình duyệt: từng nước, trạng thái trace, biên phase và trạng
thái cuối phải khớp. Chỉ khi khối đã giải hoàn toàn mới cho chọn làm theo phương
án khác; nếu cùng chuỗi nước thì nói rõ không tìm được chuỗi khác trong giới hạn
hiện tại. Chọn phương án chỉ thay lời giải đang phát lại (đặt con trỏ về đầu);
vẫn có thể quay về phương án gốc. Nút sao chép dùng phương án đang chọn;
link chia sẻ giữ cùng trạng thái đầu, không mã hóa phương án của bộ giải.
Đổi scramble sẽ bỏ kết quả cũ để không chia sẻ nhầm. Không ghi dữ liệu mới lên server.

Số nước ở đây đếm ký hiệu thực thi, nước 180° tính một, xoay cả khối x/y/z
đếm riêng, chưa tính xoay trước. Đây không phải điểm fingertrick, dự báo tốc độ
hay cam kết tìm phương án tối ưu toàn cục.

## Việc còn lại

| Nội dung | Trạng thái / điều kiện nghiệm thu |
|---|---|
| Nhiều phương án cùng trạng thái | Bước đầu: hai kết quả thật theo hai yêu cầu opening; cần nhiều nghiệm khác biệt trong cùng opening và xếp hạng theo chỉ số đã định nghĩa, không tăng giới hạn mặc định. |
| Cross/XCross | Bộ giải và kiểm chứng direct search đã có; UI so sánh mở đầu, tổng nước, xoay khối và fallback. Cần thêm tùy chọn so sánh các mức sâu hơn theo lựa chọn người dùng. |
| Fingertrick/regrip/rotation | Đếm rotation và nước theo ký hiệu; fingertrick/regrip cần mô hình tư thế tay/độ thuận tay được kiểm chứng. Không suy ra điểm độ khó hoặc thời gian chỉ từ chuỗi nước. |
| Theo trình độ / so sánh nghiệm người dùng | Cần luồng nhập công thức người dùng, chuẩn hóa hướng cầm, kiểm tra cùng trạng thái, so sánh phase/metric thực; không tuyên bố nhanh hơn khi chưa đo. |
| Pseudo F2L / Multislotting / Keyhole | Cần thuật toán và fixture kiểm chứng phase predicate, phân biệt cặp tạm và cặp hoàn chỉnh, kiểm tra replay; không gắn nhãn kỹ thuật khi engine không chứng minh. |
| Rust/WASM benchmark | Có benchmark, giới hạn node/thời gian và CI sẵn. Giữ bài đo hiện tại; bổ sung mẫu phân bố distinct candidates nếu phát triển nhiều nghiệm cùng opening. |

Thử nghiệm giao diện: dùng cùng một scramble, từ Làm theo tìm phương án trong
một thao tác; kiểm tra yêu cầu/đạt, hủy được, chọn làm theo phương án khác rồi
quay về gốc. Trên điện thoại, máy tính bảng và desktop không tràn ngang, vùng
chạm ít nhất 44px. Không yêu cầu đăng nhập hay kết nối server để tính phương án.
