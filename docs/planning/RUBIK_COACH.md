# Rubik Coach — định hướng sản phẩm và phạm vi MVP

## Mục tiêu

Biến CFOP Solver Studio từ bộ công cụ rời thành một vòng lặp luyện tập: **đo → hiểu → luyện → đo lại**.
Người chơi nhận giá trị ngay cả khi chưa có bạn bè hay đối thủ trực tuyến. Coach không cần
tài khoản, AI trả phí, backend mới hay một thao tác nhập dữ liệu mới để bắt đầu.

## MVP

- Đọc lịch sử 3×3 đầy đủ trong 30 ngày; không trộn lượt luyện riêng, lượt xoá, thể thức khác, dữ liệu video chưa xác minh hoặc dữ liệu sai.
- Hiển thị số lượt, số lượt hợp lệ, số DNF/+2 và thời gian trung bình; so sánh 7 ngày gần nhất với 7 ngày trước đó. Trung bình tính +2, không tính DNF; không khẳng định xu hướng từ mẫu quá nhỏ.
- Với dữ liệu giai đoạn Cross/F2L/OLL/PLL đầy đủ và hợp lệ, hiển thị số lượt làm cơ sở, thời gian trung bình và tỷ trọng. Không chia giả thời gian khi không có split.
- Bài luyện được gợi ý bằng quy tắc minh bạch, không gọi API mô hình ngôn ngữ. Mốc tỷ trọng lấy từ quy ước pace trong Timer làm *tham khảo*, không phải chuẩn WCA hay mục tiêu cứng cho mọi người chơi.
- Khi thiếu dữ liệu, nói rõ số lượt/split cần bổ sung và hướng dẫn bấm giờ hoặc dùng Smart Cube; nếu có đủ lượt nhưng tỷ lệ +2/DNF cao, đề xuất luyện giảm lỗi ngay cả khi chưa có split. Khi đủ dữ liệu, chỉ đề xuất một trọng tâm và đường dẫn tới các công cụ luyện tập hiện có.
- Không thay đổi schema, đồng bộ, lịch sử, PB hay cách tính bảng xếp hạng.

## Tiêu chí nghiệm thu

1. Guest vào được Coach, xem trạng thái chưa đủ dữ liệu và có đường dẫn sang Timer.
2. Một tập lịch sử có lượt thường, +2, DNF, lượt luyện, lượt bị xoá và các thể thức khác cho đúng số liệu; luyện riêng không làm đẹp kết quả.
3. Dữ liệu split thiếu, sai thứ tự hoặc không nhất quán không phát sinh khuyến nghị về phase.
4. Khi đủ dữ liệu và một phase có tỷ trọng cao hơn đáng kể so với quy ước pace, Coach giải thích số mẫu, thời gian và tỷ trọng rồi gợi ý bài luyện đúng phase.
5. Hai ngôn ngữ VI/EN, giao diện co giãn, thao tác bàn phím; trang hoạt động không cần gọi máy chủ.
6. Unit test, test route/giao diện, TypeScript và production build đạt; CI chạy browser E2E và các kiểm tra chung của dự án.

## Ghi mốc thủ công (bổ sung sau MVP)

- **Ghi mốc thủ công cho khối thường:** ở Bấm giờ 3×3 đầy đủ, mở Tùy chọn → Ghi mốc CFOP thủ công → Bật ghi mốc. Chế độ mặc định tắt và chỉ áp dụng trong lượt truy cập Bấm giờ hiện tại. Nhấn S hoặc chạm nút ghi khi xong Cross, F2L, OLL; dừng như bình thường để ghi PLL. Các mốc phải tăng chặt, đủ ba mốc trước khi dừng, và không bị phạt; mốc sai/thiếu/bỏ vẫn giữ tổng thời gian, không suy diễn. Thời gian ghi thủ công bao gồm thao tác bấm; nếu bỏ qua giai đoạn, bỏ mốc của lượt đó. Coach dùng các mốc đã lưu ở schema hiện có cùng với dữ liệu Smart Cube. Luồng thường, các phiên luyện và nội dung khác không thay đổi.

## Mục tiêu luyện tuần (bổ sung sau MVP)

- Trong Coach chọn Sub-20, Sub-15, Sub-10 hoặc không đặt mục tiêu. Chỉ lưu lựa chọn ở trình duyệt
  (`cfop-coach-goal-v1`), không gửi cloud, không đổi mục tiêu Ao5 của Hồ sơ hay PB.
- Dùng cùng bộ lọc lượt 3×3 đầy đủ của Coach; hai cửa sổ 7 ngày liên tiếp. Mỗi lượt tính dưới mốc
  khi thời gian hiệu lực **nhỏ hơn** mốc (lượt +2 cộng 2 giây, DNF là một lượt không đạt).
  Trung bình chỉ tính lượt hợp lệ, không biến DNF thành thời gian 0.
- Chỉ báo đạt mục tiêu luyện tuần khi có ít nhất 10 lượt, ít nhất 80% lượt dưới mốc và trung bình
  hợp lệ dưới mốc. Chưa đủ 10 lượt thì hiện số mẫu, không tuyên bố đạt hay vẽ thanh tỷ lệ dễ gây
  hiểu nhầm; chỉ so tỷ lệ hai tuần khi cả hai đủ mẫu. Đây là tiêu chí luyện tập minh bạch,
  không phải Ao5 WCA hay xác nhận người chơi đã làm chủ một mức tốc độ.

## Vòng luyện có ghi nhận (bổ sung sau MVP)

- Từ gợi ý F2L/OLL/PLL, chọn Bắt đầu luyện trong Coach. Timer mở yêu cầu thiết lập có nút
  xác nhận (không tự đổi mode, scramble hay bắt đầu đồng hồ). Link dùng một yêu cầu cục bộ
  một lần trong tab, đúng chủ dữ liệu hiện tại; hủy bỏ hoặc link cũ không đổi thiết lập.
  Lượt đang giải hoặc kết quả chưa lưu phải hoàn tất trước khi chuyển. Phiên luyện hiện có
  tiếp tục tách khỏi lượt 3×3 đầy đủ và PB. Cross vẫn là bài hướng dẫn, chưa có bằng chứng
  luyện riêng đủ tin cậy để đếm.
- Chỉ đếm bản ghi Timer từ khi bắt đầu vòng, đúng tag case và phiên luyện, có thời gian
  hợp lệ (+2 vẫn hợp lệ; DNF là lượt đã ghi nhưng không tiến độ). Không suy luận người chơi
  đã tập chỉ từ việc mở link, cũng không xác nhận kỹ thuật vật lý. Đạt 10 lượt hợp lệ thì
  có thể chủ động bắt đầu đo lại.
- Đo lại đếm lượt 3×3 đầy đủ không phải case sau thời điểm người chơi bấm Bắt đầu đo lại,
  ở phiên Mặc định hoặc phiên 3×3 thường đã biết; phiên thiếu metadata không được tính.
  Chỉ hiện trung bình của giai đoạn có ít nhất 5 lượt hợp lệ; trước là 7 ngày trước khi bắt đầu
  vòng. So thời gian phase chỉ khi có ít nhất 5 mốc đầy đủ không phạt cùng cách đo (thủ công
  hoặc Smart Cube) ở cả hai giai đoạn. Không kết luận bài luyện gây cải thiện; dữ liệu thiếu
  thì nói chưa đủ. Xóa lượt khỏi lịch sử làm tiến độ thay đổi theo bằng chứng còn lại.
- Chỉ lưu phase và các mốc thời gian vòng luyện trong preference riêng theo chủ dữ liệu
  trình duyệt; không lưu snapshot lượt, không đổi schema lịch sử/cloud/PB. Người chơi có thể
  kết thúc vòng theo dõi mà không xóa kết quả.

## Gợi ý ôn case OLL/PLL từ trace Smart Cube

- Coach → Case OLL/PLL nên xem lại. Chỉ xét tối đa 120 trace Smart Cube 3×3 thường, không phạt
  trong 30 ngày; loại phiên luyện/không rõ, bản ghi bị xóa, video chưa xác minh và mốc thủ công.
  Replay từ scramble phải về solved, bốn mốc đã lưu phải khớp mốc tính lại, trạng thái ranh giới
  hợp lệ và mặt Cross không mơ hồ. Kiểm thuật toán catalog trên trạng thái case thực tế;
  không suy diễn nhận diện từ mặt nạ nếu thuật toán không đúng. Bỏ qua skip/case không nhận diện.
- So trung vị thời gian giai đoạn của một case (gồm nhận diện và thao tác) với các case khác
  cùng họ trong lịch sử người dùng. Cần ít nhất 3 mẫu case và 5 mẫu từ ít nhất 2 case khác,
  trung vị ≥1,3 lần và chậm hơn ≥400 ms. Tối đa 3 gợi ý; hiện số trace kiểm tra được, số mẫu
  mỗi họ và mẫu dùng đối chiếu. Không gọi case bẩm sinh lâu hơn là kỹ thuật yếu, không suy ra
  nguyên nhân hoặc xác nhận thành thạo. Khi thiếu dữ liệu thì nói chưa đủ.
- Mở đúng case trong Ôn tập, luyện 10 lần chính xác rồi ghi lượt 3×3 đầy đủ để kiểm tra lại.
  Không tự đổi deck, phiên Timer, PB, lịch sử hoặc trạng thái vòng luyện phase. Replay giới hạn
  theo lô nhỏ, có thể hủy khi snapshot lịch sử thay đổi; toàn bộ ở thiết bị.
- Các phần đã có: tổng quan/trend 30 ngày và 7 ngày, phase đo tay/Smart Cube, mục tiêu tuần,
  vòng luyện phase/đo lại có bằng chứng; nay thêm gợi ý case OLL/PLL đã đo. Chưa có nhận diện
  F2L case từ trace đủ tin cậy, bằng chứng luyện Cross riêng, video người dùng đã xác minh,
  kế hoạch thích ứng dài hạn và kiểm chứng người dùng thật.

## Tiếp theo (chưa cam kết phát hành)

- Mở rộng lịch luyện và theo dõi tiến bộ dài hạn trên dữ liệu có độ tin cậy đủ cao; không cần thêm cơ chế chấm hạng cho bản đầu.
- Video Reconstruction: đo độ chính xác bằng video thật có ground truth độc lập, kiểm tra nhận diện nước đi và phase, giữ xuất xứ/mức tin cậy của dữ liệu; chỉ dùng kết quả trong Coach khi người dùng đã kiểm tra và dữ liệu đủ tin cậy.

  **Bước tiền đề xem thử:** Kết quả → chọn lượt Timer 3×3 thường đủ điều kiện → Đối chiếu video. Chọn đúng file cục bộ,
  xác nhận hướng cầm, đọc với scramble đã lưu, xem lại nước và lưới màu. Scramble/thời gian Timer chỉ đọc; video và kết quả
  ước tính chỉ giữ trong phiên đang mở. Không tạo/lưu/đính kèm thêm lượt, không sửa bản ghi hoặc bản nháp Video độc lập,
  không đưa vào Coach. Kiểm chuỗi nước giải được scramble độc lập chỉ là kiểm tra nhất quán, không xác nhận đúng video
  hay nhận diện từng nước. Lượt không rõ nguồn, bị xóa, luyện riêng, có phạt hoặc sai nội dung không đủ điều kiện.

  **Ưu tiên kỹ thuật tiếp theo sau bước xem thử:** chọn một lượt Timer 3×3 đã có scramble/time độc lập,
  ghép video quay thật với lượt đó, chạy nhận diện biết scramble, yêu cầu xác nhận
  màu Cross và kiểm tra từng vùng nghi ngờ, rồi bổ sung trace đã sửa vào đúng lượt
  thay vì tạo thêm bản ghi làm sai PB/Ao5. Nhãn "ước tính" và "đã xác minh" phải
  khác nhau; chưa xác minh thì chỉ dùng xem lại, không dùng để chẩn đoán.
  Luồng blind hiện có thể suy ra scramble từ chính các nước nhận diện nên
  replay về solved không chứng minh rằng nước đi thật đã được nhận đúng.
  Dữ liệu riêng tư (video/frame) ở thiết bị; nếu thêm trường đồng bộ mới phải có
  phiên bản tương thích, migration và test.

  **Bộ đo:** dùng tập synthetic hiện có và thêm video tự nguyện có nhãn độc lập
  (smart cube đồng bộ timestamp hoặc hai người xem kiểm tra), tách tập kiểm chứng
  theo người chơi/thiết bị, không lấy nhãn làm đầu ra của chế độ blind. Báo cả
  tỷ lệ thành công và từ chối, exact sequence, độ chính xác phase/case, lỗi
  timestamp median/p95 và thời gian xử lý. Giữ việc đo synthetic tách khỏi độ
  chính xác trên video thật; không tuyên bố chất lượng trước khi có dữ liệu.
  Mục tiêu nghiên cứu ban đầu của tích hợp Coach: phase sai lệch median ≤150 ms,
  p95 ≤300 ms, case đúng và trace đã được xác minh, sau đó hiệu chỉnh theo dữ liệu thật.
- Nâng Solver có chọn lọc cho bài luyện cụ thể; Ranked/community sau khi có đủ người dùng quay lại.

## Đo thành công

Thử với nhóm nhỏ người chơi thật: tỷ lệ người mới hoàn thành lượt đầu tiên, tỷ lệ quay lại trong 7 ngày, tỷ lệ mở Coach rồi thực hiện bài luyện, và số người quay lại hằng tuần. Thu thập phản hồi tự nguyện; không gửi lịch sử chi tiết/video cá nhân lên dịch vụ phân tích. Mục tiêu thử nghiệm ban đầu: 10 người dùng thật sự quay lại mỗi tuần.
