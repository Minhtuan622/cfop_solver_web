# Nhật ký thay đổi

Danh sách các đợt làm tính năng cho CFOP Solver Studio, mới nhất ở dưới. Mỗi dòng là một thay đổi người dùng thấy được, kèm số PR.
Khi làm đợt mới, thêm các dòng của đợt đó vào cuối file này ngay trong PR của đợt (theo yêu cầu của chủ repo).

## Đợt 1 (#362, 21/12/2026)
- Sửa lỗi Thử thách ngày báo lỗi khi nộp thời gian có mili giây lẻ (cả phòng thi, thử thách OH của nhóm và bài đăng lượt giải).
- Bảng xếp hạng Thử thách ngày có thêm phạm vi Bạn bè (ngày và tuần), mỗi dòng có ảnh đại diện, bấm vào mở hồ sơ.

## Đợt 2 (#363, 21/12)
- Thông báo khi bạn bè vượt thời gian của mình ở Thử thách ngày (tắt được trong cài đặt thông báo).
- Nút "Đăng lên Cộng đồng" sau khi nộp Thử thách ngày.
- Biểu đồ 14 ngày gần nhất của Thử thách ngày, kèm tốt nhất và trung bình.

## Đợt 3 (#364, 21/12)
- Trang cá nhân gộp vào Hồ sơ: mở tên của mình ở bất cứ đâu là về Hồ sơ.
- Hồ sơ có số người theo dõi, đang theo dõi, bạn bè và mục Hoạt động (bài viết, ô đăng bài).
- Khối "Thành tích trên CFOP Solver Studio": chuỗi Thử thách ngày và kỷ lục single, ao5 trên web.

## Đợt 4 (#365, 21/12)
- Bảng Thử thách ngày có tab Nhóm; trang nhóm có thẻ Thử thách ngày của nhóm.

## Đợt 5 (#367, 21/12)
- Thử thách ngày: xem lại 7 ngày trước (luyện lại scramble, không tính điểm), đồng hồ đếm ngược tới thử thách mới.
- Kết quả: lịch luyện tập 26 tuần kèm chuỗi ngày hiện tại và dài nhất.

## Đợt 6 (#368, 21/12)
- Kết quả: thẻ Hành trình kỷ lục (single và ao5 theo thời gian) và thẻ Khung giờ luyện.
- Chạm ô lịch luyện tập để xem số lượt của ngày đó (điện thoại).

## Đợt 7 (#369, 21/12)
- Bấm giờ: dòng "Dưới X là PB" dưới Ao5 khi lượt kế còn phá được kỷ lục ao5.

## Đợt 8 (#370, 22/12)
- Bấm giờ: mốc phá kỷ lục cho cả Ao12.
- Kết quả: chạm ô lịch rồi "Xem các lượt" để lọc danh sách theo ngày đó.

## Đợt 9 (#371, 22/12)
- Thử thách ngày: ghim dòng của mình khi nằm ngoài top; so với lần chơi trước sau khi nộp.

## Đợt 10 (#372, 22/12)
- Bấm giờ trên máy tính: phím tắt Alt+1, Alt+2, Alt+3 (OK, +2, DNF) và Alt+Z (xoá) cho lượt vừa giải.
- Kết quả: thẻ tuần này so với tuần trước.

## Giới hạn lượt giải (#373, 22/12)
- Lịch sử giải giữ tới 10.000 lượt thay vì 500, trên máy, khi đồng bộ và trên máy chủ.
- Đồng bộ nén dữ liệu lớn trước khi gửi; tự lưu cách nhau ít nhất 15 giây và lưu ngay khi rời trang.
- Báo khi bộ nhớ trình duyệt đầy và phải bỏ lượt cũ nhất.

## Đợt 11 (#374, 22/12)
- Thử thách ngày: dòng cho biết bao nhiêu bạn bè đã giải hôm nay và ai nhanh nhất.
- Bấm giờ: chúc mừng ở lượt thứ 100, 500, 1.000… tới 10.000.
- Lịch luyện tập ghi ngày tập nhiều nhất.

## Đợt 12 (#375, 22/12)
- Kết quả: lọc theo khoảng thời gian (7, 30, 90 ngày, 1 năm); xuất CSV theo bộ lọc.
- Thử thách ngày: hạng của mình trong bạn bè.

## Đợt 13 (#376, 22/12)
- Kết quả: so tháng này với tháng trước (thẻ có hai tab Tuần, Tháng).

## Đợt 14 (#377, 22/12)
- Kết quả: gõ <10, <=12.5, >20 trong ô tìm để lọc theo thời gian.

## Đợt 15 (#378, 22/12)
- Kết quả: thẻ tỉ lệ sub-X (100 lượt gần nhất so với 100 lượt trước).

## Đợt 16 (#379, 22/12)
- Nhãn PB và PB ao5 trong danh sách lượt giải ở Kết quả và Bấm giờ.

## Đợt 17 (#380, 22/12)
- Hồ sơ: số lượt giải trên tài khoản và trên máy này.

## Đợt 18 (#381, 22/12)
- Kết quả: gõ pb, dnf hoặc +2 trong ô tìm để lọc nhanh.

## Đợt 19 (#382, 22/12)
- Nhãn PB ao12.
- Nhắc xuất JSON khi máy đã lưu từ 9.000 lượt.

## Đợt 20 (#383, 22/12)
- Bấm giờ: 6x6, 7x7 và BLD hiện Mo3 thay cho Ao12.

## Đợt 21 (#384, 22/12)
- Nút Hoàn tác sau khi xoá lượt giải ở Bấm giờ và Kết quả.

## Đợt 22 (#385, 22/12)
- Bấm giờ: mục tiêu số lượt mỗi ngày (25, 50, 100, 200) kèm thanh tiến độ và lời chúc khi đủ.

## Đợt 23 (#386, 22/12)
- Kết quả: chi tiết lượt giải hiện Ao5 và Ao12 lúc đó.

## Đợt 24 (#387, 22/12)
- Kết quả: khi có nhiều loại Rubik, số liệu chỉ tính cho loại có nhiều lượt nhất (không trộn 6x6 với 3x3), có dòng ghi rõ đang tính cho loại nào.
- Ngày có nhiều loại Rubik trong danh sách chỉ hiện số lượt, không hiện "tốt nhất" trộn chung.

## Đợt 25 (#388, 22/12)
- Kết quả: gõ nhiều từ khoá cùng lúc trong ô tìm, ví dụ "oh <15 pb" hay "6x6 dnf"; tên loại Rubik (oh, 3bld, 6x6…) cũng là từ khoá.
- Phím / trên máy tính để nhảy vào ô tìm.

## Đợt 26 (#389, 22/12)
- Bấm giờ: thanh mục tiêu "Hôm nay 12/50" ngay dưới dải lượt gần đây, trên cả điện thoại.

## Đợt 27 (#390, 22/12)
- Kết quả: chọn nhiều lượt rồi gắn tag cho tất cả cùng lúc.

## Sửa lỗi sau đợt 27 (#392, 22/12)
- Bấm Hoàn tác sau khi đã chuyển sang trang khác giờ hiện lại lượt vừa khôi phục ngay trên trang đang mở.
- Lời chúc đủ mục tiêu ngày không còn hiện nhầm ở lượt đầu tiên sau nửa đêm khi trang mở từ hôm trước.
- Gắn tag nhiều lượt: thông báo chỉ đếm các lượt thật sự được gắn, báo riêng số lượt đã có tag đó hoặc đủ 12 tag.

## Đợt 28 (#393, 22/12)
- Kết quả: chọn nhiều lượt rồi đổi phạt OK, +2 hoặc DNF cho tất cả, có Hoàn tác (+2 không áp vào lượt FMC).
- Kết quả: file CSV xuất ra có thêm cột ao5 và ao12 tại thời điểm của từng lượt.
- Kết quả: file CSV không còn để Excel chạy ghi chú hay tag như công thức.
- Bấm giờ: với thời gian từ 1 phút, dòng mốc kỷ lục gọn thành "PB < X" để không xuống hai dòng trên điện thoại.
- Kết quả trên điện thoại: ô chọn lượt nhỏ gọn lại, nhiều nhãn PB tự xuống dòng thay vì đè lên nút ⋯, hộp gắn tag có lề.
- Kết quả: xoá một lượt đang được chọn thì số "Đã chọn" giảm theo.

## Đợt 29 (#395, 22/12)
- Hồ sơ: chọn loại Rubik để xem số lượt, PB, Ao5 và biểu đồ, không còn chỉ tính 3x3. Mục tiêu Ao5 vẫn chỉ so với 3x3.
- Trang chủ: hiện số liệu của loại đã chọn ở Hồ sơ, chưa giải 3x3 thì hiện loại giải nhiều nhất, có ghi tên loại.

## Đợt 33 (#398, 22/12)
- Kết quả: chuyển các lượt đã chọn sang một phiên, có Hoàn tác.
- Kết quả: đang chọn lượt nào thì Xuất CSV chỉ xuất các lượt đó.
- Kết quả: nút Sao chép trong chi tiết lượt giải, chép thời gian kèm scramble.

## Đợt 30 (#397, 22/12)
- Bấm giờ: 3BLD, 4BLD, 5BLD và Multi-BLD không còn đếm 15 giây quan sát (đúng luật WCA).
- Cài đặt Bấm giờ: tắt được quan sát 15 giây cho các nội dung còn lại.
- Cài đặt Bấm giờ: chọn giữ tay 0,3 hoặc 0,55 giây rồi thả mới chạy, giữ chưa đủ thì màn hình đỏ và không chạy.
- Đang giải thì bấm phím nào cũng dừng đồng hồ (Esc vẫn là DNF).
- Chi tiết Ao5, Ao12, Mo3: nút chép cả average kèm scramble, lượt bị loại nằm trong ngoặc.
- Chi tiết thành tích không còn hiện số lượt lặp hai lần ("5 5 lượt").

## Đợt 34 (#397, 22/12)
- Bấm giờ: trong Tùy chọn có nút quay lại scramble trước và ô nhập scramble của riêng bạn.
- Phân tích: Ao5, Ao12, Ao50, Ao100 ghi thêm kỷ lục tốt nhất, ô số lượt ghi thêm thời gian trung bình.
- Phân tích trên máy tính không còn bị ép cột làm mất số (ví dụ "00:12" thay vì "00:12.00").

## Đợt 38 (#397, 22/12)
- Bấm giờ: trong Tùy chọn có ô nhập tay thời gian (bấm bằng Stackmat hay đồng hồ ngoài), gõ được 12.34, 1234, 1:02.34 hoặc DNF.
- Chi tiết Ao5, Ao12 cho biết sau lượt kế average sẽ nằm trong khoảng nào.

## Đợt 46 (#397, 22/12)
- Bấm giờ: đang mở hộp chi tiết hay bảng Tùy chọn thì phím cách, Enter không còn khởi động đồng hồ ở phía sau.
- Nút "COPY" trong Tùy chọn đổi thành "Chép scramble" và báo khi đã chép.
- Chép scramble chạy được cả trong trình duyệt của Zalo, Facebook.
