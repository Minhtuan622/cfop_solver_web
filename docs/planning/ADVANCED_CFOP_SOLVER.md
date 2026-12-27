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

## So sánh chuỗi nước của người chơi

Mở **So sánh lời giải của bạn** ngay bên dưới Làm theo. Nhập chuỗi nước đầy đủ
theo cách cầm đã hiển thị ở đầu lời giải (không lặp lại phép xoay chuẩn bị).
Bộ kiểm tra chấp nhận từng ký hiệu face/wide/slice/rotation cách nhau bằng
khoảng trắng, tối đa 512 nước và 4.096 ký tự, không mở rộng macro/chú thích.
Cả phương án bộ giải đang chọn và chuỗi nhập được phát lại độc lập từ cùng
trạng thái đầu; chỉ so sánh khi cả hai thực sự giải xong khối. Không lấy trạng
thái ở con trỏ đang chạy, không ghi lịch sử, không gửi lên server.

Ngoài số nước và xoay toàn khối, bảng ghi chỉ số ký hiệu tích lũy khi lần đầu
quan sát được Cross theo màu đã chọn, đủ F2L, hướng tầng cuối và khối đã giải.
Màu tâm hiện thời tại từng trạng thái được dùng để xử lý cả wide, slice và
xoay khối; mốc từng đạt nhưng bị mất lại được đánh dấu. Đây là mốc quan sát,
không suy diễn real-time splits hoặc khẳng định người chơi thực sự dùng CFOP.
Đổi phương án bộ giải làm mất hiệu lực kết quả so sánh cũ; giữ bản nháp chuỗi
nước để người chơi tự kiểm tra lại.

## Viết lại ký hiệu bỏ xoay cả khối

Từ màn Làm theo, bấm **Kiểm tra và bỏ ký hiệu x/y/z** đối với phương án đang
chọn. Phép đổi khung ký hiệu tích lũy các phép xoay cả khối, đổi mỗi nước
face/wide/slice theo khung đó bằng hoán vị sticker tương đương. Không rút gọn
chuỗi nước khác; số ký hiệu xoay tầng được giữ nguyên, chỉ bỏ ký hiệu x/y/z.
Cả chuỗi gốc và chuỗi viết lại được phát lại từ cùng khối và cách cầm đầu,
phải giải xong; toàn bộ 54 sticker gắn định danh riêng còn được đối chiếu
sau khi áp phép xoay cuối tích lũy. Vì vậy hướng cầm cuối có thể khác dù khối
đã giải. Hiển thị rõ phép xoay thêm nếu muốn khớp hướng cuối của chuỗi gốc;
nút sao chép chỉ sao chép chuỗi viết lại, không tự thêm phép xoay cuối.

Đây là phân tích ký hiệu, không phải khẳng định giảm xoay khối thực tế, regrip,
fingertrick, TPS hay tối ưu thời gian giải. Không thay lời giải đang phát,
không thay link chia sẻ, không lưu lịch sử. Kiểm tra cục bộ khi người dùng
bấm, tối đa 512 ký hiệu và 4.096 ký tự; không có worker hay tác vụ chạy nền.

## Việc còn lại

| Nội dung | Trạng thái / điều kiện nghiệm thu |
|---|---|
| Nhiều phương án cùng trạng thái | Bước đầu: hai kết quả thật theo hai yêu cầu opening; cần nhiều nghiệm khác biệt trong cùng opening và xếp hạng theo chỉ số đã định nghĩa, không tăng giới hạn mặc định. |
| Cross/XCross | Bộ giải và kiểm chứng direct search đã có; UI so sánh mở đầu, tổng nước, xoay khối và fallback. Cần thêm tùy chọn so sánh các mức sâu hơn theo lựa chọn người dùng. |
| Fingertrick/regrip/rotation | Đếm rotation và ký hiệu nước, có phép viết lại bỏ x/y/z tương đương sticker và công khai phép xoay cuối còn lại. Fingertrick/regrip thực tế cần mô hình tư thế tay/độ thuận tay được kiểm chứng. Không suy ra điểm độ khó hoặc thời gian chỉ từ chuỗi nước. |
| Theo trình độ / so sánh nghiệm người dùng | Đã nhập và kiểm chứng chuỗi từ cùng trạng thái/cách cầm; so sánh nước, xoay khối, mốc quan sát chính xác. Cần thêm hướng dẫn lựa chọn phương án theo trình độ trên dữ liệu luyện tập đã đo; không tuyên bố nhanh hơn khi chưa đo. |
| Pseudo F2L / Multislotting / Keyhole | Có ví dụ Keyhole và Pseudo F2L hai slot kiểm chứng sticker tại từng mốc. Cần thuật toán và fixture cho tìm kiếm tổng quát, kiểm chứng phase predicate, phân biệt cặp tạm và cặp hoàn chỉnh; không gắn nhãn kỹ thuật khi engine không chứng minh. |
| Rust/WASM benchmark | Có benchmark, giới hạn node/thời gian và CI sẵn. Giữ bài đo hiện tại; bổ sung mẫu phân bố distinct candidates nếu phát triển nhiều nghiệm cùng opening. |

Thử nghiệm giao diện: dùng cùng một scramble, từ Làm theo tìm phương án trong
một thao tác; kiểm tra yêu cầu/đạt, hủy được, chọn làm theo phương án khác rồi
quay về gốc. Trên điện thoại, máy tính bảng và desktop không tràn ngang, vùng
chạm ít nhất 44px. Không yêu cầu đăng nhập hay kết nối server để tính phương án.
