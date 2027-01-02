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

## Đợt chạy vừa gói Free (27/12, #623)
- Web và cơ sở dữ liệu tốn ít RAM và ổ đĩa hơn: việc nhập bản export WCA chuyển sang GitHub Actions, dữ liệu xếp hạng và lịch sử đồng bộ được lưu nén.
- Xếp hạng và giải năm từ WCA vẫn tự cập nhật trên gói Free (trước đó sẽ đứng yên).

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

## Đợt 30 (#397, 22/12)
- Bấm giờ: 3BLD, 4BLD, 5BLD và Multi-BLD không còn đếm 15 giây quan sát (đúng luật WCA).
- Cài đặt Bấm giờ: tắt được quan sát 15 giây cho các nội dung còn lại.
- Cài đặt Bấm giờ: chọn giữ tay 0,3 hoặc 0,55 giây rồi thả mới chạy, giữ chưa đủ thì màn hình đỏ và không chạy.
- Đang giải thì bấm phím nào cũng dừng đồng hồ (Esc vẫn là DNF).
- Chi tiết Ao5, Ao12, Mo3: nút chép cả average kèm scramble, lượt bị loại nằm trong ngoặc.
- Chi tiết thành tích không còn hiện số lượt lặp hai lần ("5 5 lượt").

## Đợt 31 (#396, 22/12)
- Ôn case: nút chấm ghi rõ bao lâu nữa đến hạn ôn lại.
- Ôn case trên máy tính: phím 1–4 để chấm, H xem công thức, N đổi case.
- Ôn case: chấm nhầm thì bấm Hoàn tác.
- Lộ trình học: bài kiểm tra ký hiệu liệt kê lại các nước đã trả lời sai.

## Đợt 32 (#394, 22/12)
- Thử thách ngày: nội dung đã giải hôm nay có dấu ✓, kèm dòng "đã giải mấy/13 nội dung".
- Thử thách ngày: lượt chưa nộp được giữ lại khi đổi nội dung hay tải lại trang (trước đây mất và giải lại được).
- Thử thách ngày: nút "Chép kết quả" để gửi thời gian kèm scramble cho bạn bè.
- Phòng thi: giải xong được chọn OK, +2 hoặc DNF rồi mới nộp (trước đây nộp ngay); nếu scramble mới mở trước khi bấm nộp thì lượt đó tự được nộp.
- Phòng thi: nộp xong thấy tên những người còn chưa nộp.
- Phòng thi: nút "Chép bảng điểm".

## Đợt 33 (#398, 22/12)
- Kết quả: chuyển các lượt đã chọn sang một phiên, có Hoàn tác.
- Kết quả: đang chọn lượt nào thì Xuất CSV chỉ xuất các lượt đó.
- Kết quả: nút Sao chép trong chi tiết lượt giải, chép thời gian kèm scramble.

## Đợt 34 (#397, 22/12)
- Bấm giờ: trong Tùy chọn có nút quay lại scramble trước và ô nhập scramble của riêng bạn.
- Phân tích: Ao5, Ao12, Ao50, Ao100 ghi thêm kỷ lục tốt nhất, ô số lượt ghi thêm thời gian trung bình.
- Phân tích trên máy tính không còn bị ép cột làm mất số (ví dụ "00:12" thay vì "00:12.00").

## Đợt 35 (#403, 22/12)
- Ôn case: dưới tên case hiện số lần đã ôn, thời gian trung bình và số lần quên.
- Lộ trình học: mốc qua chặng đo bằng thời gian hiện luôn Ao5 hoặc thời gian tốt nhất hiện tại.
- Lộ trình học: đánh dấu học xong thì tự mở bài kế tiếp.
- Bài kiểm tra ký hiệu: trả lời bằng phím 1–4.

## Đợt 36 (#394, 22/12)
- Thử thách ngày: mở lại đúng nội dung bạn chọn lần trước, không luôn về 3x3.
- Phòng thi: form tạo phòng nhớ nội dung, thể thức và số người lần trước.
- Phòng thi: dán cả link mời vào ô mã phòng cũng được.
- Phòng thi: phòng kết thúc hiện bảng kết quả chung cuộc ngay giữa trang (trên điện thoại không còn phải mở ngăn bảng điểm).

## Đợt 37 (#404, 22/12)
- Kết quả: chọn từ hai lượt cùng loại Rubik thì hiện trung bình và lượt tốt nhất của chúng.
- Kết quả: giữ Shift bấm ô chọn thứ hai để chọn cả dải.
- Hồ sơ: bảng PB từng loại Rubik, bấm vào một loại để xem số liệu loại đó.

## Đợt 38 (#397, 22/12)
- Bấm giờ: trong Tùy chọn có ô nhập tay thời gian (bấm bằng Stackmat hay đồng hồ ngoài), gõ được 12.34, 1234, 1:02.34 hoặc DNF.
- Chi tiết Ao5, Ao12 cho biết sau lượt kế average sẽ nằm trong khoảng nào.

## Đợt 39 (#403, 22/12)
- Ôn case: chọn số case muốn ôn mỗi ngày ngay ở Lịch ôn và trong menu ⋯ khi luyện, cho từng bộ.
- Lịch ôn: bấm vào một ngày để xem case nào đến hạn, bấm tên để mở luôn.
- Ôn case: nhớ kiểu xem 2D hay 3D.

## Đợt 40 (#394, 22/12)
- Thử thách ngày và Phòng thi: trên máy tính bấm phím 1, 2, 3 để chọn OK, +2, DNF cho lượt vừa giải.
- Thử thách ngày: bảng xếp hạng ngày cho biết bạn cách người đứng đầu bao nhiêu giây.
- Phòng thi: phòng chưa bắt đầu có nút "Gửi link mời".

## Đợt 41 (#404, 22/12)
- Kết quả: sao chép các lượt đã chọn thành danh sách chữ kèm trung bình để dán cho bạn bè.
- Trang chủ: hiện số lượt hôm nay, kèm mục tiêu ngày nếu đã đặt.
- Hồ sơ: dưới bảng PB có tổng số lượt và tổng thời gian giải.

## Đợt 43 (#403, 22/12)
- Lộ trình học: chọn tốc độ quay chậm, vừa hoặc nhanh cho khối 3D minh hoạ.
- Ôn case: khi xem công thức có nút Sao chép.
- Bài kiểm tra ký hiệu: làm lại riêng các câu đã sai.

## Đợt 44 (#394, 22/12)
- Phòng thi MBLD: tải lại trang không còn mất lượt đang chờ nhập số khối (trước đây mất và giải lại được).
- Phòng thi: nhấn Enter để gửi tin trong chat, Shift+Enter để xuống dòng.
- Sảnh Thi đấu: danh sách "phòng của bạn" chỉ hiện phòng đang thi và 5 phòng gần nhất, bấm để xem hết.

## Đợt 45 (#404, 22/12)
- Kết quả: chi tiết lượt giải cho biết chậm hơn PB bao nhiêu, hoặc đó chính là PB.
- Kết quả: bấm Esc để bỏ chọn các lượt đang chọn.
- Hồ sơ: bảng PB từng loại Rubik ghi ngày lập PB.

## Đợt 46 (#397, 22/12)
- Bấm giờ: đang mở hộp chi tiết hay bảng Tùy chọn thì phím cách, Enter không còn khởi động đồng hồ ở phía sau.
- Nút "COPY" trong Tùy chọn đổi thành "Chép scramble" và báo khi đã chép.
- Chép scramble chạy được cả trong trình duyệt của Zalo, Facebook.

## Đợt 47 (#403, 22/12)
- Ôn case: đếm chuỗi ngày ôn liên tiếp, hiện ở trang Luyện và Lịch ôn.
- Luyện hôm nay: thoát buổi luyện thì có dòng tổng kết số case, số case nhớ và thời gian trung bình.

## Đợt 48 (#394, 22/12)
- Phòng thi: nộp xong thấy ngay thời gian lượt này của những người đã nộp, nhanh xếp trước.
- Thử thách ngày: giải xong có nút "Luyện lại scramble này".
- Thử thách ngày: bảng ngày cho biết bạn nhanh hơn bao nhiêu phần trăm người đã giải (khi có từ 4 người).

## Đợt 49 (#404, 22/12)
- Hồ sơ: bảng PB không còn lấy nhầm số nước FMC hay kết quả nhiều khối làm thời gian, và ngày PB là lần lập đầu tiên.
- Kết quả: không còn hiện "Chậm hơn PB 0.00".
- Kết quả: sau khi bỏ chọn hết, giữ Shift không còn chọn nhầm cả dải cũ.
- Trang chủ: thời gian dài thì số liệu xếp hai hàng gọn trên điện thoại.
- Điện thoại rất hẹp: thanh điều hướng dưới không còn bị cắt mất mục "Thêm".

## Đợt 50 (#406, 22/12)
- Bấm giờ: lượt giải lưu đúng scramble đang có lúc bắt đầu, kể cả khi scramble kế về giữa chừng; mở trang với 4x4, Megaminx hay chế độ luyện case không còn hiện nhầm scramble 3x3.
- Multi-BLD: ô tốt nhất hiện số điểm thay vì 00.00; đổi số khối khi đang chờ lưu không làm nút Lưu mất tác dụng.
- Sửa lượt: chỉ thêm ghi chú không còn làm đổi thời gian; sửa lời giải FMC thì PB và trung bình tính theo số nước mới.
- Đang luyện case mà đổi giữa 3x3 và 3x3 OH thì lượt vẫn vào phiên luyện.
- Smart cube không còn ghi lượt khi đang làm FMC; dùng cùng GAN Timer thì lưu giờ của đồng hồ.
- Đang mở hộp thoại thì Alt+1/2/3, Alt+Z không còn sửa nhầm lượt mới nhất.
- Tùy chọn của trang Bấm giờ gọn hơn: nút đọc và "Scramble trước" chung một hàng, phần thiết bị chỉ còn một câu khi trình duyệt không hỗ trợ, điện thoại không còn mục "Phím tắt" trống.
- Máy tính: nút quản lý phiên chuyển vào Tùy chọn, bớt một nút cạnh ô chọn phiên.
- Bảng chi tiết Ao5: hiện 5 thời gian gọn một màn hình, bấm vào lượt nào mới mở hình khối và scramble; nút chép, xuất ảnh có chữ rõ ràng.
- Bảng Phân tích: bỏ tiêu đề lặp, PB và Ao5, Ao12 nằm trên cùng.
- Điện thoại: đã có từ 5 lượt thì không còn dòng hướng dẫn chạm giữ.

## Đợt 51 (#403, 22/12)
- Thư viện công thức: bỏ dòng liệt kê số case, hai nút nhập và xuất tiến độ chuyển vào menu ⋯ trên thẻ case.
- Ôn case: ô bấm giờ thấp và gọn hơn, dừng giờ xong tự cuộn tới nút chấm mức nhớ.
- Ôn case: scramble chỉ còn một dòng, sao chép, mở trong Timer và AUF nằm trong menu ⋯.
- Lịch ôn trên điện thoại: hết lặp tiêu đề.
- Bài ký hiệu: khối 3D nằm trên các nút ký hiệu.

## Đợt 52 (#405, 22/12)
- Phòng thi: đang ở tab khác mà chủ phòng mở lượt mới thì tiêu đề tab báo "Lượt mới".
- Thử thách ngày: báo khi lượt hôm nay là thời gian Daily tốt nhất của bạn ở nội dung đó.
- Phòng thi BLD: bỏ giờ quan sát theo đúng luật thi.

## Đợt 53 (#408, 22/12)
- Kết quả: trên điện thoại, danh sách lượt giải nằm trên cùng.
- Kết quả: bộ lọc trên máy tính gọn một hàng, các nút thao tác chỉ hiện khi đã chọn lượt, ô xu hướng trống thì ẩn.
- Hồ sơ: khung liên kết WCA trên điện thoại gọn một dòng.
- Trang chủ: bỏ câu mô tả không đúng với lưới ô.
- Máy tính bảng: nút tin nhắn và thông báo không còn đè lên menu.

## Đợt 55 (#411, 22/12)
- Ảnh case F2L vẽ lại: tô màu cross, các slot đã xong và cặp cần ghép; tầng cuối để xám.
- Sửa công thức F2L 17 FL, 25 BR, 26 BL, 35 BL: công thức cũ làm hỏng cross hoặc slot khác.
- Danh mục: chạm vào thẻ case để xem trước; bỏ chữ "Học trường hợp này" lặp ở từng thẻ.
- Bảng xem trước case gọn lại, nút đóng hiện rõ.
- Danh mục CFOP: tên nhóm ghi kèm F2L, COLL hoặc OLLCP.
- Bài kiểm tra ký hiệu và nút "Đánh dấu đã học" nhìn ra là nút.
- Bài thuật ngữ: chạm vào tên mới mở nghĩa.

## Đợt 56 (#405, 22/12)
- Phòng thi trên điện thoại: khối Rubik nhỏ lại, nút 3D/2D xếp cạnh; bỏ dòng số lượt ghi hai lần và nhãn "0 người xem"; "Thiết bị" chuyển vào Tùy chọn.
- Phòng đã kết thúc: bảng chung cuộc nằm giữa trang kèm nút chép, thanh dưới không còn đếm số người nộp.
- Thử thách ngày: sau khi nộp chỉ còn một dòng phụ và một hàng ba nút.
- Thử thách ngày trên máy tính: chuỗi ngày và biểu đồ nằm dưới khối Rubik, bảng xếp hạng lên ngang tầm mắt.

## Đợt 57 (#409, 22/12)
- Giải Rubik: bấm thẻ phương pháp là sang bước nhập luôn, bỏ nút "Tiếp tục".
- Cài đặt: trên điện thoại và máy tính bảng chọn mục bằng một menu; trên máy tính cột menu gọn hơn và giải thích "Mở đầu" ngắn lại.
- Rubik ảo: bảng phím tắt gập sẵn.

## Đợt 58 (#410, 22/12)
- Bỏ các hàng nút kiểu menu; chế độ, tab và loại Rubik được chọn trong nút Tùy chọn hoặc ô chọn.
- Khung Rubik ảo được thiết kế lại: tiêu đề, số nước và các nút nằm gọn trong một thẻ.

## Đợt 59 (#412, 22/12)

- Trang giải: khối 2D và 3D giờ xoay đúng màu cross đã chọn xuống đáy (trước đó luôn để vàng ở trên dù chọn cross Vàng, Đỏ, Cam...).

## Đợt 60 (#416, 22/12)
- Thử thách ngày trên máy tính: bỏ hàng chuỗi ngày bị lặp ở đầu trang.
- Thử thách ngày: các ô chọn của bảng xếp hạng nằm chung một hàng.
- Bảng xếp hạng: hạng của bạn nằm ngay trong bảng, lịch sử thẳng lề, ô chọn nội dung không còn xuống dòng.
- Ủng hộ trên điện thoại: hai nút "Chép số" và "Tải QR" nằm một hàng.

## Đợt 61 (#417, 22/12)
- Lịch giải WCA trên điện thoại: thẻ giải gọn lại, địa điểm không còn bị cắt.
- Luật & đội ngũ: ô tra luật rộng cả hàng trên điện thoại; mỗi đội ngũ gập lại, bấm mới mở.
- Trang người thi: WCA ID và quốc gia hiện cả trên điện thoại; bỏ biểu tượng người khi không có ảnh.
- So sánh hai người: bỏ khung hướng dẫn lặp lại dưới form.

## Đợt 62 (#418, 22/12)
- Tô màu khối trên điện thoại: nút hoàn tác, làm lại không còn bị cắt mất ở mép phải; ba nút thao tác nằm ở góc trống của hình trải.
- Giải Rubik và BLD: chưa có lời giải thì không còn thẻ "Chưa có lời giải" trống, máy tính đưa khung nhập vào giữa.
- Trang ghi nhớ BLD: "Chia sẻ link" chung hàng với "Chọn phương pháp khác"; nút "Tạo ghi nhớ 3-Style" bỏ viết hoa toàn bộ.
- Danh sách khối đã nhập gần đây ghi "Khối" thay cho "State".

## Đợt 63 (#413, 22/12)
- Khối scramble (Bấm giờ, Phòng thi, Thử thách ngày, bản 2D và 3D) luôn cầm U trắng, F xanh lá, không đổi theo màu cross.
- Sang phần giải mới xoay khối cho màu cross đã chọn xuống đáy, kể cả cross trắng.
- Trang giải: sửa lỗi khối ở bước Làm theo không đúng với các nước hiển thị khi chọn cross khác trắng.

## Đợt 64 (#416, 22/12)

- Phòng đã kết thúc: bỏ dải "Phòng đã hoàn tất" khi đã có bảng kết quả, dòng đầu trang ghi "Đã kết thúc" thay cho số lượt, và nút Đấu lại của chủ phòng hiện ngay đầu trang thay vì nằm trong menu.
- Lịch sử thi đấu của người chơi: bỏ mã phòng và ngày tham gia, gộp kết quả tổng và số vòng thành một dòng; ẩn cột quan sát khi không có số liệu và cột giờ nộp trên điện thoại.
- Hướng dẫn phần Thi đấu có thêm mục Thử thách ngày.
- Báo lỗi: rút ngắn chữ gợi ý để không bị cắt trên điện thoại.

## Đợt 65 (#421, 22/12)
- Trang chủ: chữ phụ trên các ô không còn bị cắt.
- Kết quả trên máy tính bảng: danh sách lượt giải và bộ lọc đứng trước các biểu đồ.
- Hồ sơ: khoảng thời gian của biểu đồ chọn bằng một ô chọn thay cho hàng ba nút.

## Đợt 66 (#418, 22/12)
- Giải Rubik và BLD: chỉ còn một công tắc 3D/2D thay vì hai cái chồng nhau.
- Rubik ảo trên điện thoại: hình hoa văn không còn tràn sang thẻ bên cạnh.
- Rubik ảo giải có giờ: dòng hướng dẫn nằm dưới khối thay vì che giữa khối, điện thoại không còn nhắc phím Space.

## Đợt 67 (#414, 22/12)
- Trang giải: khung Tô màu, quét camera và đọc từ Smart cube đều cầm trắng ở trên, xanh lá ở trước.
- Khối smart cube ở trang Bấm giờ và phần ghi nhớ BLD từ khối tô màu cũng theo đúng cách cầm đó.

## Đợt 68 (#416, 22/12)

- Phòng chưa bắt đầu: đầu trang ghi "Đang chờ" thay cho "lượt 0/5".

## Đợt 69 (#423, 22/12)
- Cài đặt: "Bố cục các trang" chỉ liệt kê trang đã đổi.
- Cài đặt: nút liên kết Google và Facebook thẳng hàng; mục Học tập không còn dính dòng.

## Đợt 70 (#418, 22/12)
- Ghi nhớ BLD trên điện thoại: bấm tạo ghi nhớ xong thì trang tự cuộn tới phần ghi nhớ.
- Khung nhập BLD gọn hơn: dòng buffer còn một hàng, bỏ nút "Đặt lại tùy chọn" không liên quan.

## Đợt 71 (#419, 22/12)
- Điện thoại: Thư viện của Roux, 2×2 và các lane khác chỉ còn một nút Tùy chọn (trước có hai nút giống nhau xếp chồng).
- Lịch ôn không có case nào thì hiện một dòng, bỏ dãy bảy ô số 0.
- Thẻ luyện bỏ dòng "Dừng timer để tự đánh giá"; chữ "hàng đợi" đổi thành "chờ học".
- Ô tìm trong danh mục ghi ngắn "Tìm case" nên không bị cắt chữ.

## Đợt 72 (#421, 22/12)
- Phòng thi: ẩn thẻ Nhật ký kiểm duyệt khi chưa có gì, và khung chat không còn chừa khoảng trống khi chưa có tin nhắn.

## Đợt 73 (#430, 22/12)
- Máy tính bảng và cửa sổ hẹp: các mục trên thanh trên cùng không còn bị nút tin nhắn, thông báo đè lên.

## Đợt 74 (22/12)
- Bấm giờ: ô chọn nội dung không còn gãy "3×3 FMC" thành hai dòng.
- Máy tính bảng dựng dọc: khối xem trước scramble to hơn.
- Điện thoại xoay ngang: trang giải bớt tiêu đề và mô tả để khung nhập lên cao hơn.

## Đợt 75 (#420, 22/12)
- Bài ký hiệu: khối minh hoạ cầm trắng ở trên, xanh lá ở trước đúng như lời bài (trước đó vàng ở trên).
- Khối minh hoạ trong bài học: ba nút tốc độ gộp thành một nút, bấm để đổi Chậm, Vừa, Nhanh.
- Thẻ luyện: nút 3D/2D giống hệt ở các khung xem khối khác.
- Điện thoại: tiêu đề trang Học canh trái như các trang khác; ô chọn bộ công thức đủ rộng, không còn bị cắt chữ.

## Đợt 76 (#421, 22/12)
- Sảnh phòng thi trên máy tính: bảng dẫn đầu tuần nằm dưới thẻ Tạo phòng, lấp khoảng trống và vừa một màn hình.

## Đợt 77 (#434, 22/12)
- Hồ sơ không còn đứng vài giây khi lịch sử có hàng nghìn lượt giải; đọc lịch sử cũng nhanh hơn.
- Kết quả khi chưa có lượt nào: nút chính là "Bấm giờ", nhập file nằm dưới.
- Lịch giải WCA không còn nội dung nhảy khi đang tải, và máy chủ lỗi chỉ hiện một thông báo.
- Trang chủ trên điện thoại: hàng số liệu giữ một dòng.

## Đợt 78 (22/12)
- Bấm giờ: nhập scramble sai ký hiệu thì báo lỗi thay vì dùng luôn chuỗi đó.
- Tô màu: lỗi gọi tên màu ("đúng 9 ô vàng") và hiện đúng tiếng đang chọn.
- Bản tiếng Anh: bớt chữ tiếng Việt lẫn vào và sửa "Streak 1 days".

## Đợt 79 (#422, 22/12)
- Điện thoại xoay ngang: bảng xem trước công thức trong Thư viện hiện lại khối 3D (trước để trống), nút 3D/2D nằm bên cạnh.
- Điện thoại xoay ngang: hình case và khối trong thẻ luyện, bài học nhỏ lại cho vừa màn hình.
- Nền sáng: nút xem lại ở góc khối 3D đã nhìn thấy được (trước là chữ trắng trên nền sáng).

## Đợt 80 (#421, 22/12)
- Câu hỏi thường gặp: mỗi câu gập lại, bấm mới mở câu trả lời; cả danh sách nằm gọn một màn hình điện thoại.

## Đợt 81 (#436, 22/12)
- Biểu đồ kỷ lục ở Kết quả không còn nhận bàn phím khi đã ẩn với trình đọc màn hình.
- Thêm test trình duyệt cho các sửa gần đây ở Kết quả, Lịch giải, Trang chủ và Hướng dẫn.
- Đã thử dựng khung trang Kết quả trước khi đọc 5000 lượt: không đỡ khựng rõ rệt nên không giữ.

## Đợt 83 (#425, 22/12)
- Điện thoại: hình 2D của case trong các Thư viện nhỏ lại, nút xem công thức và đồng hồ không còn bị đẩy xuống xa.
- Nút 3D/2D và nút xem công thức trong Thư viện 3×3 giống các chỗ khác.
- Nhãn "Đang học" không còn bị xuống hai dòng.
- Gợi ý cách cầm FTO viết "mặt vàng" thay cho "yellow".

## Đợt 84 (22/12)

- Điện thoại xoay ngang, trong phòng thi: đầu trang và scramble nhỏ lại để thấy đồng hồ; nút Bảng điểm · Chat nằm ở góc, không còn chui sau thanh điều hướng.
- Lỗi máy chủ: sảnh không còn ghi "Chưa có phòng" khi thực ra không tải được, Thử thách ngày chỉ hiện một thông báo lỗi, lịch sử người chơi có nút Thử lại.
- Chưa có dữ liệu: ẩn các ô số 0 và dòng thừa ở bảng xếp hạng và lịch sử người chơi; chuỗi ngày ghi "—" khi chưa tải xong thay vì 0.
- Chưa đăng nhập: bớt chữ lặp ở Lịch sử của tôi; thẻ lượt giải trên điện thoại không còn dính sát mép.

## Đợt 85 (#437, 22/12)
- Kết quả: bảy thẻ phân tích thu thành bảy dòng, mỗi dòng ghi con số chính, bấm mới mở. Trang trên điện thoại ngắn gần một nửa.

## Đợt 86 · soát độ đúng

- Sửa ao5, ao12, mo3: cắt từng lượt tới phần trăm giây rồi làm tròn kết quả như WCA (trước đây số trung bình bị cắt đuôi, đôi khi nhỏ hơn 0.01).
- Sửa ao50, ao100: bỏ 3 và 5 lượt ở mỗi đầu như csTimer, nên có hai lượt DNF không còn biến cả trung bình thành DNF.
- Chạy ngẫu nhiên scramble qua các bộ giải (3×3, BLD, 2×2, 4×4 đến 7×7, Pyraminx, Skewb, Megaminx, Square-1, Clock): không thấy lời giải sai.
- Thêm test trình duyệt giữ các lỗi của đợt 74 và 78 không quay lại.

## Đợt 87 (#427, 22/12)
- Thẻ luyện: chuỗi nước dưới hình case có nhãn "Xáo khối để tạo case", người mới không còn nhầm với công thức giải.
- Lộ trình trên điện thoại: chữ "cần ôn" không còn bị cắt.
- Dùng bàn phím: bấm "Bắt đầu học" xong phím Tab đi tiếp từ thẻ luyện, không quay về đầu trang.
- Dùng bàn phím: ô tìm kiếm có viền khi đang chọn.

## Đợt 88 (22/12)

- Phòng thi: khi cả phòng đã nộp, thẻ kết quả ghi "Mọi người đã nộp" thay cho "đợi những người còn lại", chủ phòng bấm Lượt tiếp ngay trong thẻ còn người khác thấy đang đợi chủ phòng.

## Đợt 90 (22/12)

- Trang Luyện ghi nhớ BLD: máy tính đưa tiêu đề sang cột trái nên thấy ngay bảng tô và nút "Tạo ghi nhớ 3-Style"; điện thoại bỏ tiêu đề lớn, nút chính nằm ngay dưới bảng tô.

## Đợt 91 (#429, 22/12)
- 2×2: hai case EG2 T 1 và EG2 U 2 trước bị vẽ lộn ngược (vàng ở đáy); sửa công thức và hình để vàng ở trên như các case khác.

## Đợt 92 (22/12)

- Thử thách ngày trên điện thoại hết giật khi dữ liệu về: chỗ của scramble và khối được giữ sẵn. Độ xê dịch đo được giảm từ 0,15 xuống 0,03, và từ 0,30 xuống 0,13 khi đã nộp.

## Đợt 93 (22/12)

- Giải Rubik, bước Nhập khối trên máy tính: bảng tô bên trái, nút "Giải khối của tôi" và các nút phụ ở cột phải nên không phải cuộn.

## Đợt 95 (#431, 22/12)
- ZBLL: đủ 472 case (trước chỉ 355 thế, nhiều tên trùng một thế); 117 thế còn thiếu được thêm công thức.
- ZBLL: các dòng trùng thành "Công thức khác" của cùng case, xem trong bảng xem trước; tiến độ đã học theo mã cũ được chuyển sang case giữ lại.

## Đợt 96 (22/12)

- Thêm kiểm thử trình duyệt giữ bốn lỗi đã sửa ở phòng thi, sảnh và Thử thách ngày không quay lại.
- Trình đọc màn hình đọc được khi cả phòng đã nộp và khi scramble đang tải. Đã soát độ tương phản sáng, tối và vùng chạm trên điện thoại, không thấy lỗi.

## Đợt 99 (#432, 22/12)
- Bài học: vài câu tả việc giải BLD là "bịt mắt" đổi thành "giải BLD"; tiêu đề "Định hướng góc" ghi rõ góc vàng như bản tiếng Anh.

## Đợt 100 (22/12)

- Trang Hướng dẫn và Câu hỏi thường gặp tả đúng giao diện hiện tại: các phần của trang Giải WCA, giải của tôi nằm ở Hồ sơ, chế độ và loại khối đổi bằng nút Tùy chọn, đăng nhập trên điện thoại ở mục Thêm.
- Câu chỉ dẫn trong bài học ghi "trang Ôn tập" thay cho "tab Ôn tập"; Rubik ảo nhắc chọn Giải có giờ trong Tùy chọn.
- README tiếng Việt và tiếng Anh sửa phần điều hướng, WCA và Rubik ảo; chụp lại toàn bộ ảnh trong tài liệu.

## Đợt 103 (#433, 22/12)
- Học, Thư viện, Luyện: soát trợ năng (tương phản sáng và tối, tên cho trình đọc màn hình, nút đủ 44px) không thấy lỗi; thêm test trình duyệt để giữ như vậy.

## Đợt 104 (22/12)

- Thử thách ngày trên máy tính: scramble, khối và đồng hồ chung một sân lớn, bảng xếp hạng đứng bên phải nên không phải cuộn.
- Điện thoại: nộp bài xong thì bảng xếp hạng tự mở, biểu đồ 14 ngày chuyển xuống dưới bảng.

## Đợt 107 (#438, 22/12)
- Thẻ luyện trên điện thoại gọn lại: hình case nhỏ nằm cạnh tên, hai nút chấm chỉ hiện khi đã dừng đồng hồ, cả thẻ vừa một màn hình.

## Đợt 108 (22/12)

- Phòng đang chờ: mã phòng và tên người đã vào hiện to giữa trang, ngay trên nút Bắt đầu lượt.
- Phòng đã kết thúc: người thắng cùng thời gian hiện to phía trên bảng chung cuộc.

## Đợt 111 (#441, 22/12)
- Thẻ luyện trong Thư viện (mọi môn) gọn lại trên điện thoại giống thẻ ở phần Luyện, đồng hồ nằm trong màn hình mà không phải cuộn xa.

## Đợt 112 (#443, 22/12)
- Thư viện: các nhóm case thành ô nhỏ với hình to hơn (máy tính 8 cột, điện thoại 4 cột), cả trang cuộn chung thay vì cuộn trong khung.

## Đợt 115 (#448, 22/12)
- Thông báo nổi dùng đúng màu của web (trước hiện nền trắng hoặc đen mặc định), nút Hoàn tác tròn theo màu chính.
- Lịch ôn: mục tiêu mỗi ngày là một ô chọn thay cho hàng nút, và hiện đúng mục tiêu đang đặt.
- Bảng công thức: nút In có biểu tượng máy in thay cho dấu tích.

## Đợt 116 (22/12)

- Lịch giải: ngày nhiều hôm như 22–23 không còn gãy làm hai dòng.
- Trang giải: sáng ngày thi đầu tiên đã báo đang diễn ra và có nút xem trực tiếp (trước đây phải đợi tới 7 giờ).
- Trang giải: bỏ nút xem trực tiếp và liên kết Trang WCA bị lặp ở cột bên.

## Đợt 117 (#453, 22/12)
- Trang chủ, Kết quả, Hồ sơ viết thời gian gọn cùng một kiểu (9.50 thay vì 09.50).
- Trang xem lại lượt giải: hai nút chung một hàng trên điện thoại, bỏ khung lệch màu quanh khối và dòng lặp dưới tiêu đề.

## Đợt 119 (#451, 22/12)
- Chỗ đang tải mô hình 3D cùng một kiểu (vòng xoay kèm chữ).
- Bỏ lượt FMC hỏi bằng hộp thoại của web thay cho hộp mặc định của trình duyệt.
- Vài chữ còn tiếng Việt khi chọn tiếng Anh: tên case Roux LSE, ghi chú sơ đồ FTO, nhãn đang tải.

## Đợt 120 (22/12)

- Trang giải đã bắt đầu: đầu trang chỉ còn tên, ngày và nút để thấy kết quả ngay; địa điểm, lệ phí, đăng ký và các môn nằm ở mục Thông tin.

## Đợt 123 (#450, 22/12)
- Sửa ảnh case F2L ở trang Ôn tập vẫn hiện bản cũ (máy giữ file hình đã lưu từ trước).
- Mọi chỗ vẽ hình case (Ôn tập, Thư viện, phiên luyện, BLD) dùng chung một thành phần; hình OLLCP và PBL giờ giống nhau ở mọi nơi.
- Bảng công thức để in: case F2L chỉ tô cặp cần ghép và phần đã xong, giống trên màn hình.

## Đợt 124 (22/12)

- Kết quả trực tiếp toàn màn hình: trên laptop, máy tính bảng và điện thoại ngang các lượt giải không còn đè chồng lên nhau, bảng tự thu nhỏ cho vừa màn.

## Đợt 127 (#454, 22/12)
- Chép công thức, scramble, link ở mọi trang (trừ Cộng đồng) đi qua một chỗ chung; mở trong Zalo hay Facebook vẫn chép được, và không còn báo "đã chép" khi chép hỏng.

## Đợt 128 (22/12)

- Điện thoại ngang: hộp cài đặt thông báo còn chỗ để bấm (bỏ dòng giải thích dài), trang 404 hiện đủ số và lời nhắn trên một màn.
- Hồ sơ vận động viên và trang chi tiết dùng chung một bảng sáu số liệu.

## Đợt 131 (#455, 22/12)
- Gom code khung luyện case của Pyraminx, Skewb, Roux, 4×4, 5×5, Square-1 và phần tải file tiến độ về một chỗ chung (giao diện không đổi).

## Đợt 132 (22/12)

- Cỡ chữ lớn: ô ở trang chủ, thanh tab điện thoại và thanh menu máy tính không còn bị cắt hay đè nhau; ô "Vào bằng mã", hàng cài đặt và trang Ôn tập tự xuống dòng khi hết chỗ.
- Nền tối và độ tương phản: chú thích đầu trang giải WCA và nhãn vòng ở trang trực tiếp đậm hơn.
- Phân tích video: bỏ hai ô chọn file ẩn mà trình đọc màn hình đọc ra không có tên.

## Đợt 135 (#460, 22/12)
- Thời gian chặng và chênh lệch giờ cắt xuống phần trăm giây như WCA (trước có chỗ làm tròn lên), thống nhất giữa Kết quả, Bấm giờ, Daily và Rubik ảo.

## Đợt 136 (22/12)

- Các chỗ báo "chưa có dữ liệu" trong danh sách và thẻ (phòng thi, bảng xếp hạng, WCA, bấm giờ, kết quả, chuông báo…) dùng chung một kiểu màn trống: chữ canh giữa, có câu nói bước tiếp theo khi cần.
- Biểu đồ ở trang Bấm giờ khi chưa có dữ liệu ghi câu dễ hiểu thay cho "CHỜ DỮ LIỆU ĐÃ LỌC".

## Đợt 137 (22/12)
- Phòng thi đấu: khi không tải được tài khoản thì hiện lỗi kèm nút "Thử lại", thay vì khung chờ mãi và gọi máy chủ liên tục.

## Đợt 139 (22/12)

- Bấm giờ: thời gian từng giai đoạn và thẻ case yếu viết cùng một kiểu với phần còn lại.
- Dọn mã: hai bảng tô màu dùng chung phím hoàn tác, làm lại; ba bộ giải dùng chung phép đảo nước xoay. Giao diện không đổi.

## Đợt 139 (#463, 22/12)
- Ngày, giờ và số theo đúng ngôn ngữ đang chọn trên web (trước vài chỗ theo ngôn ngữ của máy), bản tiếng Anh dùng một kiểu viết ngày.

## Đợt 140 (22/12)

- Tải lỗi ở các trang giải WCA, hồ sơ người chơi, lịch thi, kết quả, scramble, trang quản trị và chuông báo đều có nút "Thử lại", không phải tải lại cả trang.

## Đợt 141 (22/12)
- Trang chủ: trên điện thoại nhỏ và máy tính bảng ngang, chữ trong các ô không còn bị cắt.

## Đợt 143 (22/12)
- Rubik ảo (kể cả giải có giờ), Hoa văn, khối xem thử FMC và khối luyện ghi nhớ BLD cầm U trắng, F xanh lá như lúc scramble (trước đó vàng ở trên).

## Đợt 144 (22/12)

- Nhãn trạng thái (đang diễn ra, đã huỷ, mới, đã thuộc, phạt…) và ô số liệu ở hồ sơ WCA, phân tích video dùng chung một component, cùng một cỡ ở mọi trang.

## Đợt 145 (22/12)
- Chữ tiếng Việt thống nhất hơn: "lượt giải", "loại khối", "trường hợp", "Bấm giờ" (thay "Timer"), một cách viết dấu (xóa, hủy, khóa, tùy).
- Rút gọn vài câu giải thích khó hiểu; chữ gợi ý trong ô tìm kiếm và ô nhập không còn bị cắt ở màn 320px.

## Đợt 147 (22/12)
- Nút phát lời giải giống nhau ở trang Giải Rubik và Hoa văn: Về đầu, Lùi, Phát, Tiến, rồi một nút đổi tốc độ 0.5×, 1×, 2× (thay thanh kéo và hàng nút; điện thoại cũng đổi được tốc độ).
- Dãy nước đi tô giống nhau mọi nơi: nước đã làm nền xanh, nước đang chạy nền đậm.

## Đợt 148 (22/12)

- Rubik ảo và các khối 3D xoay theo từng nước: hết giật. Trên máy giả lập chậm, khung hình chậm nhất khi xoay giảm từ khoảng 100 ms còn 50 ms, khi kéo góc nhìn từ 33 ms còn 17 ms.
- Bấm giờ và trang Giải Rubik tải ít hơn khi mở (Bấm giờ bớt khoảng 60 KB nén).
- Bấm giờ: sau khi bấm một nút bằng chuột, phím cách vẫn khởi động đồng hồ thay vì bấm lại nút đó. Đi bằng phím Tab thì phím cách vẫn bấm nút như cũ.
- Bảng tùy chọn và các bảng trượt: đóng bằng bàn phím thì focus quay về đúng nút đã mở bảng, không nhảy về đầu trang.

## Đợt 150 (22/12)

- Số thứ hạng ở mọi bảng xếp hạng (WCA, điểm tuần, phòng thi, thử thách ngày) giống nhau: hạng 1, 2, 3 là đĩa vàng, bạc, đồng.

## Đợt 151 (22/12)
- Khối 3D ở trang Giải Rubik, khối scramble và xem lại dùng cùng bộ màu với Rubik ảo và khối 2D (trước là màu chói của thư viện dựng khối).

## Đợt 152 (22/12)

- Hướng dẫn: phần Giải khối tả đúng ba bước chọn phương pháp, nhập khối, làm theo; phần Ôn tập nói thêm Thư viện công thức.
- Quyền riêng tư: đường xóa tài khoản ghi đúng tên nút "Tùy chọn".
- README: chụp lại ảnh trang Kết quả, trang chủ trên điện thoại, lời giải và Bấm giờ (khối 3D màu mới).

## Đợt 153 (22/12)
- Hồ sơ trên màn hẹp (320px): nhãn "Người theo dõi", "Đang theo dõi" hiện đủ; nút liên kết WCA xuống hàng để chữ không bị ép.

## Đợt 154 (22/12)

- Điện thoại, trang giải WCA: các lần giải nằm dưới tên nên bảng kết quả không còn gãy tên thành hai, ba dòng.
- Trang vận động viên: WCA ID và quốc gia nằm ngay dưới tên trên điện thoại.
- Máy tính bảng, lịch giải: địa điểm xuống dòng thay vì bị cắt "…".

## Đợt 155 (22/12)
- Chế độ 2D của khối 2×2 đến 7×7 dùng cùng một sơ đồ trải và bộ màu với phần còn lại của web, vừa khít khung trên máy tính và điện thoại.

## Đợt 155 (22/12)
- Hoa văn: xem hết các bước vẫn bấm Phát được để xem lại từ đầu.

## Đợt 156 (22/12)

- Phòng thi đấu: lượt giải nhanh hơn thời gian đã quan sát không còn bị máy chủ từ chối (trước đó người chơi kẹt ở nút Nộp).
- Nộp bị từ chối hoặc đang mất mạng thì báo ngay cạnh nút Nộp.
- Chủ phòng bấm Đấu lại, những người còn ở phòng cũ thấy nút "Vào phòng đấu lại".
- Câu báo cũ không còn đứng lại ở lượt sau; mã phòng vừa màn 320px; tên người chơi ở bảng xếp hạng không bị cắt.

## Đợt 157 (22/12)
- Bản tiếng Anh: trang Cài đặt và Hồ sơ hiện lại "Timer" (đợt 145 để lọt chữ "Bấm giờ"); chữ gợi ý ô tìm giải đấu và ô tìm vận động viên ngắn lại, đọc đủ ở màn 320px.
- Trang Kết quả: ô "Best single" ghi bằng tiếng Việt là "Single tốt nhất".
- Thử thách ngày: nộp xong là bảng xếp hạng hiện ngay kết quả (trước còn ghi "Chưa có ai nộp" trong vài giây).

## Đợt 159 (22/12)
- Ngày, giờ và số hiện nhanh hơn ở các danh sách dài: bộ định dạng được dựng một lần rồi dùng lại.

## Đợt 159 (22/12)
- Lời giải bỏ qua PLL ghi "PLL skip" thay cho "PLL solved"; thêm test giữ hình F2L vẽ sẵn trùng với hình vẽ trên trang.

## Đợt 160 (22/12)

- Phòng thi đấu: lượt giải xong mà gửi bù lúc rớt mạng hay máy chủ lỗi không còn bị bỏ quên; lần sau vào phòng sẽ tự gửi lại.
- Phòng đấu lại không còn kéo theo người đã bị loại khỏi phòng cũ.
- Rời phòng giữa trận giờ phải xác nhận, vì rời rồi không vào thi lại được.
- Thêm test cho rớt mạng, máy chủ lỗi khi nộp, chủ phòng rời phòng và đấu lại.
- Bảng xếp hạng trên điện thoại: cột điểm không còn bị đẩy ra ngoài màn hình, tên người chơi có thêm chỗ trên máy hẹp.

## Đợt 161 (22/12)

- Lần mở đầu trên điện thoại chậm nhẹ hơn: trang Kết quả chỉ tải thư viện biểu đồ khi có biểu đồ để vẽ (835 → 721 KB, thấy nội dung chính 6,0 → 5,4 giây khi chưa có lượt giải); trang Cài đặt không còn tải kèm phần nhắn tin (714 → 640 KB, 5,4 → 4,5 giây). Giao diện không đổi.

## Đợt 162 (22/12)
- Hình 2D lúc đang phát lời giải cũng là sơ đồ trải và bộ màu chung, không đổi kiểu giữa chừng.
- Trang Giải Rubik và các khung lời giải khác: phát hết rồi bấm Phát là chạy lại từ đầu, giống trang Hoa văn.

## Đợt 163 (22/12)

- Chỉ tải chữ của ngôn ngữ đang dùng: lần mở đầu nhẹ hơn khoảng 52 KB ở mọi trang. Ngôn ngữ kia tải khi đổi (đã lưu sẵn để đổi được cả khi mất mạng). Giao diện không đổi.

## Đợt 166 (22/12)
- Người mới: chọn "Mình mới chơi" đi thẳng vào Lộ trình; ô và nút ghi "Bắt đầu" khi chưa học bài nào; nút cuối bài ghi "Đã học, sang bài tiếp".
- Ôn tập: chỉ đường về Lộ trình cho người chưa giải được khối; PLL, OLL, F2L có dòng giải thích dễ hiểu cả trên điện thoại.
- Giải Rubik: nhãn của CFOP đổi thành "Phổ biến nhất".

## Đợt 169 (22/12)

- Kết quả: bấm Quay lại thấy đúng bộ lọc, số lượt đang mở và chỗ cuộn.
- Điện thoại: thấy mình đang lọc gì và bỏ lọc bằng một chạm; chọn nhiều lượt thì nút đổi phạt, chuyển phiên, gắn tag, xoá hiện ngay trên danh sách.
- Sao lưu JSON giữ cả các phiên; khôi phục file cũ hơn thì hỏi trước khi bỏ những lượt file không có.

## Đợt 164 (22/12)

Soát lỗi Safari trên iPhone bằng cách đọc mã (chưa thử trên Safari thật).

- Tiếng nhắc 8 và 12 giây, máy đếm nhịp và nhạc thắng phòng không còn bị Safari chặn: cả web dùng chung một bộ phát, mở ngay khi bạn chạm.
- Xoay ngang điện thoại có tai thỏ: nội dung, thanh điều hướng và bảng điểm phòng không còn chui vào dưới tai thỏ.
- Trang ngắn trên iPhone không còn cuộn thừa một đoạn bằng thanh địa chỉ.

## Đợt 168 (22/12)

- Thử thách ngày: khi hôm nay chưa giải, kết quả lần gần nhất ("Hôm qua 14.20") hiện ngay trên đồng hồ đếm ngược. Ô chọn "Hôm nay" không còn bị xuống dòng trên điện thoại.
- Giải WCA đang diễn ra: trang giải mở thẳng Lịch thi thay vì mục Kết quả còn trống. Nút thêm vào lịch ngắn lại để không tràn mép trên điện thoại. Ô chọn vòng ở bảng trực tiếp trên máy tính rộng hơn để không gãy hai dòng.
- Phần WCA chỉ được thử bằng dữ liệu mẫu, chưa thử với dữ liệu thật của WCA.

## Đợt 170 (22/12)

- Xoá một lượt không hỏi nữa vì đã có Hoàn tác (hiện 8 giây), cả ở Bấm giờ; xoá nhiều lượt vẫn hỏi.
- Cài đặt có đường dẫn tới chỗ sao lưu và khôi phục, mở sẵn bảng Nhập / Xuất.
- Biểu đồ giai đoạn: thời gian trung bình của Cross, F2L, OLL, PLL nằm cạnh nhau ngay trên các ô chọn.
- Sửa: nút Hoàn tác trong thông báo nay bấm được khi một bảng đang mở (trước đó điện thoại bấm vào không ăn ở bảng Gần đây).

## Đợt 171 (22/12)

- Bấm giờ: đăng nhập trên máy mới thì lượt và phiên đã đồng bộ hiện ngay, không cần tải lại.
- Bấm giờ: đổi loại Rubik bằng chuột rồi bấm phím cách thì đồng hồ chạy, ô chọn không còn bật ra làm mất lượt.
- Bấm giờ: chọn hay tạo phiên trong Tùy chọn xong thì bảng tự đóng.
- Bấm giờ: rời trang hay tải lại vẫn giữ scramble đang giải.
- Giải Rubik: rời trang rồi quay lại vẫn còn khối đã tô màu.
- Ghi nhớ BLD từ khối tô màu: bỏ khung 3D trống nằm giữa nút tạo và phần ghi nhớ.

## Đợt 172 (22/12)

## Đợt 170 (22/12)

- Đồng bộ tài khoản: tiến độ ôn F2L, OLL, PLL, COLL, OLLCP, OH và lịch ôn công thức BLD nay theo tài khoản sang máy khác (trước đây chỉ nằm trên máy đang dùng).
- Trang ôn đang mở tự đọc lại sau khi đồng bộ, nên lần chấm sau không ghi đè tiến độ vừa kéo về.
- Chỉ mở trang ôn không còn bị tính là máy đó vừa đổi dữ liệu, nên máy mới không đè mục tiêu ngày trên tài khoản.
- Tab còn chạy bản web cũ lưu lên tài khoản không làm mất phần tiến độ nó chưa biết.

## Đợt 174 (22/12)

- Thư viện công thức: gõ tìm thì thấy ngay case khớp, không phải mở từng nhóm; nhóm cùng bộ đứng cạnh nhau.
- Đang xem một case rồi sang ôn, bấm Quay lại thì về đúng nhóm, từ đang tìm và chỗ cuộn.
- Ôn tập: số "cần ôn" chỉ đếm case tới hạn, ôn xong thì giảm (trước đây case từng quên bị đếm mãi).
- Lộ trình 4×4: sửa công thức PLL parity (công thức cũ làm xáo hai tầng đầu); bộ giải 4×4 dùng cùng công thức nên lời giải ngắn hơn.
- Lộ trình 4×4, 6×6: chú thích parity nói đúng những mảnh công thức đổi chỗ.

## Đợt 173 (22/12)

- Đăng nhập tài khoản khác trên cùng máy không còn gộp lượt giải của tài khoản trước sang: dữ liệu cũ được cất riêng và trở lại khi đăng nhập lại.
- Phạt, ghi chú, tag, phiên và tên phiên đã sửa ở một máy không còn bị máy giữ bản cũ ghi đè.
- Bộ nhớ trình duyệt đầy chỉ bỏ đúng số lượt cần để ghi được (trước đây bỏ cả một phần mười), và không làm lượt trên mây mất theo.
- Có mạng lại thì gửi ngay phần chưa đồng bộ.

## Đợt 175 (22/12)

Gom các phần điều khiển dùng ở nhiều trang về một chỗ, mỗi nhóm có test chặn viết riêng lại.

- Nút sao chép, tải file xuống, chọn file để nhập, nút đang chờ, dòng báo lỗi và công tắc bật/tắt giờ dùng chung một thành phần.
- Nhìn thấy được: nút gửi đang chờ có vòng quay, công tắc trong bảng Bố cục cùng màu với công tắc ở Cài đặt, khung báo lỗi ở Kết quả và phòng thi được đọc màn hình đọc lên.
- Hộp xác nhận, ô chọn thả xuống và menu Tùy chọn đã dùng chung từ trước, không phải sửa.

## Đợt 176 (22/12)

Thử mất hoặc sai dữ liệu ở Thử thách ngày và phòng thi.

- Giải trước nửa đêm (giờ Việt Nam) mà bấm Nộp sau nửa đêm: trước đây bị ghi vào ngày mới dù giải scramble của ngày cũ. Giờ tính cho ngày cũ nếu nộp trong 10 phút, quá hạn thì báo rõ và không ghi nhầm.
- Đăng xuất rồi vào tài khoản khác trên cùng máy: web bỏ dữ liệu đã nhớ của người trước, không còn hiện kết quả của họ cho người sau. Nút đã chia sẻ cũng tính riêng từng tài khoản.
- Mất kết nối cơ sở dữ liệu lúc nộp không còn bị báo thành "bạn đã nộp". Đã nộp ở máy khác thì trang hiện kết quả đó thay vì kẹt ở nút Nộp.
- Phòng thi: hai máy cùng nộp một lượt thì máy sau nhận đúng câu "đã nộp".

## Đợt 177 (22/12)

- Đăng nhập bằng WCA chỉ vào tài khoản đã được WCA xác nhận là chủ WCA ID. Nếu bạn từng liên kết WCA vào tài khoản dùng email khác email WCA, hãy đăng nhập như thường rồi liên kết lại một lần trong Hồ sơ.
- Đăng xuất thì tắt nhắc ôn tập của tài khoản đó trên máy đang dùng.
- Thêm "Quên mật khẩu?" ở hộp đăng nhập và màn đặt mật khẩu mới. Đặt lại mật khẩu thì đăng xuất mọi máy và gỡ mọi liên kết Google, Facebook, WCA.
- Trang Hồ sơ nay hiện được thông báo sau khi đăng nhập hay liên kết bằng WCA (trước đây không hiện gì).
- Siết quyền riêng tư và giới hạn đăng nhập ở máy chủ.

## Đợt 178 (22/12)

- Skewb: vẽ lại đúng cả 103 hình case và mô phỏng 3D (trước đây công thức ký hiệu Sarah bị đọc như ký hiệu WCA); sửa một công thức gõ sai.
- Square-1: sửa công thức của các case CS, CSP và EP bị sai, bị trùng hoặc tráo tên.
- Pyraminx: thay công thức của một case L4E bị trùng với case bên cạnh.
- 4×4: mô phỏng 3D của hai case parity CwO, CcwO quay đúng lát giữa.
- Thêm kiểm thử chạy mọi công thức trên khối mô hình và vẽ lại mọi hình có sẵn để so, công thức hay hình sai sẽ bị chặn.
- 1LLL: gộp 52 công thức trùng case (còn 1.111 case), công thức kia thành công thức khác của case đó; tiến độ đã lưu tự chuyển theo.
- Skewb: trang công thức và trang luyện có dòng giải thích ký hiệu Sarah.

## Đợt 179 (23/12)

- Thư viện công thức: bộ đang xem không có case cần tìm thì chỉ luôn sang bộ có, giữ nguyên từ đang gõ.
- Xem công thức lúc luyện có nhãn "Công thức giải", không lẫn với scramble.
- Đồng hồ hiện đúng số được lưu (trước đây có lúc lệch 0,01 giây).
- Điện thoại, trang Luyện: hai nút 3D/2D và Xem công thức chuyển xuống dưới đồng hồ, nút Bắt đầu không còn bị thanh dưới che.
- Gợi ý "có ở bộ khác" tìm được cả mã case cũ đã gộp và công thức CFOP bạn đã tự đổi.

## Đợt 180 (22/12): người được mời vào phòng biết mình đang vào đâu

- Người mở link mời khi đã đăng nhập thấy tên phòng, nội dung, thể thức, chủ phòng và số người thi. Phòng đã bắt đầu, đã đủ người hoặc đã kết thúc thì không còn nút "Tham gia thi".
- Mã sai thì báo "Không tìm thấy phòng" và có lối nhập mã khác. Trước đây bấm "Tham gia thi" ở phòng sai mã hay đã kết thúc không hiện gì cả.
- Người chưa đăng nhập thấy "Đăng nhập để vào phòng …" thay cho câu chung chung.
- Ở sảnh, lỗi vào phòng và lỗi tạo phòng hiện ngay dưới form vừa bấm, không nằm khuất cuối trang.
- Bỏ dòng "Đang cập nhật phòng" hiện rồi mất làm cả trang phòng nhảy lên xuống.
- Câu báo "thời gian quá ngắn" chỉ luôn cách làm tiếp: chọn DNF rồi nộp.

## Vá riêng tư (23/12): ảnh trong bài đăng chỉ người xem được bài mới mở được

- Ảnh của bài trong nhóm cần lời mời, và của tài khoản riêng tư, trước đây ai có link cũng mở được. Giờ chỉ người xem được bài mới mở được ảnh, kể cả ảnh đăng từ trước. Ảnh ở bài công khai vẫn như cũ.

## Đổi phong cách giao diện (#504, 23/12)

- Cài đặt, mục Giao diện có thêm "Phong cách": Giấy ấm (mặc định), Trắng gọn, Neon đêm, Kẹo ngọt và Stackmat.
- Mỗi phong cách có bản sáng và tối, font và độ bo góc riêng; Stackmat hiện đồng hồ bằng chữ số LCD bảy đoạn.
- Lựa chọn được nhớ trên máy và theo tài khoản; màu tự chọn và ảnh nền vẫn dùng được.

## Đợt 181 (23/12)

- Giải Rubik: tô màu ra một khối không xoay ra được (một góc bị vặn) thì báo ngay. Trước đó 2×2, Skewb và Megaminx phải chờ 30 giây, Roux khoảng 9 giây.
- Bấm giờ: bảng Phân tích là một bảng số gọn (Single, Ao5 đến Ao100; hiện tại và tốt nhất).
- Bấm giờ trên điện thoại: hộp Chỉnh sửa lượt gọn hơn, thời gian và phạt nằm cạnh nhau.
- Kiểm bộ giải bằng 17.600 lượt giải ngẫu nhiên, chấm trên mô hình khối riêng: không lượt nào giải sai.

## Đợt 182 (23/12)

- Trình duyệt chặn lưu dữ liệu (chặn cookie) thì trước đây cả web trắng tinh. Nay web chạy bình thường, trang Bấm giờ báo rõ là các lượt giải sẽ mất khi đóng trang.
- Bấm giờ cho người mới: điện thoại thấp vẫn hiện cách chạm để bắt đầu khi chưa có lượt nào, và lúc đang quan sát có dòng nói cần làm gì tiếp.

## Đợt 184 (23/12): theo dõi bạn thi tại giải WCA trên điện thoại

- Mạng chập chờn khi đang xem kết quả trực tiếp, lịch thi, kết quả hay psych sheet thì giữ số đã tải, không thay cả bảng bằng câu báo lỗi.
- Giải chưa mở WCA Live: gọi giải bằng tên, nói "chưa có kết quả trực tiếp", không còn hiện mã giải và chữ "Đang thi".
- Giờ thi ghi theo dạng GMT+7, báo thêm khi máy đang ở múi giờ khác. Lịch đánh dấu ngày hôm nay.
- Lịch giải nhớ quốc gia đã chọn.
- "6 dòng" trên bảng kết quả đổi thành "6 người".

## Đợt 185 (23/12): người quay lại mỗi ngày

- Giải xong Thử thách ngày thấy ngay hạng của mình bên cạnh thời gian.
- Trang chủ: ô Hằng ngày đổi thành dấu tích khi hôm nay đã giải.
- Mất mạng thì Thử thách ngày và Xếp hạng nói rõ, thay vì quay tải mãi hoặc báo bảng trống.
- Chữ cỡ lớn: tên trong bảng không còn bị cắt còn vài chữ, thời gian xuống dòng dưới.
- Đứng ngoài 50 người đầu vẫn thấy hạng và điểm của mình ở trang Xếp hạng.
- Hướng dẫn thêm phần Phân tích video và Cộng đồng, nói đủ hơn về Thử thách ngày.
- Báo lỗi: khi máy chủ chưa gửi được email thì các bước hướng dẫn nói đúng cách gửi qua GitHub.
- Trang Phòng thi trên điện thoại không còn bị tràn mép phải vì tên phòng dài hoặc phong cách Stackmat.
- Hướng dẫn nhắc tới mục Phong cách trong Cài đặt.
- Máy chủ đứng sau CDN không còn tính nhiều khách chung một hạn mức khi đặt `TRUST_PROXY=2` (giá trị cũ chạy như trước).
- Chuông thông báo: nhiều người dùng chung một mạng vẫn xem được, và máy chủ đọc danh sách tối đa 30 giây một lần cho mọi người.

## Đợt 186 (23/12)

- Trang Luyện của mọi khối chỉ còn một kiểu nút 3D/2D, không còn nút bị lặp ở chế độ 3D.
- 2×2 và 3×3 (bộ trong Thư viện) xếp giống thẻ Luyện hôm nay: hình nhỏ cạnh tên, nút Bắt đầu hiện ngay.
- Thư viện Pyraminx hiện lại hình các trường hợp (trước bị trắng).
- Ghi chú ký hiệu Skewb nằm dưới lưới, không còn lơ lửng trên đầu trang.
- "Square-1" không bị gãy đôi ở tiêu đề Lộ trình.
- Điện thoại, Pyraminx, Skewb, Square-1, 4×4, 5×5: xếp như 3×3 (hình nhỏ cạnh tên, bấm 3D để xem khối), nút Bắt đầu hiện ngay.
- Square-1: trường hợp chỉ có hình phẳng thì điện thoại không còn hiện nút 3D.
- Người mới mở Thư viện thấy bộ CFOP cơ bản (trước là hơn 1.500 trường hợp ZBLL/1LLL), có tên trang và một dòng hướng dẫn.
- Trang Ôn tập có thêm câu nói trang này để làm gì; chữ gợi ý trong ô tìm không còn bị cắt.
- Điện thoại xoay ngang: đồng hồ nằm bên phải, nút Bắt đầu hiện ngay.
- Máy tính bảng dọc: nút Bắt đầu không còn bị che.
- Đạt mục tiêu ngày thì có thông báo nổi, thẻ luyện không bị đẩy xuống.
- Cửa sổ xem trường hợp có nút sao chép công thức; tìm không thấy thì có nút xoá tìm kiếm; công thức dài không bị cắt.
- Thống nhất chữ: trang gọi là "Ôn tập", bỏ các từ tiếng Anh lẫn trong câu tiếng Việt.
- Trình duyệt chặn lưu trữ không còn làm cả trang trắng xoá; web vẫn dùng được, chỉ không nhớ tiến độ.
- Mạng chậm: thấy chữ "Đang tải" thay vì trang trống trong lúc chờ.
- Sửa 5 hình OLL parity của 4×4 và 14 hình Pyraminx bị tô sai màu ở các góc (Thư viện, Ôn tập, Học đều dùng những hình này). Công thức không đổi.
- Thêm kiểm thử so từng hình vẽ sẵn của 4×4, 5×5, Pyraminx và Square-1 với bộ vẽ đối chiếu, để hình không lệch công thức nữa.

## Đợt 187 (23/12): hộp đăng nhập và mục tài khoản dễ hiểu hơn

- Hộp đăng nhập: câu báo lỗi luôn hiện ngay trên nút bấm, không còn bị khuất dưới các nút Google, Facebook trên điện thoại. Bỏ hàng nút Đăng nhập/Đăng ký, thay bằng một dòng chuyển qua lại. "Quên mật khẩu?" gọn lại thành chữ liên kết.
- Cài đặt: nhóm "Tài khoản liên kết" đổi tên thành "Đăng nhập & thiết bị"; nói rõ vì sao chưa gỡ được liên kết cuối; dòng thiết bị không còn bị cắt chữ; ẩn "Khôi phục mặc định" ở hai nhóm không liên quan.
- Đăng nhập bằng WCA từ trang khác (vd link mời vào phòng thi) thì xong quay lại đúng trang đó, không còn bị đưa về Hồ sơ.
- Đổi mật khẩu: nói rõ các máy khác sẽ bị đăng xuất và cách làm khi chưa từng đặt mật khẩu.
- Đăng nhập Google/Facebook không còn tự nhập vào tài khoản mật khẩu có sẵn cùng email, để người khác không lập trước tài khoản bằng email của bạn được. Ai gặp trường hợp này thì đăng nhập bằng mật khẩu (hoặc "Quên mật khẩu?") rồi liên kết trong Cài đặt. Liên kết đã có từ trước vẫn đăng nhập bình thường.

## Đợt 191 (23/12)

- Ôn tập và Thư viện BLD: hình của mỗi trường hợp trước đây bị ngược so với dòng xáo khối và công thức. Giờ hình đúng là tình huống mà công thức giải.
- BLD: khi đang tải hoặc không tải được danh mục 3-Style, trang nói rõ và có nút "Thử lại", không để trống.
- BLD: trường hợp danh mục chưa có công thức không còn ghi nhầm là "Kiểu twist".
- Bài học: sửa ghi chú nước 3R trên 5×5 và 6×6, và số mảnh của công thức parity 4×4 BLD.
- Ôn tập khi nợ nhiều: thẻ "Tiếp theo" nói rõ hôm nay ôn đủ mục tiêu là được.
- Lịch ôn: ghi số trường hợp quá hạn, và một ngày chỉ bày 12 trường hợp trước, bấm "Xem thêm" mới mở hết.
- Chấm nhầm: nút "Hoàn tác" ở lại 8 giây thay vì 4.
- Ghi chú phím tắt có thêm cách dùng phím Space để bấm giờ.
- Dùng bàn phím hoặc trình đọc màn hình: dừng đồng hồ, chấm xong hay thoát buổi luyện thì không còn bị văng về đầu trang nữa.
- Ở Thư viện, thời gian vừa giải được trình đọc màn hình đọc lên.
- Máy bật "giảm chuyển động" thì trang Học và Ôn tập không còn cuộn trượt.

## Trang trí theo mùa (#506, 23/12)

- Giáng sinh (cả tháng 12): dây đèn trên đầu trang, tuyết rơi nhẹ, xe tuần lộc của ông già Noel bay ngang, cuối trang có cây thông, người tuyết, ông già Noel và quà.
- Tết Nguyên đán (từ khoảng hai tuần trước Tết đến mùng 10): đèn lồng, cánh mai đào rơi, chậu mai, cành đào, bánh chưng, lì xì, pháo hoa và dê vàng cho năm Đinh Mùi.
- Cài đặt, mục Giao diện có "Trang trí theo mùa": Tự động, Giáng sinh, Tết hoặc Tắt.
- Trang bấm giờ chỉ giữ dây đèn; máy bật giảm chuyển động thì không có gì rơi hay bay.

## Trang trí Tết Dương lịch (#512, 23/12)

- Từ 30/12 đến 3/1 trang có dây cờ, pháo giấy, pháo hoa, bóng bay, đồng hồ sắp điểm nửa đêm và bảng số năm mới; Giáng sinh giữ tới 29/12.
- "Trang trí theo mùa" trong Cài đặt thành một danh sách chọn, xem trước được từng bộ.

## Trang trí các ngày lễ còn lại (#513, 23/12)

- Thêm Valentine (12–14/2), 8/3, 30/4 và 1/5, Trung thu (theo rằm tháng Tám âm lịch), Quốc khánh 2/9, Halloween, 20/10 và 20/11, mỗi lễ có dây treo, đồ rơi và khung cảnh riêng, tự bật tắt theo ngày.
- Mấy ngày chính của Tết (từ 3 ngày trước đến mùng 5) được ưu tiên hơn các lễ trùng lịch.

## Đợt 188 (23/12)

- Trang chủ: đã bấm giờ vài lượt mà chưa chọn hướng nào thì ô giữa đưa về Bấm giờ, không còn mời học từ đầu.
- Cỡ chữ lớn: nhãn PB ở Kết quả không còn đè lên giờ giải; các dòng số liệu và dòng Cài đặt xuống dòng thay vì đè hay cắt chữ; lời chào ở máy tính bảng không còn bị ép thành cột hẹp.
- Kết quả: giờ hay giải nhanh nhất ghi dạng "20:00" thay cho "0h" dễ hiểu nhầm.
- Cài đặt: "Khôi phục mặc định" đổi thành "Đặt lại cài đặt mặc định" để khỏi lẫn với khôi phục lượt giải.
- Hồ sơ: mất mạng thì báo "Không tải được hồ sơ" kèm nút Thử lại, không còn hiện màn mời đăng nhập như đã bị đăng xuất; biểu đồ trống có lối sang Bấm giờ; thẻ liên kết WCA không còn đè chữ khi để cỡ chữ lớn.
- Kết quả: câu so sánh khi chậm đi đổi thành "Bạn đang chậm hơn" (trước ghi "một chút" kể cả khi chậm hàng chục giây).
- Điện thoại Android: nút Back đóng hộp thoại và bảng Tùy chọn đang mở thay vì rời trang.
- Mạng chậm: Trang chủ và trang Kết quả không còn nhảy xuống/lên khi phông chữ tải xong; dòng "Đang tải mô hình 3D" nằm gọn trong khung, không tràn sang nút 3D/2D.
- Cài đặt: "Đặt lại cài đặt mặc định" và đặt lại bố cục trang giờ có nút Hoàn tác trong thông báo.
- Câu báo lỗi nhập tệp và lỗi xác thực Google/Facebook nói rõ cách làm tiếp; bộ lọc tiếng Anh ghi "All puzzles" cho khớp chỗ khác.
- Cả 5 phong cách giao diện mới trên điện thoại nhỏ: hai nút chọn lộ trình ở Trang chủ không còn tràn mép, nhãn số liệu không gãy dòng, tên thiết bị đang đăng nhập không còn bị cắt.
- Dán link web lên Facebook hay Zalo thì thẻ xem trước hiện tiêu đề và mô tả tiếng Việt.

## Đợt 192 (23/12)

- Giải Rubik: nút Dừng ở Megaminx, khối lớn, Roux và FM nay dừng thật. Đổi scramble hoặc rời trang lúc đang giải thì lượt cũ được bỏ, không còn hiện lời giải của scramble trước hay tự nhảy sang bước Làm theo.
- Giải Rubik: chờ quá 5 giây thì báo là lượt này có thể mất nửa phút; giải từ khối tô màu trên điện thoại chậm không còn bị báo nhầm là tô sai sau 30 giây.
- Roux: dựng bảng cho lượt đầu nhanh hơn khoảng 2 lần và được làm sẵn ngay khi chọn Roux, không ảnh hưởng lần mở trang.

## Đợt 193 (23/12)

- Bấm giờ trên điện thoại xoay ngang: đồng hồ, Ao5/Ao12 và dải lượt gần đây nằm trọn phía trên thanh điều hướng, kể cả với scramble 7×7 hay Megaminx.
- Scramble Megaminx và Square-1 không còn bị ngắt đôi giữa một nước khi xuống dòng.
- Hộp Chỉnh sửa lượt ở trang Bấm giờ có nút Xóa (vẫn Hoàn tác được), sửa nhầm lượt vừa rồi chỉ còn 2 lần bấm.
- Lúc đang quan sát hay đang giải, vuốt tay không còn cuộn hay tải lại trang làm mất lượt.

## Đợt 194 (23/12)

- Giải Rubik trên điện thoại: phần tô màu nói rõ cách cầm khối và cách tô ngay phía trên bảng màu. Tô sai thì báo màu nào thừa, màu nào thiếu; có góc hay cạnh không tồn tại trên khối thật thì gọi đúng màu của mảnh đó.
- Làm theo trên điện thoại: khối 3D, các nước đang làm và nút Lùi/Tiếp nằm cùng một màn hình, nút không còn che mất nước cần xoay. Bỏ bớt nút Lùi/Tiến trùng lặp và thanh giai đoạn ở khung khối.

## Đợt 195 (23/12): bảng chung cuộc của phòng thi

- Người thắng là dòng đầu của bảng thay vì một khối riêng lặp lại tên và giờ, có thêm dòng "Bạn hạng mấy"; thấy được nhiều người hơn mà không phải cuộn.

## Đợt 196 (23/12)

- Luyện ghi nhớ BLD (nhập bằng tô màu): bấm Tạo ghi nhớ xong, thẻ ghi nhớ hiện thay chỗ bảng tô nên thấy ngay, không phải cuộn. Muốn đổi màu thì bấm "Sửa khối" trên thẻ.

## Trang trí ngày lễ theo nơi ở và lời giải thích (23/12)

- Người ở nước ngoài chỉ thấy trang trí các ngày lễ chung: Giáng sinh, Tết Dương lịch, Valentine, 8/3, 1/5 và Halloween. Người ở Việt Nam vẫn thấy đủ bộ. Web đoán theo múi giờ và ngôn ngữ, không xin vị trí.
- Cài đặt > Giao diện có mục "Lịch ngày lễ" để tự chọn Việt Nam hoặc Quốc tế.
- Bấm vào lời chúc cuối trang để đọc một hai câu về ngày lễ đó.

## Trang trí khi Valentine trùng Tết (23/12)

- Valentine (12–14/2) rơi trong mùa Tết thì có bộ riêng: đèn lồng hình tim, mai đào, dê 2027 ôm trái tim, cánh hoa lẫn trái tim và lời chúc "Tết yêu thương". Năm 2027 sẽ thấy bộ này.

## Màu cả web theo dịp lễ (23/12)

- Trong mỗi dịp lễ, nền, chữ, nút, ô ở trang chủ và biểu đồ đổi sang gam màu của dịp đó, có cả bản sáng và tối.
- Màu sticker khối, màu Cross/F2L/OLL/PLL và màu báo đúng sai giữ nguyên.
- Hết lễ hoặc tắt trang trí thì phong cách và màu bạn chọn quay lại y như cũ.
- Dấu (i) cạnh lời chúc không còn rớt xuống một dòng riêng trên điện thoại.

## Ô Rubik ở trang chủ giữ màu gốc (23/12)

- Lưới ô ở trang chủ luôn mang màu của khối Rubik, không đổi theo phong cách giao diện hay màu dịp lễ, cả sáng và tối.

## Chữ trong ô trang chủ không đè biểu tượng (23/12)

- Trên lưới 4×4 cỡ vừa (phần lớn máy tính xách tay), ô bớt lề để tên và dòng phụ không đè lên biểu tượng, ở mọi phong cách.

## Kéo để xoay tầng trên Rubik ảo (#521, 23/12)

- Trang Rubik ảo: kéo hoặc vuốt lên một miếng dán là xoay tầng theo hướng kéo (2×2, 3×3, 4×4, cả tầng giữa). Kéo ngoài khối vẫn xoay góc nhìn, nút và phím vẫn dùng như cũ.
- Chụm hai ngón để thu phóng khối 3D.
- Sửa hiệu ứng nước E bị quay ngược chiều trước khi nhảy về đúng.

## Sao lưu dữ liệu (23/12)
- Cơ sở dữ liệu được sao lưu mỗi ngày: nén, mã hóa rồi gửi vào email quản trị (miễn phí, chạy được trên gói Free).
- Trang Quản trị có tab Sao lưu: tạo file khóa, xem bản gần nhất, bấm Sao lưu ngay.
- Chính sách quyền riêng tư nói rõ bản sao lưu gửi qua Resend và thống kê lượt xem dùng Umami Cloud.

## Đợt 199 (23/12)

- Thẻ case ở Ôn tập và Thư viện dùng chung nhãn Đã thuộc / Đang học, nút xem công thức, khối 3D và các nút chấm: sửa một chỗ là mọi nơi đổi theo. Giao diện giữ nguyên.
- Điện thoại và máy tính bảng cầm dọc: đang luyện ở Ôn tập thì ẩn tên trang và nút tuỳ chọn phía trên, chỉ còn thẻ luyện; bấm Thoát là hiện lại.

## Đợt 203 (23/12)

- Bài học trên điện thoại: bấm một nước đi mà khối đang bị cuộn khuất thì trang cuộn lại để thấy khối xoay.

## Đợt 200 (23/12)

- "Quên mật khẩu?" bỏ chữ không liên quan, nhắc nhập đúng email tài khoản (tạo bằng WCA thì là email WCA); gửi xong thì nhắc xem spam và kiểm lại email, không lộ email nào đã đăng ký.
- Đăng nhập WCA bị từ chối thì chỉ đúng chỗ để gỡ và liên kết lại.
- Cài đặt ghi "Google", "Facebook" viết hoa; điện thoại hiện được 2 dòng giới thiệu trong Hồ sơ.

## Đợt 201 (23/12): người mới vào từ link biết phải làm gì

- Thử thách ngày khi chưa đăng nhập có tên trang và một câu chỉ cách chơi ngay trên scramble.
- Phòng thi khi chưa đăng nhập nói rõ đây là chỗ thi trực tiếp với bạn bè và đăng ký miễn phí.

## Đợt 204 (23/12)

- Giải Rubik: bấm "Giải khối của tôi" khi chưa tô gì thì trước đây hiện một khung khối trống khó hiểu. Nay chỉ còn lời nhắn khối đang giải sẵn, hướng dẫn tô cho giống khối thật và nút "Tô màu khối của tôi".

## Đợt 207 (24/12)

- Ôn tập: trường hợp chưa học lần nào thì công thức hiện sẵn ngay trên dòng xáo khối, không phải cuộn xuống tìm; từ lần ôn sau công thức lại ẩn.

## Đợt 208 (24/12)

- Rubik ảo trên điện thoại: chưa xoay nước nào thì ngay dưới tên có dòng "Vuốt miếng dán để xoay" (trước chỉ ghi "0 nước", người mới không biết vuốt được lên khối). Chế độ Giải có giờ bỏ lời nhắc đè lên khối, vì nút "Scramble & bắt đầu" nằm ngay dưới.

## Đợt 211 (24/12)

- Thư viện: gõ "f2l 3" nay ra F2L 03 đầu tiên (trước chỉ thấy F2L 30, 31...); gõ "sune" thì OLL Sune đứng trước OLL Sune fish.
- Thư viện: ô lọc bộ trong "Bộ lọc" ghi "Tất cả bộ" thay cho chữ "ALL"; nút "Xem lại" trong cửa sổ công thức đổi thành "Chạy công thức" để khỏi nhầm với ôn lại.

## Đợt 215 (24/12)

- Lộ trình học: từ bài học sang xem lời giải mẫu rồi quay lại thì đúng bài đang đọc mở sẵn, không phải tìm lại.
- Ôn tập trên điện thoại: nhãn "Đang học" nằm dưới tên trường hợp, không còn đè lên tên dài (Skewb) hay ép tên thành cột hẹp (Pyraminx).
- Ôn tập bộ Roux trên điện thoại: hiện hình trường hợp cạnh tên (trước để trống).
- Lộ trình học: có ô chọn loại khối ngay dưới tiêu đề, đổi môn không phải mở Tùy chọn nữa.
- Ôn tập: chế độ "Thư viện" đổi tên thành "Theo bộ" để khỏi nhầm với trang Thư viện công thức.

## Đợt 208 (24/12): người mới từ fanpage

- Trang chủ: người lần đầu vào (chưa đăng nhập, chưa có lượt giải) thấy dòng "Giải, luyện và đo tiến bộ Rubik của bạn" thay cho ngày tháng; ô "Lộ trình" (trùng đích với ô "Bắt đầu học") đổi thành "Thư viện".
- Đăng nhập trong trình duyệt của Facebook, Zalo, Instagram: thay nút Google (Google chặn ở đó, bấm chỉ ra lỗi 403) bằng lời hướng dẫn mở bằng Chrome hoặc Safari.

## Đợt 209 (24/12): bài viết và nhóm

- Trang nhóm: ô viết bài đứng trước thẻ "Buổi tập sắp tới", nhóm mới không còn bị thẻ trống đẩy ô viết xuống.
- Tìm nhóm: đã ở trong nhóm thì không còn báo "Chưa có nhóm nào. Hãy là người lập nhóm đầu tiên".
- Cộng đồng: khách thấy nút đăng nhập khi chưa có bài nào; tiêu đề thẻ "Hôm nay" không bị cắt "…"; gợi ý trong ô bình luận ngắn lại để đọc hết được trên điện thoại.

## Đợt 212 (24/12)

- Phòng thi trên điện thoại: mã phòng không còn hiện trong danh sách "Phòng của bạn" (lỗi nhãn chung khiến class `hidden` không ăn), nên tên phòng và thể thức hiện đủ.
- Chủ phòng chưa nộp lượt của mình thì chưa thấy nút "Lượt tiếp" ở đầu trang, tránh bấm nhầm làm cả phòng mất lượt.
- Nộp xong chỉ còn một thẻ "Đã nộp", bỏ dòng "Đã nộp kết quả." lặp lại phía dưới.
- Lịch giải trên điện thoại: thẻ giải đang diễn ra bỏ nút "Chi tiết giải" (chạm cả thẻ đã mở chi tiết), có mũi tên như các thẻ khác.
- Bảng xếp hạng WCA: phần tóm tắt bộ lọc là một dòng chữ, không còn trông như hàng nút bấm.
- Hồ sơ WCA không tồn tại thì chỉ báo không tìm thấy, không mời "Thử lại".
- Thử thách ngày: "Bạn nhanh hơn …" và khoảng cách tới người đứng đầu nằm ngay đầu bảng xếp hạng.

## Đợt 219 (24/12)

- Điện thoại: bấm "Xem lời giải mẫu" từ bài học thì trang tự cuộn tới khối 3D và lời giải (trước chỉ thấy ô nhập scramble).
- Thư viện: dòng "Đăng nhập để chia sẻ công thức" bấm được.

## Đợt 223 (24/12)

- Ôn tập: bấm ô PLL, OLL hoặc F2L là hiện bảng mọi trường hợp (kèm nút "Ngẫu nhiên"), bấm một hình là luyện ngay. Từ Trang chủ còn 3 thao tác thay vì khoảng 8.
- Ôn tập: chấm xong một trường hợp thì trang tự đưa thẻ kế tiếp vào tầm nhìn.

## Đợt 213 (24/12)

- Trang giải WCA đang diễn ra: lịch thi gập các ngày đã qua, hôm nay nằm ngay đầu.
- Thông báo: chưa có gì thì chỉ còn một dòng, sheet "Thêm" trên điện thoại không còn bị hai khối trống đẩy menu xuống.

## Đợt 214 (24/12)

- Bấm giờ trên điện thoại: đang dùng phiên tự tạo thì tên phiên hiện cạnh tên khối (ví dụ "3×3×3 · Buổi tối"), để biết lượt giải đang được ghi vào đâu.
- Chi tiết Ao5/Ao12: "Best bị loại", "Worst bị loại" đổi thành "Tốt nhất, không tính", "Tệ nhất, không tính"; câu dự đoán lượt sau viết lại cho dễ hiểu; số nước ghi "nước" thay cho "moves".
- Hộp sửa lượt: nút "Lưu lời giải" đổi thành "Lưu thay đổi" vì nó lưu cả thời gian và phạt.
- Phân tích: biểu đồ tiến bộ và biểu đồ average có chú thích màu, biết đường nào là Single, Ao5, Ao12.
- Rubik ảo, Giải có giờ: trong 15 giây quan sát có thêm dòng "xoay một mặt để tính giờ", trước chỉ có số đếm ngược.
- Điện thoại: trong Tùy chọn của Ôn tập, mỗi bộ (3×3×3 · 3-Style BLD, 2×2…) là một dòng, bấm là vào luyện luôn, kể cả khi đang ở phần Luyện.
- Ôn tập "Theo bộ": thẻ luyện có nút "Chọn trường hợp", mở bảng hình để chọn nhóm rồi bấm một trường hợp là luyện ngay, không phải cuộn xuống danh mục.

## Đợt 227 (24/12)

- Thư viện: mỗi trường hợp có nút "Luyện" để vào luyện luôn (mở nhóm rồi bấm, đủ 3 thao tác); bấm vào ô vẫn mở xem công thức như cũ.
- Ôn tập: "Tầng cuối" và "3-Style BLD" cũng có nút "Chọn trường hợp" như các bộ khác.
- Ôn tập: nút chuyển sang trường hợp kế đổi tên thành "Trường hợp tiếp theo" để không lẫn với "Chọn trường hợp".
- Trang giải 3×3 trên máy tính và máy tính bảng: bỏ tiêu đề và câu hướng dẫn bị lặp ở bước tô màu.
- Danh mục công thức: bỏ dòng phụ lặp tên nhóm (như "PLL · pll") trên từng trường hợp.

## Đợt 215 (24/12): hồ sơ người khác, tin nhắn, đăng ký

- Trang cá nhân ở Cộng đồng: nhãn các con số không còn bị cắt "…" trên điện thoại hẹp.
- Tin nhắn trống: thêm nút "Xem bạn bè" đúng như câu hướng dẫn.
- Hộp tạo tài khoản: câu giới thiệu không còn mở đầu bằng "Đăng nhập để...".

## Đợt 216 (24/12): mọi trang trong vài lần chạm

- Điện thoại, mục "Thêm": các trang xếp thành ô nên mở ra là thấy, tới trang nào cũng 2 lần chạm; thông báo (khi không có tin mới), ngôn ngữ và giao diện nằm dưới.
- Lịch giải, Bảng xếp hạng WCA, Luật & đội ngũ vào thẳng menu (điện thoại và máy tính), trước đó phải vào Giải WCA rồi mở Tùy chọn.
- Cài đặt trên điện thoại và máy tính bảng: các nhóm xếp liền nhau, không còn menu chọn nhóm.

## Đợt 231 (24/12)

- Ôn tập: đang luyện cũng có nút "Chọn trường hợp", đổi sang trường hợp khác mà không phải thoát buổi.

## Đợt 219 (24/12): đổi mật khẩu từ Cài đặt

- Cài đặt, phần tài khoản có nút "Đổi mật khẩu" mở thẳng hộp đổi mật khẩu, không phải tìm trong Hồ sơ.

- Thử thách ngày: khi mới chơi vài ngày, cột trong biểu đồ 14 ngày không còn phình ra chiếm hết chiều ngang.
- Phòng thi: tạo phòng không cần đặt tên, để trống thì lấy "Phòng của <tên bạn>".
- Bảng xếp hạng WCA trên điện thoại: bốn ô châu lục, quốc gia, nội dung, loại nằm ngay trên bảng, đổi chỉ còn hai lần chạm.
- Thử thách ngày trên điện thoại: ô chọn ngày, tuần, nhóm nằm trên bảng xếp hạng, không phải cuộn hết bảng mới thấy.

## Đợt 224 (24/12)

- Bấm giờ trên điện thoại: mở "Tùy chọn" là thấy ngay lượt vừa giải với nút +2, DNF, Xóa lượt. Trước phải qua "Lượt gần đây" rồi mở menu của lượt (4 lần chạm, nay còn 2).
- Bấm giờ: "Tùy chọn" có thêm "Cài đặt đồng hồ", mở thẳng đúng nhóm (trước phải ra Cài đặt rồi tự chọn nhóm Bấm giờ).
- Bấm giờ trên điện thoại: trong "Tùy chọn", phiên, kiểu luyện (OLL, PLL...) và mục tiêu ngày là ô chạm thẳng thay cho danh sách xổ; có hàng "Phiên mới" tạo phiên một chạm.
- Rubik ảo: thêm nút "Hoa văn" cạnh nút đặt lại, mở mẫu chỉ còn hai chạm.
- Luyện ghi nhớ BLD: trong "Tùy chọn" của Bấm giờ (khối 3×3 và 3×3 BLD) có lối mở thẳng tới phần luyện, chỉ còn hai chạm thay vì đi qua Ôn tập, Thư viện, chọn bộ rồi cuộn.
- Trang Giải, màn làm theo: bộ đếm trên khối 3D ghi "Nước · 00 / 39" thay cho "Bước", để không lẫn với "Bước 1 / 6" của các giai đoạn bên cạnh.

## Thêm bảy phong cách giao diện (#541, 24/12)

- Cài đặt, mục Giao diện, phần Phong cách có thêm Khối đậm, Sổ tay, Điểm ảnh, Bản vẽ, Tờ báo, Đất sét và Kính mờ, mỗi kiểu có hình khối, phông chữ và hoạ tiết nền riêng, đủ bản sáng và tối.

## Phong cách giả lập hệ điều hành (#542, 24/12)

- Cài đặt, mục Giao diện, phần Phong cách chia hai nhóm "Sáng tạo" và "Hệ điều hành".
- Nhóm Hệ điều hành có iOS, Android, Windows 11, macOS, Windows XP và Windows 95, mỗi kiểu có nút, ô, thanh điều hướng và khung cửa sổ riêng.

## Phong cách Linux (#543, 24/12)

- Nhóm "Hệ điều hành" trong Cài đặt, mục Giao diện có thêm Ubuntu và KDE Plasma.

## Linh vật con giáp (#544, 24/12)

- Trang chủ có linh vật khối Rubik theo con giáp: năm nay là Ngựa Khối, từ Tết 6/2/2027 đổi sang Dê Khối.
- Linh vật lớn theo chuỗi ngày bấm giờ hoặc ôn công thức (7 ngày thành 2x2, 30 ngày thành 3x3), nghỉ vài ngày thì ngủ; chạm vào để xem chuỗi. Ẩn được trong phần tùy chỉnh bố cục trang chủ.

## Đủ 12 con giáp và kinh nghiệm cho linh vật (#545, 24/12)

- Linh vật có đủ 12 con giáp, tự đổi theo Tết âm lịch hằng năm.
- Bấm giờ, học bài và ôn công thức đều được cộng kinh nghiệm, khối càng khó càng nhiều; trang Bấm giờ báo số kinh nghiệm sau mỗi lượt và báo khi lên cấp.
- Linh vật lên cấp và lớn dần từ khối 1x1 tới 7x7, to hơn trên trang chủ; nghỉ vài ngày thì ngủ nhưng không mất cấp.

## Đổi tên linh vật (#546, 24/12)

- Linh vật con giáp được gọi là Bé Ngựa, Bé Dê, Bé Khỉ... thay cho "Ngựa Khối", "Dê Khối".

## Lì xì, ảnh khoe và chạy đua (#547, 24/12)

- Ngày nào có bấm giờ hoặc ôn công thức thì mở được một bao lì xì ở linh vật, bên trong là mũ, kính hay khăn cho nó mặc (12 món, đồng bộ theo tài khoản).
- Nút "Tạo ảnh khoe" tạo ảnh linh vật đang mặc đồ kèm cấp độ: điện thoại mở bảng chia sẻ, máy tính tải ảnh về.
- Lúc đang giải, linh vật chạy trên đường đua theo nhịp kỷ lục single; dừng đồng hồ thì biết nhanh hay chậm hơn bao nhiêu. Tắt được trong Cài đặt.

## Hết lóa màu khi tải lại trang (24/12)

- Tải lại trang là hiện ngay màu giao diện và màu dịp lễ đang dùng, không còn hiện giấy ấm mặc định rồi mới đổi.

## Tổng kết năm, ghép tranh và thách đấu (24/12)

- Menu Luyện tập có Tổng kết năm: một tấm ảnh gom số lượt giải, ngày luyện, chuỗi dài nhất, PB, Ao5 tốt nhất và cấp linh vật để lưu hoặc chia sẻ.
- Ghép tranh rubik: chọn một tấm hình, web chia thành các mặt 3x3 và chỉ chuỗi nước ngắn nhất để xếp từng mặt. Ảnh chỉ xử lý trên máy.
- Thách đấu bằng link (menu Cạnh tranh): gửi bạn bè cùng một scramble, thời gian của mọi người nằm ngay trong link.

## Góc vui và ghép tranh rõ hơn (24/12)

- Tổng kết năm và Ghép tranh chuyển sang một menu riêng là Góc vui (trên điện thoại nằm trong "Thêm"), không còn nằm chung với phần luyện tập.
- Bỏ Thách đấu bằng link vì trùng với phòng thi đấu; link `/challenge` cũ đưa về trang Thi đấu.
- Ghép tranh làm được hình nhiều chi tiết: chọn 10, 20, 30 hoặc 40 khối mỗi hàng (tối đa 60 hàng), kiểu "Rõ nét" phối màu theo độ sáng tối, kéo và phóng to để chọn phần muốn ghép.

## Bấm giờ relay (24/12)

- Trang Bấm giờ có thêm Relay 2-4, 2-5, 2-6, 2-7 trong ô chọn khối: một đồng hồ cho cả bộ, mỗi khối một scramble và hình xem trước.
- Kết quả relay có PB, Ao5, +2, DNF, xoá và xem lại scramble; tính riêng, không lẫn vào PB hay trung bình từng khối. Hiện lưu trên máy đang bấm.

## Hình xem trước case Roux (25/12)

- CMLL: hình chỉ tô 4 góc và tâm, các cạnh để xám vì CMLL không quan tâm tới chúng.
- LSE: hình có thêm cột hai cạnh dưới đáy (DB, DF), nên các case như D-Line không còn nhìn y như đã giải.
- UL/UR (4b): hình và scramble đặt UL, UR đúng chỗ theo tên case (công thức chỉ đưa hai cạnh xuống đáy chứ chưa giải xong).
- EO "U-Line": đổi sang công thức đúng case (hai cạnh UL, UR bị lật).
- Thư viện: ô nhóm Roux hiện hình case thật thay cho hình ba sọc.

## Sửa hai lỗi Sentry (#554, 25/12)

- Trình duyệt tự điền ô tìm kiếm (ví dụ ở trang WCA) không còn gây lỗi ở đồng hồ bấm giờ và trang chơi rubik ảo.
- Trình duyệt hoặc trình quét từ chối chạy ngầm (service worker) thì web bỏ qua, không còn báo lỗi.

## Relay đủ nội dung và ô chọn khối gọn hơn (25/12)

- Relay có thêm BLD 3-5, Mini Guildford, Guildford (mọi nội dung giải tốc độ, gồm cả Clock và FTO) và Tự chọn bộ khối; mỗi bộ có PB, Ao5 riêng.
- Ô chọn khối ở Bấm giờ xếp thành lưới ba cột, không còn phải cuộn dài; chọn Relay rồi chọn bộ ở ô bên cạnh.

## Ô chọn khối gom theo từng khối (25/12)

- Bấm giờ có hai ô chọn: ô đầu chọn khối, ô bên cạnh chọn kiểu giải (3x3: Thường, OH, BLD, FMC, MBLD; 4x4 và 5x5: Thường, BLD).

## Ba kiểu thanh điều hướng (25/12)

- Cài đặt, Giao diện có mục Kiểu thanh điều hướng: Gọn gàng (mặc định), Bấm giờ ở giữa, Cột bên trái.
- Gọn gàng: Bấm giờ bấm một lần là tới, WCA gộp vào Thi đấu.
- Bấm giờ ở giữa: nút Bấm giờ nổi ở giữa cả trên máy tính lẫn điện thoại.
- Cột bên trái: máy tính xếp các mục theo chiều dọc, điện thoại mở "Thêm" thành danh sách.
- Các trang thông tin chuyển vào menu tài khoản; trên điện thoại thông báo mới thu thành một dòng ở đầu "Thêm".

## Đợt 235 (25/12)

- Ôn tập: bảng "Chọn trường hợp" của các bộ nhỏ (2×2, Pyraminx, Skewb, Roux, 4×4, 5×5, FTO…) hiện thẳng mọi trường hợp, bớt một lần bấm mở nhóm.

## Nhắn tin, sửa hồ sơ và xem thành viên nhanh hơn (25/12)

- Danh sách Bạn bè có nút nhắn tin ngay trên từng dòng.
- Bấm vào ảnh đại diện ở trang Hồ sơ của mình là mở sửa hồ sơ.
- Bấm vào số thành viên ở trang nhóm là mở danh sách thành viên.
- Danh sách "Nhóm của bạn" có nút vào thẳng xếp hạng và thành viên của từng nhóm.
- Mở Cài đặt từ Bấm giờ trên điện thoại thì cuộn thẳng tới phần Bấm giờ.
- Đường dẫn Cộng đồng gõ sai hoặc đã cũ được đưa về đúng mục, không còn báo "Không tìm thấy người này".

## Đợt 239 (25/12)

- Bài F2L, OLL và PLL đầy đủ trong Lộ trình có nút "Luyện trong Ôn tập", bấm là mở đúng bộ đó.

## Nhập dữ liệu WCA chạy được trên máy chủ 1 GB (25/12)

- Bảng xếp hạng, kỷ lục và đề xáo WCA được cập nhật lại: việc nhập bản export trước đây bị tắt vì thiếu bộ nhớ.
- Nguyên nhân: các chuỗi được giữ lại kéo theo cả khối văn bản gốc trong bộ nhớ; nay chỉ giữ bản sao nhỏ.
- Việc nhập chạy trong một luồng riêng có giới hạn bộ nhớ, nên nếu lỗi thì web không sập.

## Màn làm theo trên điện thoại (25/12)

- Trang Giải: lời dặn xoay khối trước khi giải bị dãy nước che mất một nửa trên điện thoại. Nay viết gọn "Xoay trước z2 để Cross Trắng xuống dưới", đọc được trọn.

## Nút đóng thông báo trên điện thoại (25/12)

- Nút đóng của thông báo không còn là vòng tròn to đè lên chữ; dấu × giờ nằm gọn trong thông báo, sát mép phải.

## Thời gian trong danh sách viết gọn (25/12)

- Danh sách lượt giải ở Kết quả và ở Rubik ảo không còn số "00:" đứng đầu: lượt 2,21 giây hiện là "2.21", trên một phút vẫn là "1:05.20".

## Giải đã xong và xếp hạng WCA (25/12)

- Nút dưới giải đã kết thúc đổi thành "Xem từng vòng trên CFOP Solver" vì không còn gì trực tiếp.
- Tên dài trong xếp hạng WCA xuống dòng thay vì bị cắt.

## Chữ cái đại diện giống nhau ở mọi nơi (25/12)

- Người chưa có ảnh được vẽ cùng hai chữ cái (từ đầu và từ cuối của tên) ở menu, Hồ sơ, Cộng đồng và Thử thách ngày.
- Không còn lấy chữ số làm chữ cái đại diện.

## Cài đặt gập mở và Trang chủ gọn hơn (25/12)

- Điện thoại và máy tính bảng dọc: mỗi nhóm Cài đặt là một dòng, chạm vào thì mở ra, không phải cuộn dài.
- Trang chủ: khi không còn cần hỏi trình độ, hai nút "Mình mới chơi" và "Mình muốn nhanh hơn" chuyển vào Tùy chọn.

## Cubing Awards (26/12)

- Trang mới Cubing Awards (menu Thi đấu): giải cuối năm, gồm giải web trao và giải cộng đồng bầu.
- Web tự trao: nhanh nhất từng nội dung ở Thử thách ngày, chăm chỉ nhất, tiến bộ nhất, vua phòng thi và bài viết được yêu thích.
- Cộng đồng bầu 11 giải (cuber của năm, VĐV Việt Nam, cuber bứt phá, nữ cuber, người làm video, người đóng góp, khoảnh khắc của năm và bốn giải cube) từ 1/1 tới 15/1, số phiếu giữ kín.
- Quản trị viên thêm và bỏ đề cử ngay trên trang giải.
- Người thắng được ghi ở bảng vinh danh; người thắng giải web trao có danh hiệu trên trang cá nhân.

## Giải WCA trong Cubing Awards (26/12)
- Trang Cubing Awards có thêm mục WCA, tính từ kết quả thi đấu chính thức trong năm: cuber Việt Nam nhanh nhất từng nội dung, đi giải nhiều nhất, phá nhiều kỷ lục nhất, nhiều huy chương nhất, tiến bộ nhất 3x3, gương mặt mới; thế giới nhanh nhất từng nội dung và phá nhiều kỷ lục thế giới nhất.
- Khi thêm đề cử, quản trị viên có sẵn gợi ý từ số liệu WCA, bấm một cái là điền xong tên, lý do và đường dẫn hồ sơ WCA.
- Số liệu được tính trong lúc nhập bản export WCA; bản đang lưu được nhập lại một lần để có mục này.
- Sửa ô Phá nhiều kỷ lục: trước đó đếm cả những lượt không phải kỷ lục.

## Đề cử Cubing Awards 2026 (#570, 26/12)
- Mục Bình chọn của Cubing Awards có sẵn đề cử năm 2026 cho các hạng mục (riêng Pyraminx của năm còn trống); bầu từ 1/1 tới 15/1/2027.

## Cubing Awards: ghi rõ năm (#571, 26/12)
- Ô thành tích nhanh nhất của người Việt ở mục WCA ghi rõ năm trên tiêu đề, để không nhầm với kỷ lục mọi thời đại.

## Cubing Awards: phần thưởng và điều kiện bầu (26/12)
- Người thắng giải web trao nhận thông báo, ảnh chứng nhận để tải về hoặc chia sẻ, và một món đồ riêng cho linh vật: cúp vàng (nhanh nhất), khăn lửa (chăm chỉ), mầm tiến bộ (tiến bộ), vương miện (vua phòng thi), kính gọng vàng (bài viết được yêu thích).
- Đề cử thắng bầu chọn có ảnh vinh danh ai cũng tải được.
- Người đi bầu nhận huy hiệu "Đã bầu" trên trang cá nhân, bầu trúng thêm huy hiệu "Bầu trúng" (hiện sau khi công bố).
- Bỏ phiếu cần liên kết Google, Facebook, WCA hoặc chơi Thử thách ngày từ 3 ngày (vẫn cần tài khoản đủ 3 ngày).

## Đoán podium giải Việt Nam (26/12)
- Trang mới Đoán podium (menu Thi đấu): đoán top 3 từng nội dung ở các giải WCA tại Việt Nam, đổi được tới khi vòng đầu tiên bắt đầu.
- Web tự chấm theo WCA Live khi vòng chung kết nhập xong (không có thì lấy kết quả chính thức): đúng người đúng hạng 3 điểm, sai hạng 1 điểm, trúng trọn cả ba thêm 2 điểm.
- Bảng xếp hạng người đoán chung và theo giải, danh hiệu trên trang cá nhân, thông báo khi dự đoán được chấm. Không dính tiền hay quà.

## Sổ khối (#574, 26/12)
- Trang mới Sổ khối (menu Luyện tập): thêm những con khối đang chơi, xem PB, Ao5, Ao12 riêng cho từng con.
- Bấm giờ có ô chọn khối đang cầm (điện thoại nằm trong Tùy chọn); lượt giải nhớ khối đã dùng, sửa lại được trong hộp sửa lượt.
- Ghi ngày bôi trơn, chỉnh lực cho từng con, kèm ghi chú và số lượt đã giải từ lần gần nhất.
- Sổ khối đồng bộ theo tài khoản và đi kèm file sao lưu; lượt giải cũ giữ nguyên.

## Lộ trình sau sub 30 (26/12)
- Lộ trình 3×3 có thêm ba chặng 4, 5, 6 với mốc Ao5 dưới 25, 20 và 15 giây đo ở Bấm giờ: đủ PLL và OLL, cross không cần nhìn, look-ahead, chèn slot sau, XCross, keyhole và pseudoslot, Winter Variation, COLL.

## Dự đoán trước giải (26/12)
- Trang giải WCA chưa kết thúc có tab Dự đoán: từ lượt bấm giờ 90 ngày gần đây, ước tính khả năng qua cutoff, phá PB và khoảng hạng ở vòng 1; dưới 12 lượt thì không đoán.

## Giải CLB offline (26/12)

- Trang nhóm có mục Giải CLB: chủ nhóm và quản trị viên tạo giải, chọn nội dung và thể thức (Ao5, Mo3, Bo3), thêm người thi bằng tên (không cần tài khoản).
- Nhập giờ tại chỗ (gõ liền số, chọn +2, DNF, DNS), web tự tính trung bình và xếp hạng theo luật WCA; người xem thấy thứ hạng tự cập nhật.
- Giải ghi rõ là không chính thức, không tính vào WCA.

## Sửa lỗi kết quả thi đấu (26/12)

- Giải CLB: hai người cùng nhập giờ cho một người thi thì giữ cả hai ô; cùng sửa một ô thì người lưu sau được báo xung đột.
- Giải CLB: thêm người cùng lúc không còn vượt giới hạn 100.
- Phòng thi: khán giả không còn chiếm chỗ người thi; hai người cùng giành chỗ cuối chỉ một người vào được.
- Bảng xếp hạng bạn bè và nhóm không còn tính lượt trong phiên luyện thuật toán thành kỷ lục.

## Cài đặt local và dự đoán Ao5 (26/12)

- Database local chuyển sang MySQL 8.4 nên cài mới chạy hết migration; volume MariaDB cũ được giữ nguyên, có hướng dẫn chuyển dữ liệu.
- Tab Dự đoán nói rõ khả năng có average khi hay DNF, số lượt không DNF trong mẫu và cảnh báo khi độ tin cậy thấp.

## Đồng bộ app điện thoại, ảnh chat, quyền riêng tư (26/12, PR #579)

- App Android/iOS đồng bộ được lịch sử giải dài (trước đây bản nén bị chặn).
- Gửi được ảnh trong chat (trước đây ảnh lớn hơn khoảng 75 KB bị từ chối).
- Chính sách riêng tư ghi đúng giới hạn lưu trên máy và trên đám mây.

## Sửa mất dữ liệu và đồng bộ (26/12)

- Đổi tài khoản khi bộ nhớ trình duyệt đầy: dữ liệu của tài khoản trước không còn bị gán sang tài khoản mới; chưa tách được thì web dừng lại và báo, không hiện và không đồng bộ.
- Xoá nhiều lượt rồi đồng bộ với máy khác không còn bị sống lại (nhớ tới 10.000 lượt đã xoá thay vì 100).
- Lượt vừa thêm không còn bị huỷ gửi lên mây khi trang vẽ lại; máy chủ lỗi tạm thời thì tự gửi lại.
- Bấm giờ: số dừng hiện ngay cả khi lịch sử có cả chục nghìn lượt.

## Sửa hồi quy sau audit (#583, 26/12)

- Đổi tài khoản trong lúc đồng bộ gặp xung đột: phản hồi cũ không ghi vào vùng dữ liệu của tài khoản mới.
- Khi bộ nhớ trình duyệt đầy, không báo lưu thành công nếu chưa ghi được lượt giải; giữ dấu xoá để lượt đã xoá không tự quay lại.
- Không tạo phiên bấm giờ vượt giới hạn 100; lượt luyện vẫn không được tính thành PB khi thiếu thông tin phiên.
- Giải CLB giữ các ô 4–5 khi đổi Ao5 sang Mo3/Bo3; cửa sổ nhập kết quả cũ được yêu cầu tải lại thay vì ghi mất dữ liệu.
- Phòng thi giữ vòng đang mở nếu tạo vòng mới thất bại; việc chuyển vòng được thực hiện trọn vẹn trong một giao dịch.
- PWA tải sẵn file bộ giải WASM khi cài bộ nhớ đệm, hỗ trợ lần giải đầu tiên khi offline sau khi cache hoàn tất mà không cần khởi tạo bộ giải trước.
- Công cụ benchmark video tính điểm 0 cho prediction bị thiếu và hỗ trợ chế độ kiểm tra tự động trả mã lỗi khi không đạt ngưỡng.

## Rubik Coach MVP (#584, 26/12)

- Thêm Rubik Coach với thống kê lượt giải 3×3 trong 30 ngày, so sánh 2 tuần, tỷ lệ +2/DNF và kế hoạch luyện tập.
- Gợi ý ưu tiên giai đoạn CFOP khi có đủ dữ liệu đo, hoặc luyện giảm hình phạt; không suy diễn split từ thời gian tổng.
- Phân tích trên thiết bị, không yêu cầu API AI, không tính lượt luyện riêng và dữ liệu video chưa xác minh.

## Tìm tính năng và điều hướng đa thiết bị (#585, 27/12)

- Thêm danh mục tìm tính năng trên máy tính, máy tính bảng và điện thoại, với 71 điểm vào theo quyền và thiết bị, tìm không dấu bằng tiếng Việt hoặc từ khóa tiếng Anh.
- Mở danh mục rồi chọn tính năng (2 thao tác), hoặc lọc rồi chọn (3 thao tác); đi thẳng đến nhiều nhóm ôn tập, bảng xếp hạng, cài đặt và lịch sử.
- Giữ nguyên quyền truy cập, xác thực và luồng bấm giờ; kiểm tra giao diện ở năm kích thước màn hình.
- Sửa hẹn giờ lưu lượt giải sau khi rời trang hoặc ẩn ứng dụng: hủy callback thừa, vẫn giữ lượt giải đã hoàn thành; kiểm thử không giữ listener của đồng hồ cũ.

## Ghi mốc CFOP thủ công khi bấm giờ (#586, 27/12)

- Bật tùy chọn ghi mốc cho khối thường 3×3, dùng phím S hoặc nút chạm để đánh dấu Cross, F2L và OLL; dừng lượt giải như thường để tính PLL.
- Chỉ dùng dữ liệu bốn mốc dương và nhất quán, không suy diễn lượt thiếu mốc, bị hủy hoặc bị phạt. Coach đọc được mẫu đã lưu mà không thay đổi PB/Ao5 hay dữ liệu máy chủ.
- Tắt mặc định; không ảnh hưởng cách bấm giờ thông thường và không bật trong phiên luyện riêng hoặc thể thức khác.

## Đo chất lượng nhận diện video độc lập (#587, 27/12)

- Benchmark chế độ đọc mù không nhận scramble/hướng cầm từ đáp án; lưu trạng thái và chuỗi nước đi thực do engine dự đoán, kiểm tra từ trạng thái đầu độc lập.
- Phân biệt kết quả thiếu, lỗi, hủy và đọc được; chế độ kiểm tra nghiêm trả lỗi nếu không đạt, không loại mẫu thất bại khỏi báo cáo.
- Bổ sung chẩn đoán độ phủ, phase, confidence và sai lệch thời gian khi có nhãn; chưa dùng dữ liệu video chưa xác minh để đánh giá Coach hoặc tuyên bố độ chính xác trên video thật.

## Mục tiêu luyện tuần trong Rubik Coach (#588, 27/12)

- Chọn Sub-20, Sub-15 hoặc Sub-10 để theo dõi số lượt dưới mốc, trung bình hợp lệ và tiến bộ trong hai tuần liên tiếp; giữ lựa chọn trên trình duyệt.
- Chỉ đánh giá đạt mục tiêu khi có ít nhất 10 lượt giải 3×3 đủ điều kiện, 80% số lượt và trung bình hợp lệ thấp hơn mốc. +2 cộng vào thời gian; DNF là lượt chưa đạt; không tính lượt luyện riêng hoặc video chưa xác minh.
- Tiêu chí tuần là gợi ý luyện tập, không phải Ao5/PB chính thức. Nút chạm và bàn phím dùng trực tiếp trên trang Coach; không đổi đồng bộ hoặc dữ liệu máy chủ.

## Vùng chạm ổn định và điều hướng đa thiết bị (#589, 27/12)

- Nút và tab trên màn hình cảm ứng không còn tự co nhỏ khi chạm; phản hồi màu theo giao diện, giữ focus bàn phím.
- Giữ mặc định vùng chạm 44px, không ghi đè kích thước lớn hơn đã thiết kế; bổ sung mức tối thiểu cho điều khiển nhỏ ở bài luyện, menu, chat, bảng tin.
- Kiểm tra lối Tìm tính năng trên điện thoại ngang và tablet có thanh điều hướng trái; bổ sung test vùng chạm cả lúc nhấn và kích thước nút ghi mốc 48px.

## Bố cục làm theo lời giải trên điện thoại ngang (#590, 27/12)

- Khi xoay ngang màn hình cảm ứng đủ rộng, dùng hai cột 5:7 với khối 3D gọn trong tầm nhìn và bảng lời giải rộng hơn; giữ bố cục dọc và máy tính như trước.
- Mở danh sách bước rồi chọn trực tiếp giai đoạn CFOP có nước xoay (hai thao tác), không cần đi qua từng bước; báo cáo đầy đủ giữ cả giai đoạn 0 nước.
- Kiểm tra kích thước vùng chạm, tràn ngang, vị trí khối 3D, và giữ tiến độ khi xoay giữa điện thoại dọc/ngang và tablet.

## Đối chiếu video với lượt Timer đã có (#591, 27/12)

- Từ Kết quả, chọn lượt giải 3×3 thường đủ điều kiện rồi mở Đối chiếu video để chọn file đúng lượt, xác nhận hướng cầm và đọc chuỗi nước với scramble đã ghi.
- Hiện thời gian Timer riêng với thời gian video ước tính; xem lưới màu dự kiến, tua và sửa nước xoay. Kiểm tra chuỗi giải được scramble không có nghĩa là video hay từng nước đã được xác minh.
- Bản xem thử chỉ chạy trên thiết bị, không lưu video, không tạo lượt mới, không sửa lịch sử hay bản nháp Video độc lập, không dùng dữ liệu chưa xác minh trong Coach.

## Mở chi tiết lượt giải trên mọi bố cục (#592, 27/12)

- Sửa trường hợp ẩn khung chi tiết trên tablet ngang khiến không thể mở lượt giải hoặc đối chiếu video. Nếu không có khung ghim, chọn lượt mở hộp thoại riêng; khung đang hiển thị vẫn cập nhật trực tiếp.
- Thêm nút đóng 44×44px có nhãn, hỗ trợ Escape và đưa focus về đúng dòng đã mở, kể cả khi chạm.
- Kiểm tra điện thoại 320px, tablet dọc/ngang, bố cục máy tính tùy chỉnh, giữ nguyên dữ liệu lịch sử.

## Vòng luyện có ghi nhận trong Rubik Coach (#593, 27/12)

- Bắt đầu bài luyện F2L/OLL/PLL từ Coach, xác nhận thiết lập Timer và ghi 10 lượt case hợp lệ vào phiên luyện riêng; chỉ đếm bản ghi đúng nguồn, case và phiên, không tính việc chỉ mở bài. DNF không tăng tiến độ.
- Chủ động bắt đầu đo lại 3×3 thường; hiện trung bình khi có ít nhất 5 lượt hợp lệ, so giai đoạn trước/sau khi đủ 5 lượt có mốc nhất quán cùng cách đo ở mỗi bên. Không suy diễn tác động của bài luyện hay mức thành thạo.
- Giữ lựa chọn vòng trên thiết bị theo chủ dữ liệu, hỗ trợ tiếp tục/kết thúc; yêu cầu thiết lập chỉ dùng một lần, hủy không đổi Timer, không tự bấm giờ hoặc làm mất lượt đang giải. Không đổi dữ liệu đồng bộ, PB/Ao5 hay schema lịch sử.

## Một chạm thử lời giải CFOP cho người dùng mới (#594, 27/12)

- Thêm nút Thử giải mẫu CFOP trên trang chủ khi chưa có lượt giải, bài học hoặc chọn lộ trình; không cần Rubik thật, đăng nhập hay nhập dữ liệu.
- Dùng scramble mẫu cố định với bộ giải WASM thật và mở hướng dẫn từng nước, có thể quay về nhập scramble của mình qua bước hiện có. Không ghi lượt bấm giờ, ghi đè bản tô màu hay thay đổi lộ trình.
- Kiểm thử tiếng Việt/Anh, màn hình điện thoại/tablet/máy tính, cảm ứng và bàn phím; giữ nguyên lối Giải khối và Bấm giờ thông thường.

## Cache worker ổn định khi cập nhật phiên bản (#595, 27/12)

- Sửa alias worker Cubing có tên cố định nhưng trỏ đến chunk đã đổi theo bản build: HTTP xác thực lại bằng ETag và Workbox dùng revision theo nội dung, tránh tiếp tục sử dụng worker cũ sau cập nhật.
- Giữ cache dài hạn cho tài nguyên có hash và toàn bộ 324 mục precache, gồm solver WASM; không cắt tính năng ngoại tuyến.

## Báo lỗi theo ngữ cảnh, bảo vệ quyền riêng tư (#596, 27/12)

- Khi giải khối hoặc tạo scramble ở Bấm giờ lỗi, mở form báo lỗi trống trong tab mới sau một thao tác, chọn đúng khu vực; không sao chép nội dung lỗi, scramble, lượt giải hoặc đường dẫn đang mở.
- Mặc định không đính kèm thông tin thiết bị, người dùng tự chọn. Cảnh báo dữ liệu tự điền sẽ được chuyển sang GitHub khi mở và issue công khai khi đăng; không tự gửi.
- Ổn định kiểm thử bố cục Solver: đo khối và bảng hướng dẫn cùng khung hình khi cuộn; giữ nguyên tiêu chí kích thước, không tràn ngang và không chồng lấn.

## Tải trang và hướng dẫn khách mới (#597, 27/12)

- Chỉ tải khung chat nổi sau khi có tài khoản đăng nhập xác nhận; khách chưa đăng nhập không yêu cầu 4 chunk JavaScript của khung chat khi khởi động. Mô hình đồ thị build giảm khoảng 138 KB thô; giữ nguyên 325 mục precache PWA, không khẳng định giảm tổng lưu lượng cài đặt hay độ trễ thực tế.
- README tiếng Việt và tiếng Anh bổ sung cách thử lời giải, bấm giờ, xem Coach và gửi phản hồi an toàn; làm rõ nhận diện video đang thử nghiệm, kiểm tra liên kết nội bộ.

## Lối vào Giải của tôi (#598, 27/12)

- Menu tài khoản và Tìm tính năng mở thẳng màn hình Giải của tôi (2–3 thao tác) dù khối này bị ẩn trong bố cục Hồ sơ. Link hash cũ vẫn hoạt động; bố cục đã lưu không thay đổi.
- Chưa liên kết WCA ID có hướng dẫn về Hồ sơ để liên kết, khách vẫn phải đăng nhập. Chỉ hiển thị dữ liệu được phép, không tự sửa tài khoản hoặc giải đấu. Thêm kiểm thử bàn phím/cảm ứng trên bốn kích thước màn hình.

## Sửa nhận diện tự động khi nhập lời giải (27/12)

- "Nhận diện tự động" (Cross, F2L, OLL, PLL) chạy đúng theo thế cầm của khối xem trước (màu cross ở dưới), cùng thế với lúc kiểm khi lưu; trước đây tính theo thế trắng ở trên nên thường không nhận ra gì.
- Xoay khối (x, y, z), nước rộng và lát giữa trong lời giải không còn làm mất nhận diện.
- Lượt smart cube: xem lại, chia sẻ và sửa lượt dùng đúng thế cầm trắng ở trên, xanh lá ở trước.
- Ô dán nhanh lời giải nhận phím Enter; nút "Add" đổi thành "Thêm".

## Đề cử Pyraminx của năm (27/12)

- Cubing Awards 2026 có ba đề cử cho Pyraminx của năm: MoYu WeiLong, QiYi M Pro, DaYan V3.
- Luật của hạng này đổi thành "Pyraminx đáng dùng nhất trong năm" vì 2026 gần như không có mẫu đua mới ra.

## Link chia sẻ trong app Android, iOS (27/12)

- Link chia sẻ từ app (phòng thi, bài viết, sự kiện nhóm, replay, lời giải, mẫu Rubik ảo, thử thách ngày, phân tích video) giờ trỏ về web thật thay vì https://localhost.

## Icon app Android, iOS (27/12)

- Icon và màn hình chào của app đổi sang bốn ô màu giống web (trước là khối Rubik trên nền tím).

## Sáu nhóm tính năng chuyên sâu – đợt 1 (#599, 27/12)

- Coach: nhận diện case OLL/PLL chậm hơn trên dữ liệu Smart Cube đã đối chiếu trạng thái, mốc và số mẫu; mở đúng case để luyện. Không suy diễn thiếu mốc hoặc kết quả video.
- Bộ giải: tùy chọn tính phương án Cross/XCross thứ hai từ cùng trạng thái; kiểm chứng từng nước, thuật toán sao chép và xuất JSON theo đúng hướng cầm, theo dõi chỉ số khách quan. Hủy tác vụ đúng lượt, không ghi đè đầu vào mới.
- Video: chỉ số ETM/STM, rotation, thời gian và khoảng trống timestamp sau xác nhận của người dùng; thao tác không đổi nước không hủy xác nhận. Không đồng nghĩa nhận diện chính xác video thật hoặc sửa lịch sử.
- Thi đấu: lõi quy tắc Elo và điều kiện Ranked nghiêm ngặt, xử lý trùng vé/phòng; chưa bật xếp hạng hoặc thay đổi database.
- Thống kê: ước tính điều kiện Ao5 kế tiếp từ bốn lượt cố định và mẫu lịch sử cùng phiên, áp dụng WCA +2/DNF. Không bảo đảm kết quả tương lai; điểm vào trực tiếp từ Kết quả/Tìm tính năng.
- Cộng đồng: lọc cuber cùng tỉnh/thành từ thông tin công khai tự nguyện, giới hạn truy vấn và kiểm tra quyền riêng tư/chặn; không tự chia sẻ vị trí hoặc kết bạn.
- Khi sửa thật sự scramble hoặc thuật toán của lượt Smart Cube, bỏ mốc thời gian đo từ chuỗi cũ; giữ tổng thời gian và dữ liệu không liên quan, tránh gợi ý OLL/PLL dựa trên bằng chứng sai.

## Coach và Thống kê chuyên sâu – đợt 2 (#605, 27/12)

- Coach: luyện Cross bằng đồng hồ riêng với scramble thật, xác nhận hoặc DNF; tách khỏi PB/lịch sử. Hoàn thành 10 lượt đúng rồi đo lại bằng 5 lượt giải đầy đủ cùng phương pháp.
- Coach: phân tích mốc cặp F2L đã xác minh, đếm việc làm lại, chỉ nêu công thức cặp cuối khi đối chiếu duy nhất; kế hoạch tuần dựa trên mục tiêu và dữ liệu thật, không tự chuyển dữ liệu khách sang tài khoản.
- Thống kê: độ ổn định theo sự kiện/thời gian với trung vị, khoảng tứ phân vị và DNF; so sánh 50 lượt gần nhất với mẫu trước đó không trùng nhau.
- Tổng kết năm: so sánh cùng phần thời gian đã qua, xuất CSV số liệu tổng hợp; không xuất danh sách lượt cá nhân.
- Luyện case: xu hướng thời gian theo case đã ghi nhận, cùng phiên và nguồn, có đủ số mẫu; không suy diễn người dùng đã thực hiện đúng công thức vật lý.
- Ước tính mục tiêu tuần chỉ xuất hiện khi dữ liệu đủ và hai giai đoạn kiểm tra quá khứ tốt hơn đường cơ sở; nếu thiếu bằng chứng, chỉ trình bày số liệu lịch sử. Giữ đường dẫn từ Tìm tính năng và bố cục thích ứng.
- PWA: kích hoạt bản mới sau khi precache hoàn tất dù còn tab cũ đang mở; không tự tải lại trang hay xóa lịch sử. Sau khi lưu lượt, người dùng tải lại để mở tính năng mới thay vì bị giữ ở ứng dụng cũ.

## Bộ giải nâng cao và Phân tích video – đợt 3 (#606, 27/12)

- Bộ giải: nhập lời giải của mình, xác minh trên cùng trạng thái/hướng cầm rồi đối chiếu mốc CFOP, nước đi và cặp bị phá lại; không suy diễn thời gian hay kỹ năng từ số nước.
- Học F2L: bài tập Keyhole có trạng thái kiểm chứng và từng bước tương tác, mở trực tiếp qua Tìm tính năng (73 mục).
- Bộ giải: tạo thuật toán viết không có phép xoay cả khối tương đương, kiểm tra hoán vị sticker và hướng cầm cuối; chỉ hỗ trợ sao chép ký hiệu, không bảo đảm fingertrick hoặc regrip.
- Video: so sánh lời giải ghi nhận với phương án bộ giải từ cùng trạng thái đã xác minh; đọc dữ liệu cục bộ, không sửa PB/lịch sử hoặc tự ghi kết quả.
- Video: bổ sung kiểm tra hỗ trợ định dạng, metadata, tua có thể hủy; đồng bộ khối 2D/3D với nước đã ghi hoàn tất. Đây là trạng thái dựng lại từ nhật ký, không phải camera trực tiếp nhận biết sticker.
- Công cụ kiểm định video cục bộ chuẩn hóa dữ liệu, xác minh trạng thái/metadata và hai người đánh giá độc lập; phân biệt mẫu tổng hợp và video thật. Chưa tuyên bố độ chính xác nhận diện video thật khi thiếu dữ liệu và đánh giá.

## Thi đấu và Cộng đồng – đợt 4 (#607, 27/12)

- Xây dựng lõi lập kế hoạch ghép đấu Ranked: ghép người đủ điều kiện theo thời gian chờ và mức Elo tương thích, chấp nhận hai phía, hết hạn/huỷ và chặn trùng. Đây chưa phải hệ thống thi đấu trực tuyến hoạt động.
- Xây dựng lõi điều phối ba lượt có scramble chung từ máy chủ, mã lượt hiện tại, kiểm tra kết quả và hết thời gian thì hủy không tính Elo; chưa bật ghi điểm thực tế.
- OLL/PLL: mở thảo luận đúng case từ thư viện/học tập, bài viết chỉ gửi khi người dùng chủ động nhập và xác nhận; quyền hiển thị theo tài khoản hiện tại.
- Giải CLB: chế độ kết quả chỉ xem, liên kết chính xác nội dung thi đang chọn, người quản lý có thể xem thử rồi trở về màn nhập; quyền xem không thay đổi khi chia sẻ. Liên kết native dùng địa chỉ web thật, không phải localhost.

## Luyện tập chuyên sâu và kiểm chứng dữ liệu – đợt 5 (#608, 27/12)

- Coach: mở Bấm giờ đúng case F2L/OLL/PLL được đề xuất sau xác nhận, giữ case đó trong lượt truy cập Timer, thoát khi chọn chế độ khác. Tiến độ 7 ngày chỉ tính lượt luyện đúng case đã ghi, không tính PB hay suy diễn hiệu quả.
- Học F2L: thêm bài Pseudo F2L cụ thể đã kiểm chứng, ghép cả hai slot trước và giữ Cross/cặp sau; cho phép chuyển Keyhole/Pseudo với trạng thái từng bước, không khẳng định giải mọi bài multislot.
- Thống kê năm: đối chiếu mức thay đổi trung vị của từng nội dung thi với chính nội dung đó ở kỳ trước, đủ số mẫu mới hiển thị, không so trực tiếp thời gian giữa các nội dung.
- Tìm tính năng: mở thẳng Xu hướng luyện case, không khởi động Timer/relay hoặc đổi lựa chọn và lịch sử; cả hai mục mới đều có liên kết trực tiếp (75 mục).
- Kiểm định video: loại clip có thời lượng container hoặc PTS tích lũy không khớp số frame mà engine đọc; chuẩn hóa video-only CFR khi cần, không đồng nghĩa đã chứng minh nhận diện video thật.

## Cải thiện Bảng kết quả và Ranked (#609, 27/12)
- Bảng kết quả giải CLB hiển thị trọn tên dài và tự xuống hàng các lượt giải trên điện thoại/tablet; desktop giữ bố cục một hàng.
- Củng cố bộ quy tắc Ranked: lệnh không hợp lệ không được tính là chấp nhận ghép cặp (kiểm thử nội bộ, chưa mở xếp hạng trực tuyến).

## Kiểm chứng chức năng chuyên sâu – đợt 8 (#612, 27/12)
- Coach: chỉ tính lượt luyện đúng case nếu scramble đã lưu khớp công thức catalog và AUF hợp lệ, tránh tính nhầm khi sửa tag; không khẳng định kỹ năng vật lý.
- Bộ giải: kiểm tra trạng thái Cross/các cặp thực tế và loại mở đầu được yêu cầu trước khi chấp nhận phương án so sánh; giữ phương án fallback hợp lệ.
- Kiểm định video: chốt SHA-256 nhãn/video và toàn bộ thành viên từng split; không loại mẫu lỗi khỏi mẫu số, không chấm dự đoán thuộc bản tập dữ liệu cũ. Dữ liệu synthetic không chứng minh độ chính xác trên video thật.
- Thống kê Timer: so sánh cùng phần thời gian đã qua giữa tuần/tháng này và kỳ trước; xử lý kỳ ngắn hơn, giờ địa phương và lượt phạt.
- Cộng đồng: gợi ý cùng tỉnh/thành chỉ dùng thông tin hợp lệ đã công khai tự nguyện, kiểm lại quyền hiển thị trước khi trả kết quả; giữ lý do nhóm/WCA độc lập.

## Đợt 9: Kiểm tra tính toàn vẹn chức năng (#613, 27/12)
- Coach: Chu kỳ luyện F2L/OLL/PLL chỉ tính các scramble thực sự phù hợp case đã gắn, không chỉ dựa vào nhãn sửa tay.
- Solver: Nhận đúng ký hiệu quay một, hai và ba phần tư vòng có dấu nghịch; kiểm lại trạng thái khi mở scramble chia sẻ.
- Video: Benchmark known/blind không tính kết quả có mốc nước đảo, chồng lấn hoặc vượt clip; chưa phải bằng chứng độ chính xác nhận diện thực.
- Ranked (nội bộ): Kiểm tra thời hạn hủy và thời điểm đóng lượt trùng kết quả cuối; không mở xếp hạng công khai.
- Analytics: Hành trình PB dùng quy tắc phần trăm giây WCA, bỏ lượt không hợp lệ, bị xóa hoặc trùng.
- Cộng đồng: Gợi ý cùng giải chỉ dùng WCA ID đang liên kết ở cả hai phía; phản hồi cũ không ghi lại dữ liệu đã hủy hoặc đổi liên kết.

## Đợt 10: Tính toàn vẹn luồng luyện tập và kết quả (#614, 27/12)
- Smart Cube: Hủy lượt đang dang dở khi mất kết nối, đổi mục tiêu hoặc move lỗi; đọc lại trạng thái thật trước khi bắt đầu lượt mới.
- Solver: Dừng hẳn worker khi hết thời gian, hủy yêu cầu cùng hàng đợi và tạo worker mới cho lần thử sau.
- Video: Benchmark tính lỗi các nước thừa tự triệt tiêu dù trạng thái cuối vẫn đúng; giữ tương đương ký hiệu hợp lệ, không suy ra độ chính xác nhận diện vật lý.
- Analytics: Ao5/Ao12 của chi tiết lượt và CSV tính theo đúng loại khối, phiên đã lưu; không trộn lượt luyện case hoặc phiên khác.
- Cộng đồng: Ao5/Mo3 chưa đủ lượt không có hạng; giữ xếp hạng Bo3 có lượt hợp lệ và kết quả DNF đã hoàn thành.

## Đợt 11: Chính xác bằng chứng và quyền riêng tư sự kiện (#615, 27/12)
- Smart Cube: Nhận đúng mốc kết thúc khi nhiều move đến liền nhau; không gộp nước sau khi đã giải vào lượt cũ.
- Solver: So sánh chỉ chấp nhận đúng tên slot F2L đã giải, kiểm tra theo hướng Cross gốc và ràng buộc chọn/bỏ slot.
- Video: Bộ kiểm thử frozen phân biệt đúng known/blind và metadata đầu vào; không tính dự đoán sai nguồn hoặc chế độ.
- Analytics: Tiến độ mục tiêu và chuỗi ngày không đếm lượt có thời gian trong tương lai, trùng hoặc đã xóa.
- Cộng đồng: Người đã rời nhóm mất quyền chỉnh/xóa sự kiện và không nhận thông báo riêng tư mới; vẫn hủy RSVP của chính mình mà không lộ số người tham gia khi không có quyền xem.

## Đợt 12: Mốc CFOP và quyền ghi sự kiện (#616, 27/12)
- Coach: Chỉ nhận mốc OLL khi 4 cặp F2L cùng được giải tại đúng trạng thái; loại bằng chứng phase của Smart Cube có trace giữ lại nhưng mâu thuẫn với replay, không thay đổi tổng thời gian hoặc dữ liệu lịch sử không còn mốc nước.
- Cộng đồng: Kiểm tra quyền hiện tại và sửa/xóa sự kiện trong cùng giao dịch; người vừa mất quyền không thể ghi bằng quyền cũ, không gửi thông báo cho thao tác bị từ chối.

## Đợt 13: Kiểm tra phương án dự phòng và tuần theo múi giờ (#617, 27/12)
- Solver: Phân biệt đúng kết quả Cross dự phòng với trạng thái không tìm được opening nâng cao, theo tùy chọn Find result của yêu cầu ban đầu.
- Analytics: Tuần lịch sử bắt đầu đúng sáng thứ Hai theo múi giờ địa phương, thống nhất với Timer cả ngày đổi giờ mùa hè.

## Đợt 14: Kiểm tra bằng chứng lưới Rubik trong video (#618, 27/12)
- Video: Bộ theo dõi không còn nhận nhầm vùng tối trơn thành khối Rubik chỉ vì đã tìm thấy khối ở frame trước; kiểm tra tương phản lưới/tâm ô tại bước chấp nhận cuối. Không thay ngưỡng tìm kiếm và chưa khẳng định nhận diện video thực tế.
- Video: Lấy mẫu màu ở vùng trung tâm theo phép chiếu riêng từng mặt, tránh lẫn đường lưới ở mặt nghiêng; kiểm thử độc lập đạt nhưng video holdout vẫn chưa dựng được lời giải.
- Tài khoản: Khóa tài khoản và thu hồi phiên đăng nhập trong cùng giao dịch; kiểm tra lại trạng thái tài khoản khi cấp phiên, không phát hành phiên mới cho tài khoản đã khóa/xóa và giữ đúng giới hạn 10 phiên khi truy cập đồng thời.

## Đợt 15: Bằng chứng so sánh Solver và giai đoạn lịch sử (#619, 27/12)
- Solver: So sánh phương án opening chỉ khi cùng yêu cầu last layer ban đầu; vẫn chấp nhận fallback thực tế hợp lệ và không thay lời giải đang xem nếu metadata không đủ để so sánh.
- Analytics: Chỉ tính thời gian nhận diện/thực hiện theo phase khi replay hợp lệ từ scramble và có mốc nước đầy đủ, không tạo số liệu PLL từ trace chưa giải xong hoặc sai thứ tự mốc; giữ nguyên tổng thời gian và phân tích split thủ công.

## Đợt 16: Tối ưu tính điểm tư thế Video Analyzer (#620, 27/12)
- Video: Tái sử dụng điểm lưới và các phép tính góc xoay chung khi đánh giá tư thế, giữ nguyên phép tính điểm, ngưỡng, kết quả sticker và cơ chế nhận diện; bộ dữ liệu giả lập độc lập cho thấy thời gian tìm tư thế mới giảm, không khẳng định tăng độ chính xác hoặc toàn bộ video nhanh hơn.
- Coach: Kết quả đo lại sau bài luyện chỉ tính lượt giải bắt đầu sau mốc đo lại cho cả Cross/F2L/OLL/PLL; không lấy lượt đã bắt đầu trước hoặc đúng mốc làm bằng chứng tiến bộ, không thay đổi kết quả giải và số lượt luyện.

## Đợt 17: Kiểm tra quyền nhận thông báo sự kiện khi gửi (#621, 27/12)
- Cộng đồng: Kiểm tra lại quyền thành viên hoặc RSVP ngay trước từng lượt đẩy thông báo sự kiện đủ điều kiện; nếu sự kiện đã bị xóa, người nhận mất quyền hoặc không thể xác minh, bỏ qua lượt gửi còn chờ. Không thay đổi thông báo thường hoặc giờ yên lặng; không thu hồi thông báo đã được gửi.
- Solver: Khi so sánh phương án, kiểm tra từng giai đoạn F2L có tên đã giải đúng cặp mới và giữ Cross cùng các cặp đã giải trước đó; vẫn chấp nhận cặp giải thêm hợp lệ, không thay đổi replay thông thường.
- Analytics: Tính trung bình Cross, F2L, OLL và PLL trên cùng nhóm lượt giải 3×3 có bốn mốc đo đầy đủ, nhất quán; không trộn các số trung bình từ lượt đo thiếu, giữ nguyên dữ liệu gốc.

## Đợt 18: Giữ bằng chứng video khi các mặt bị che khác nhau (#622, 27/12)
- Video: Không gộp hai quan sát không có sticker đọc được chung thành cùng trạng thái; bộ tìm lời giải cân nhắc cả chuyển động và đứng yên, đánh dấu nước liên quan để người dùng xem lại thay vì tự bỏ hoặc thêm nước. Đã kiểm chứng trên chuỗi dữ liệu giả lập; chưa xác nhận nhận diện video thực tế.
- Coach: Tính cả lượt DNF hợp lệ được ghi 0 ms trong tỷ lệ đạt mục tiêu và tỷ lệ phạt; không coi đó là thời gian giải hợp lệ, không đổi PB hoặc kết quả đã lưu.
- Solver: Khi so sánh phương án, xác minh điều kiện đầu và mục tiêu thật của các phase OLL, PLL, ZBLL và 1LLL; giữ skip/fallback/hướng xoay hợp lệ và replay gốc.

## Đợt 19: Kiểm tra liên kết thiết bị nhận thông báo (#624, 27/12)
- Cộng đồng: Xác minh thiết bị vẫn gắn với đúng tài khoản trước lượt gửi đang chờ; thông báo sự kiện kiểm tra cùng truy vấn quyền, thông báo thường dùng khóa chính của đăng ký. Chỉ dọn đăng ký báo lỗi 404/410 nếu thông tin cũ vẫn khớp, không xóa liên kết đã thay đổi; không thu hồi lượt gửi đã bắt đầu.
- Solver: Ngăn kết quả tác vụ đến muộn cập nhật dữ liệu sau khi rời trang, vẫn giữ việc hủy worker và hoàn thành đúng lượt đang hoạt động, kể cả React StrictMode.

## Đợt 20: Kiểm tra phiên luyện và hướng AUF của công thức (#625, 27/12)
- Coach: Không dùng lượt giải 3×3 liên kết với phiên thuộc nội dung khác làm bằng chứng đạt mục tiêu hoặc phân tích luyện tập; giữ nguyên lượt giải đã lưu và hỗ trợ dữ liệu cũ thiếu thông tin phiên.
- Thư viện CFOP: Kiểm tra AUF cuối theo đúng mặt màu trên ban đầu sau khi công thức xoay cả khối Rubik, chấp nhận biến thể hợp lệ của PLL/COLL mà không chấp nhận công thức sai mục tiêu.
- Video Analyzer: Khi dấu thời gian nước đi mâu thuẫn, vẫn lưu lời giải và tổng thời gian đánh dấu hợp lệ nhưng không tạo thời gian từng nước/giai đoạn giả; từ chối tổng thời gian dưới 1 ms.

## Đợt 21: Nhắc đúng lịch sự kiện sau khi chỉnh sửa (#626, 27/12)
- Cộng đồng: Khi giờ, tiêu đề hoặc địa điểm đã thay đổi trước khi nhận quyền gửi nhắc lịch, bỏ qua nội dung cũ và để lịch mới được xét đúng ở lần sau. Không tăng số truy vấn và không đổi lịch gửi đã bắt đầu.
- Analytics: Không lấy kết quả nhập lỗi 0 ms, dữ liệu tương lai hoặc lượt trùng/đã xóa làm bằng chứng khung giờ luyện; FMC/MBLD chỉ tính hoạt động, không diễn giải số nước/điểm thành tốc độ. DNF hợp lệ và +2 vẫn được xử lý đúng.
- Solver: Khi đổi lời giải hoặc bản ghi, đồng bộ vị trí phát lại về đầu; nút bước tiếp và tự phát không bỏ qua nước đầu hay nhảy theo vị trí của lượt trước.

## Đợt 22: Quản lý vòng đời bộ đọc video (#627, 27/12)
- Video Analyzer: Khi hủy, hoàn thành hoặc lỗi đọc video, dừng worker và giải phóng callback; bỏ các khung hình và tiến độ đến muộn từ phiên đã đóng, không khởi tạo worker nếu đã hủy. Không thay thuật toán nhận diện.
- Coach: Chỉ tính lượt luyện đúng case bắt đầu sau mốc mở vòng F2L/OLL/PLL vào tiến độ vòng hiện tại; lượt cũ bắt đầu trước hoặc đúng mốc không thể mở đo lại. Giữ thống kê lượt lưu trong bảy ngày và xử lý +2/DNF đúng.
- Giải đấu câu lạc bộ: Kiểm tra ngày lịch thực khi tạo hoặc chỉnh sửa giải, không tự chuyển ngày sai sang tháng khác; với dữ liệu cũ không hợp lệ hiển thị giá trị gốc, không thay đổi bản ghi.
- Analytics: So sánh tuần/tháng trong History và Timer dùng chung bằng chứng hợp lệ; giữ lượt DNF và hoạt động FMC/MBLD, không dùng kết quả lỗi 0 ms hoặc điểm/số nước để suy ra tốc độ, không so thời gian thô giữa nội dung khác.

## Đợt 23: Độ ổn định theo tuần/tháng (#628, 28/12)
- Analytics: Bổ sung số lượt hợp lệ/DNF, trung vị và IQR trong so sánh tuần/tháng hiện có ở History và Timer; chỉ hiện trung vị/IQR cho kỳ có ít nhất 10 lượt hợp lệ cùng nội dung bấm giờ, không coi số liệu mô tả là bằng chứng chắc chắn tiến bộ. Không đổi trung bình/tốt nhất hoặc dữ liệu đã lưu.
- Solver: Trong phần so sánh hiện có, xem số ký hiệu nước từng mặt R/L/U/D/F/B, wide/slice, nước 180° và xoay khối theo hướng cầm đang xem; không diễn giải thành mức khó fingertrick hoặc thời gian thực tế.

## Đợt 24: Giữ cờ xem lại khi chia sẻ video (#629, 28/12)
- Video Analyzer: Liên kết chia sẻ không làm tròn độ tin cậy qua ngưỡng cần xem lại; giữ nguyên cấu trúc gọn, đọc được liên kết cũ, không đổi ngưỡng hoặc thuật toán nhận diện.
- Cộng đồng: Từ trang giải WCA công khai, mở thảo luận cộng đồng trong bảng tin hashtag hiện có; khách đọc bài đủ quyền, đăng nhập mới viết bài tự nguyện. Xác minh đúng ID giải khi mở, không gộp ID khác hay tự đăng, không phải kênh chính thức của WCA.

## Đợt 25: Bằng chứng Sub-X lịch sử (#630, 28/12)
- Analytics: Không lấy lượt lỗi 0 ms, dữ liệu tương lai, lượt trùng/đã xóa hoặc điểm/số nước FMC/MBLD làm tỷ lệ Sub-X. DNF hợp lệ vẫn là lượt không đạt; nếu chưa có mẫu hiển thị dấu — thay vì 0% và giữ mục tiêu người dùng đã lưu.
- Solver: Có thêm một lựa chọn tìm phương án cùng mở đầu nhưng thứ tự F2L khác. Chỉ chạy một lần khi chọn; giữ scramble, màu Cross và cài đặt, xác minh replay/mở đầu và loại phương án trùng, không tự đổi lời giải hoặc lịch sử.

## Đợt 26: Bằng chứng hoàn thành nhiều cặp F2L (#631, 28/12)
- Solver: Trong chi tiết so sánh lời giải hiện có, ghi nhận giai đoạn F2L hoàn thành từ hai cặp mới trở lên dựa trên replay và trạng thái thực của khối. Giữ đúng hướng cầm, chỉ hiển thị khi Cross và các cặp đã hoàn thành được bảo toàn; không suy đoán kỹ thuật Keyhole/Pseudo, ý định hoặc độ khó. Không thêm lượt gọi bộ giải.

## Đợt 27: Đổi tên thành Cubivance (#633, 28/12)
- Web và app đổi tên từ CFOP Solver Studio thành Cubivance; địa chỉ web, dữ liệu và file sao lưu giữ nguyên.
- App Android/iOS đổi mã thành `com.minhtuan622.cubivance`, chuẩn bị nộp CH Play. APK cài thử trước đây cần cài bản mới.
- Quyền riêng tư và Xóa dữ liệu: tên Cubivance hiện ở đầu trang cả trên điện thoại (trước đó dòng giới thiệu có tên bị ẩn ở màn hẹp).

## Đợt 28: Ảnh chia sẻ và đo nguồn link (28/12)
- Ảnh xem trước khi chia sẻ link ghi tên Cubivance thay cho tên cũ.
- Link có gắn `?utm_source=ten-noi-dang` (thêm `utm_medium`, `utm_campaign` nếu muốn) được ghi trong báo cáo UTM của Umami; các tham số khác vẫn không gửi đi. Trang Quyền riêng tư ghi rõ điều này.


## Đợt 29: Tự chọn mục trên thanh điều hướng (28/12)
- Cài đặt > Giao diện > Mục trên thanh điều hướng. Điện thoại: chọn 1 tới 4 mục cho thanh dưới và đổi thứ tự, nút Thêm vẫn ở cuối.
- Máy tính và máy tính bảng: ẩn menu hoặc nút Tin nhắn, ghim thêm tối đa 3 trang lên thanh. Mục đã ẩn vẫn tìm được ở nút kính lúp.
- Có nút Về mặc định; lựa chọn lưu trên từng máy, ai chưa chỉnh thì thanh giữ như cũ.

## Đợt 30: Thanh điều hướng dọc khi có nhiều mục (28/12)
- Cột bên trái hoặc phải: chuông và tài khoản luôn nằm trong màn hình, chỉ danh sách mục ở giữa cuộn; nhiều mục thì ô thấp lại.
- Trang đã ghim hiện tên ngắn ở cột hẹp nên không bị cắt chữ. Thanh trên của máy tính bảng dọc thu chữ để đỡ xuống hàng.
- Cột dọc không còn hiện thanh cuộn chen vào làm cắt chữ trên Windows.

## Đợt 31: Điều hướng, Cài đặt và hộp thoại (#660, 29/12)
- Link tới nhóm Cài đặt cần đăng nhập vẫn mở đúng nhóm, kèm lời mời đăng nhập; bấm lại tiêu đề nhóm để thu gọn.
- Đóng bảng tìm tính năng sau khi chuyển trang thì con trỏ bàn phím ở trang mới; tên tab trình duyệt và tiêu đề trang đúng với từng trang.
- Bảng và hộp thoại chừa tai thỏ, bàn phím ảo; màn thấp vẫn cuộn tới được nút cuối, cả thanh điều hướng dọc.

## Đợt 32: Bấm giờ, sửa theo đợt rà giao diện (29/12)
- Đang quan sát hay đang giải thì Tab và phím không còn chạm vào menu, nút đang bị che; phím cách dừng lượt không mở menu nữa.
- Số quá một phút tự thu cho vừa bề ngang, không còn cắt mất chữ số ở hai mép.
- Trình đọc màn hình chỉ đọc khi đổi trạng thái (bắt đầu, mốc quan sát, dừng), không đọc liên tục số đang chạy.
- Điện thoại thấp: chỉ phần đề cuộn, có nút Xem đủ đề (kèm hình khối); vuốt đề không làm đồng hồ chạy.
- Đổi +2, DNF báo rõ lượt nào và có Hoàn tác; hộp chỉnh sửa ghi thời gian, giờ giải và phạt đang có.
- Dải lượt gần đây trên máy tính chỉ hiện số lượt vừa một hàng, phần còn lại mở bằng Xem thêm.
- Mất kết nối GAN Timer hay Smart Cube được báo ngay ở màn bấm giờ.
- Điện thoại cao dưới 600px: ẩn hàng Cross tối ưu để đề không bị cắt nửa dòng; bỏ thanh cuộn thừa quanh đồng hồ.

## Đợt 33: Kết quả, xem lại, video và ghép tranh dễ dùng hơn (29/12)
- Kết quả: chưa có lượt thì lời mời bấm giờ và nhập dữ liệu đứng đầu; chọn tất cả ghi rõ số lượt khớp bộ lọc, báo khi có lượt đang chọn bị ẩn; mỗi hàng có tên riêng cho trình đọc màn hình; liên kết sao lưu đưa thẳng tới vùng Nhập / Xuất; khôi phục và tệp chia sẻ báo rõ hơn.
- Biểu đồ có câu tóm tắt, bảng giá trị và nét phân biệt; so sánh tuần ghi nhanh hơn/chậm hơn.
- Coach đưa việc chính lên ngay dưới lý do, gấp bài chuyên sâu khi chưa đủ dữ liệu. Tổng kết tách báo cáo theo bộ lọc với ảnh tổng kết năm. Sổ khối hiện loại và lần bảo dưỡng.
- Xem lại: thời gian dài không còn bị đè, khung 3D co lại được sau khi xoay máy.
- Phân tích video: điện thoại gộp tốc độ và fps thành ô chọn, ô nhập nước nằm cạnh video khi nhập tay, không còn mất mốc khi thêm nước đầu; nước đáng ngờ được báo ngay đầu trang.
- Ghép tranh: thứ tự Tab khớp các bước, chọn khối theo hàng/cột, dời khung bằng nút, nhảy qua lại giữa tranh và cách xếp.

## Đợt 34: Học và giải trên nhiều thiết bị, mã L01–L09 (29/12)
- Trang chủ: câu hỏi trình độ nằm ngay dưới lời chào, có nút Bỏ qua; chữ phóng to thì linh vật nhường chỗ.
- Lộ trình và bài học: thẻ bài kế tiếp ghi môn và số bài đã xong, mở bài thì tiêu điểm tới đúng bài; có cách cầm khối, bảng ký hiệu và câu giải thích khi trả lời sai.
- Tô màu khối: bảng màu không còn tràn trên máy hẹp, dùng được ở chế độ tương phản cao, tô được bằng bàn phím và phóng từng mặt.
- Chọn cách giải: gắn nhãn gợi ý theo trình độ đã chọn, khối khác gom theo loại, báo rõ ký hiệu scramble bị lỗi và có hướng dẫn quét camera.
- Làm theo từng bước ở màn thấp: ô chọn bước, Lùi và Tiếp không còn bị che.
- Keyhole, so sánh lời giải, thư viện và ôn tập: bước đang làm nằm dưới lưới, ghi cách xếp hạng, hiện đủ tên bộ, số đã thuộc và lần ôn tới.
- BLD: tải danh mục lỗi thì báo chưa có dữ liệu, không còn hiện "0 chờ học" hay "Hết trường hợp".
- Rubik ảo: màn ngang thấp thì khối và bàn phím xoay nằm cạnh nhau; màn rất hẹp chia nút thành hai hàng ba.

## Đợt 35: Sửa UX phòng thi và thi đấu (29/12)
- Phòng thi: nút "Bảng điểm · Chat" không còn nằm dưới thanh điều hướng (điện thoại xoay ngang đưa lên hàng tiêu đề, màn dọc đứng phía trên thanh); thông báo nổi cũng không đè lên nút.
- Phòng thi: chủ phòng được hỏi lại trước khi mở lượt mới khi còn người chưa nộp; báo khi mất kết nối; bảng chung cuộc ghi cách tính và đánh dấu dòng của bạn.
- Sảnh: mã vào phòng bị từ chối có lối sang trang phòng để xem; thứ tự phím Tab khớp thứ tự nhìn.
- Thử thách ngày: số liệu chuỗi xuống dòng khi màn hẹp; lượt chưa nộp và đã nộp ghi rõ nội dung, ngày; nộp xong không xóa nhầm lượt của nội dung khác; bảng xếp hạng ghi đang xem gì; chuỗi 14 ngày có dạng danh sách.
- Xếp hạng: bảng trống có nút Xem tháng này / Bỏ lọc; quay lại từ hồ sơ giữ đúng kỳ, nội dung và dòng vừa mở; hồ sơ không bị cắt ở màn hẹp.
- Cubing Awards: hiện giờ đóng bầu, người đang bầu, lỗi gửi ngay trong thẻ; nhảy nhanh giữa hai nhóm giải.
- Đoán podium: xem thêm được hơn 8 người trùng tên, hiện WCA ID.

## Đợt 36: Cộng đồng, bài viết, trò chuyện và nhóm (#669, 29/12)
- Chưa đăng nhập: từng mục Bạn bè, Nhóm, Tin nhắn, Đã lưu mời đăng nhập đúng việc bạn định làm, đăng nhập bằng email xong vẫn ở nguyên trang đó.
- Các nút dưới bài nằm gọn trong thẻ trên máy hẹp và khi phóng to chữ; ảnh đại diện có tên cho trình đọc màn hình.
- Ô viết bài ghi rõ bài đăng lên đâu, ai xem được; chữ gõ dở và bình luận dở không mất khi rời trang hay thu bình luận lại.
- Mở hồ sơ rồi Quay lại về đúng chỗ đang đọc; bỏ lưu một bài thì bàn phím sang bài kế bên.
- Trò chuyện: ô soạn cao dần tới khoảng năm dòng, nằm trên bàn phím; đổi người chat không mang theo tin gõ dở của người khác.
- Nhóm: bấm vào tên mục để đổi mục, các mục ngoài Bài viết thu gọn đầu nhóm để thấy nội dung ngay.
- Giải CLB: bảng thứ hạng hiện trước phần chia sẻ, mỗi lượt có số thứ tự.
- Thảo luận giải WCA: báo khi đang kiểm tra giải hoặc chưa kiểm tra được, có nút Thử lại, bài cũ vẫn đọc được.

## Đợt 37: Trang WCA trên màn hẹp, màn thấp và bằng bàn phím, mã W01–W05 (#668, 29/12)
- Kết quả trực tiếp trên điện thoại: mỗi người có nút riêng để xem từng lượt, dùng được bằng bàn phím; bảng chi tiết ghi bằng chữ lượt bị bỏ, DNF, DNS, kỷ lục và ai vào vòng sau.
- Bảng trình chiếu tự đổi theo màn: màn hẹp hoặc thấp chỉ còn hạng, tên, kết quả với chữ dễ đọc; màn lớn vẫn đủ cột. Nút thoát không còn nằm dưới tai thỏ.
- Bảng trình chiếu có tạm dừng, trang trước, trang sau; đổi kích thước hay có số mới giữa lúc lật trang không còn làm bảng trống. Tab không lọt ra trang phía sau.
- Lịch giải và trang giải: tên mục đang xem là nút đổi mục, tách khỏi nút lọc và nút bố cục; điện thoại ghi đang lọc gì, mấy điều kiện và đặt lại ngay tại chỗ.
- Bảng xếp hạng: ghi rõ môn, đơn hay trung bình, phạm vi và ngày số liệu ngay trên bảng; mở một người rồi quay lại vẫn đúng bộ lọc và chỗ đang đọc. Tên dài hiện trọn.
- So sánh hai người: tên hai bên đi cùng từng kết quả, có dấu cho bên tốt hơn và hòa; ID sai hoặc trùng báo đúng ô.
- Luật và đội ngũ: phân biệt không có kết quả với nguồn WCA chưa tải được.

## Đợt 38: Tài khoản, cài đặt, trợ giúp và trang lỗi, mã A01–A09 (#667, 29/12)
- Hồ sơ: thẻ liên kết WCA xếp theo bề rộng của chính nó nên chữ không còn bị ép thành cột hẹp trên máy tính. Đăng nhập WCA hỏng thì lý do và cách đi tiếp nằm ngay dưới tiêu đề.
- Ô mật khẩu có nút hiện chữ đang gõ; gửi thư đặt lại mật khẩu xong thì chờ 60 giây mới gửi tiếp; cắt ảnh đại diện dời được bằng nút; hộp xóa tài khoản có đường tới bản sao lưu.
- Cài đặt: mỗi nhóm ghi rõ lưu trên máy hay theo tài khoản và có nút đặt lại riêng; bộ nhớ đầy thì báo chưa lưu được; chỉnh màu có mẫu thời gian, scramble và chữ Việt.
- Quản trị: ghi rõ Bỏ qua, Ẩn và Khóa khác nhau thế nào; xử lý xong một báo cáo thì con trỏ tới báo cáo kế tiếp.
- Hướng dẫn: cuối mỗi mục có liên kết mở đúng công cụ, quay lại vẫn ở mục đang đọc.
- Chọn và chép được chữ ở các trang hướng dẫn, pháp lý, giấy phép, liên hệ; trang Giấy phép lọc được theo từng loại; mã xóa dữ liệu dài không còn tràn màn hẹp.
- Báo lỗi và Liên hệ: nói trước nội dung đi qua email hay GitHub công khai, xem được thông tin thiết bị sẽ gửi kèm, gửi hỏng thì giữ nguyên nội dung.
- Ủng hộ: trình duyệt chặn chép hay ảnh QR không tải được thì có cách làm thay.
- Mở nhầm đường dẫn thì có nút Về trang chủ. Một trang không tải được thì thanh điều hướng vẫn dùng được, và web không tự tải lại khi đang bấm giờ.

## Đợt 39: Vùng chạm và độ tương phản trên các trang, mã F08 và F10 (#670, 29/12)
- Logo về trang chủ, tên người dẫn đầu ở trang giải thưởng, ảnh đại diện trong bảng tin và trò chuyện dễ chạm hơn trên điện thoại và máy tính bảng.
- Thanh giai đoạn của lời giải không còn làm mờ chữ ở giai đoạn chưa tới; giai đoạn chưa tới có nền trung tính và dải màu ở đáy.
- Dòng ghi nguồn hình ở hai nhánh FTO đậm hơn, dễ đọc.
- Tên mục ở trang WCA (ví dụ "Bảng xếp hạng") không còn bị xuống hai dòng khi còn thừa chỗ.
- Ô báo cáo bài viết và ô nhập công thức riêng gắn lỗi với đúng ô nhập cho trình đọc màn hình.

## Đợt 40: Trang Xóa dữ liệu nói đúng hơn (#671, 29/12)
- Mở đường dẫn có mã yêu cầu thì trang gọi đó là mã tham chiếu, không còn khẳng định đã nhận và xử lý xong.
- Bước xóa trong ứng dụng gọi đúng tên nút Tùy chọn.

## Đợt 41: Giữ nội dung khi mất mạng, con trỏ về đúng chỗ (#672, 29/12)
- Rớt mạng khi đang xem bảng tin, trò chuyện hay nhập giờ ở giải câu lạc bộ thì những gì đã tải và chữ đang gõ vẫn còn, kèm lời báo và nút Thử lại.
- Trò chuyện: chọn Trả lời hay Sửa là con trỏ vào ngay ô soạn; gõ tiếp lúc tin trước đang gửi không bị mất chữ.
- Đóng hộp nhập giờ thì về đúng dòng của người vừa sửa. Ô viết bài giữ cả mấy chữ cuối gõ ngay trước khi tải lại trang.
- Đăng nhập Google, Facebook, WCA bị chặn, bị đóng hay bị từ chối đều có lời báo và bấm lại được.
- So sánh hai người: phóng chữ to trên máy nhỏ không còn cắt chữ, mỗi số đi kèm tên người đó.
- Phiên đăng nhập hết hạn giữa chừng thì trang mời đăng nhập lại ngay, bài đang viết vẫn còn. Đăng xuất hỏng thì báo, đăng xuất xong nói rõ dữ liệu trên máy còn nguyên.
- Gỡ liên kết Google, Facebook có hỏi lại và nói rõ hệ quả.
- Đồng hồ: Shift+Tab không còn dừng lượt; bộ nhớ không nhận thì lượt vừa đo được giữ lại kèm nút lưu lại; số không tràn sau khi xoay máy; có nút bắt đầu và dừng cho trình đọc màn hình.
- Thử thách ngày nộp được lượt từ tối hôm trước; đoán podium hết hạn lúc đang lưu thì hiện đã khoá.
- Học: quay lại về đúng chỗ đọc, nhãn ở ô trang chủ không bị cắt, sao chép memo BLD theo nhóm.
- Bản app Android: nút Back đóng đúng lớp đang mở, thanh hệ thống theo màu giao diện.

## Đợt 42: Sửa lỗi thấy khi thử trên iPad, Android giả lập và trình đọc màn hình (#697, 30/12)
- App Android để giao diện tối: xoay máy xong chữ trên thanh trạng thái vẫn sáng, không chìm vào nền.
- Bấm Back trên Android khi đồng hồ đang chạy thì lượt được dừng và lưu, không rời trang làm mất lượt.
- Để cỡ chữ hệ thống lớn trên Android thì số của đồng hồ không còn bị cắt hai bên.
- iPad dọc khi đã đăng nhập: thanh điều hướng nằm gọn một hàng.
- Mất mạng mà mở bảng tin, nhóm, trò chuyện hay giải thưởng chưa từng tải thì trang báo đang mất mạng, không kẹt ở "Đang tải".
- Trình đọc màn hình đọc tên màu ở dải Cross tối ưu, đọc nút đóng thông báo bằng tiếng Việt; nút bắt đầu dành cho nó không còn đè lên số.

## Đợt 43: Sửa bố cục tìm được khi quét mọi trang ở 68 cỡ màn (#699, 30/12)
- Màn 320px: nút Chia sẻ link của bộ giải, tên dài ở Kỷ lục mới, kết quả giải, bình chọn, bạn chung và trang quản trị không còn bị cắt ở mép.
- Hồ sơ, Học, Cài đặt, Báo lỗi và trang giải WCA trên màn thấp: cột bên cạnh tự cuộn, nút ở cuối cột bấm được ngay mà không phải kéo hết trang.
- Tăng cỡ chữ mặc định của trình duyệt thì thanh điều hướng và nội dung cùng đổi sang bố cục hẹp, không còn chiếm nửa màn hình.
- Phóng chữ gốc từ 150%: nút dài xuống dòng, ô nhập và danh sách bạn bè, nhóm, so sánh hai người nằm trọn trong màn điện thoại.
- Trang không tìm thấy và trang báo lỗi của hồ sơ, nhóm, giải WCA có tiêu đề cho trình đọc màn hình.
- Máy tính bảng: thanh điều hướng đặt bên phải không còn làm ô xem trước khối đè lên nút tạo scramble, ô tìm trong Thư viện công thức đủ rộng để gõ.
- Ôn tập trên máy không dựng được 3D thấy đủ hình 2D của trường hợp.
- Kỷ lục WCA trong Hồ sơ: FMC hiện số bước, Multi-BLD hiện số khối và phút thay vì một con số thời gian sai.
- Bấm giờ trên điện thoại nhỏ xoay ngang: dừng xong số đo hiện trọn, không còn bị hàng lượt gần đây che mất nửa. Kiểu Editorial không cắt số khi lượt rất dài.
- Điện thoại hẹp: nút dài như Chọn trường hợp xuống dòng trong nút, chữ không tràn ra ngoài.
- Trò chuyện: tin có chuỗi rất dài xuống dòng trong khung. Bảng kết quả cuộn ngang dùng được bằng phím mũi tên.

## Đợt 44: GAN Timer kết nối được, sửa bố cục và điều hướng (#698, 30/12)
- Kết nối GAN Timer chạy được trở lại (trước đó luôn báo không kết nối được).
- Thử thách ngày: chữ rất lớn trên máy nhỏ không còn cắt tên môn. Điện thoại nhỏ xoay ngang chỉ còn một vùng cuộn quanh đề.
- Chữ phóng to gấp đôi: thanh điều hướng trên máy tính bảng không còn che gần hết màn, đồng hồ trên điện thoại xoay ngang vẫn cuộn tới được.
- Cài đặt: đổi xong mà rời trang ngay thì lựa chọn vẫn được lưu.
- Link hồ sơ thi đấu sai thì báo rõ và có nút về bảng xếp hạng.
- Đang chọn mục thanh điều hướng mà xoay máy thì bảng vẫn mở. Thông báo trên máy tính không che nút sửa lượt gần đây.

## Đợt 45: Bản mới build được trên máy chủ (31/12)
- Web nhận bản mới trở lại: lúc dựng bản không còn phải tự biên dịch công cụ của bộ giải (tải sẵn bản chính thức, có kiểm tra mã băm), nên không còn quá giờ khi máy chủ mất bộ nhớ đệm.

## Đợt 46: Quay lại đúng chỗ, video và Rubik ảo (#700, 30/12)
- Rubik ảo: chế độ Tự do có nút Hoàn tác và phím Ctrl+Z; cửa sổ máy tính thấp thì khối co lại cho vừa màn hình.
- Thư viện công thức: mở một trường hợp để luyện rồi Quay lại thì thấy đúng trường hợp đó ở đúng chỗ, còn nguyên bộ lọc.
- Lộ trình trên máy tính: từ bài học sang bộ giải hay Bấm giờ rồi Quay lại thì về đúng dòng đang đọc.
- Phân tích video: mở link của người khác không ghi đè bản nháp của bạn; bấm Lưu hai lần liền chỉ ghi một lượt; camera bị từ chối thì có nút thử lại và chọn tệp.
- Xem lại, Trang chủ: phóng chữ to trên màn hẹp thì thời gian, TPS và lời chào không bị cắt.
- Ôn CFOP: chấm điểm xong, thông báo có nút Hoàn tác không còn biến mất ngay.
- Ôn tập: thu nhỏ hay xoay màn hình thì khung 3D và nút đặt lại góc nhìn không bị cắt.
- Sổ khối: xóa một khối bằng bàn phím xong vẫn thao tác tiếp được từ nút Thêm khối.

## Đợt 47: Mất mạng, bấm hai lần, chữ phóng to (#701, 30/12)
- Đang mất mạng thì các trang WCA, Cộng đồng, Tài khoản nói rõ là mất mạng thay vì "Đang tải" mãi hay "Không thể hoàn tất"; có mạng lại thì tự tải tiếp, không phải bấm.
- Trang Báo lỗi không còn ghi "Email đang tạm tắt" khi thật ra chỉ là chưa hỏi được máy chủ.
- Bấm nhanh hai lần nút gửi vẫn chỉ gửi một: chia sẻ bài, bình luận, tin nhắn, hẹn buổi tập, tạo giải câu lạc bộ.
- Phóng chữ 200%: nút dài, giờ đăng bài, lựa chọn bình chọn, lịch thi, thẻ giải, hồ sơ và các hàng Cài đặt tự xuống dòng, không bị cắt.

## Đợt 48: Đọc tên màu ở lưới tô (#702, 30/12)
- Trình đọc màn hình đọc tên màu của ô và cọ khi tô khối ("màu đỏ"), không còn đọc chữ cái của mặt. TalkBack đọc mỗi ô Cross tối ưu một lần.

## Đợt 49: Ba lỗi tìm ra khi kiểm bản gộp (#703, 1/1/2027)
- So sánh hai người ở màn 320px: tên không còn bị xếp dọc từng chữ.
- Phòng thi: hộp chúc mừng nằm trên thanh Chat, nút đóng bấm được cả khi phóng chữ to.
- Trang chủ kiểu Blueprint ở màn hẹp: tên trên ô không còn tràn ra ngoài.

## Đợt 50: Link xem trước trang con (1/1/2027)
- Chia sẻ link một trang con (ví dụ Quyền riêng tư, một hashtag) thì thẻ xem trước là của trang đó, không còn là trang chủ.
- Địa chỉ có dấu % gõ hỏng vẫn mở được trang thay vì báo lỗi 400.

## Đợt 51: Khách vào phòng Multiplayer (#712, 1/1/2027)
- Phòng Multiplayer: mở link hoặc gõ mã, đặt biệt danh là vào chơi và chat được, không cần tài khoản. Phòng Thi đấu vẫn phải đăng nhập.
- Chủ phòng có nút mời người chơi ra khỏi phòng và bật tắt "Cho khách vào".

## Đợt 52: Bảng tin Cộng đồng dễ chịu hơn (#711, 1/1/2027)
- Single, Ao5, Ao12 của một nội dung phá trong cùng ngày giờ nằm chung một thẻ (áp dụng cho bài đăng từ nay).
- Khách chưa đăng nhập thấy scramble hôm nay và giải sắp tới xen giữa bài; cột bài không còn lệch khi cột bên trống.
- Cuộn gần cuối thì tự tải thêm bài, có nút "Có bài mới", và lúc tải hiện khung chờ hình thẻ bài.
- Điện thoại: chạm hai lần vào bài để thả tim.

## Đợt 53: Giải cùng và bàn luận ở Thử thách ngày (#713, 1/1/2027)
- Bài có gắn lần giải có nút "Giải cùng": bấm giờ đúng scramble đó rồi gửi kết quả ngay dưới bài, kèm bảng xem ai nhanh hơn.
- Khi gắn lần giải vào bài, bạn bật "Xin góp ý lượt này" để mọi người biết mà góp ý.
- Nộp Thử thách ngày xong sẽ mở chỗ bàn về scramble hôm đó; chưa nộp thì chưa đọc được để khỏi lộ lời giải. Báo cáo và xoá câu của mình được.

## Đợt 54: Xem quyền quản trị và bật tắt tính năng (1/1/2027)
- Trang Quản trị ghi rõ bạn đang có quyền gì, và có tab Quyền cho biết có quyền nhờ email nào, ai đang cùng có.
- Tab Tính năng: chủ web bật tắt được Đăng ký tài khoản mới, Cộng đồng, Tin nhắn, Phòng thi đấu, Thử thách ngày, Đoán podium và Cubing Awards. Tắt là ẩn lối vào và chặn ở máy chủ, dữ liệu giữ nguyên.
- Email quản trị chưa có tài khoản không đăng ký bằng mật khẩu được nữa, tránh người lạ gõ đúng email mà thành quản trị viên.

## Đợt 55: Màu Cross dùng chung một chỗ (#716, 2/1/2027)
- Sửa lượt giải: khối xem trước ở ô lời giải cầm màu Cross bạn chọn ở đáy ngay từ đầu, không còn để thế cầm lúc scramble cho tới khi gõ nước đầu.
- Phân tích lượt giải: "So với bộ giải" giải đúng màu Cross của lượt đó (trước đây luôn giải Cross vàng), và dòng Mặt Cross ghi tên màu thay vì chữ cái.
- Tên sáu màu ở Cài đặt, trang Giải, dải Cross tối ưu và lưới tô lấy từ cùng một bảng.

## Đợt 56: Khối 3D giữ đúng màu khi chuyển trang (2/1/2027)
- Sửa lỗi khối 3×3 ở trang Solver để trắng ở trên trong khi chữ hướng dẫn ghi cross trắng ở đáy (xảy ra sau khi đã xem khối 3D ở Bấm giờ hoặc nơi khác cầm trắng ở trên, và ngược lại).

## Đợt 57: Hướng dẫn đăng ký giải WCA (2/1/2027)
- Trang giải sắp mở hoặc đang mở đăng ký có nút "Cách đăng ký": các bước theo thứ tự, điều kiện của ban tổ chức và nút mở trang đăng ký. Đăng ký vẫn gửi trên WCA.
- Giải ở Việt Nam có thu phí thì soạn sẵn được nội dung chuyển khoản để chép. Thông tin gõ vào không được lưu hay gửi đi.
- Nút "Đăng ký trên WCA" mở thẳng trang đăng ký của giải thay vì trang giới thiệu.

## Đợt 58: Điều kiện và thông tin giải dễ đọc hơn (2/1/2027)
- Điều kiện đăng ký và thông tin của ban tổ chức không còn hiện các ký hiệu định dạng như #, ** hay đường gạch dài. Liên kết vẫn giữ địa chỉ.

## Đợt 59: Kết quả trực tiếp từ hệ thống mới của WCA (2/1/2027)
- Sửa lỗi trang Trực tiếp trống với các giải chấm bằng hệ thống mới của WCA (như Hanoi New Year 2027): web giờ đọc được cả hệ thống mới lẫn WCA Live cũ.
- Đoán podium chấm được các giải đó ngay khi vòng cuối đủ kết quả.
- Kỷ lục mới nhất và thông báo kỷ lục gộp từ cả hai hệ thống. Nút kết quả trực tiếp của giải dẫn đúng nơi.
- FTO có mặt trong bảng kỷ lục và phần chọn nội dung của thông báo WCA.

## Đợt 60: Hiện đúng định dạng bài của ban tổ chức giải (2/1/2027)
- Điều kiện đăng ký và thông tin giải hiện đúng tiêu đề, chữ đậm, danh sách, bảng, ảnh và liên kết bấm được, giống trên trang WCA.
- Địa điểm giải không còn hiện dạng [tên](địa chỉ): hiện tên, bấm vào mở liên kết.
