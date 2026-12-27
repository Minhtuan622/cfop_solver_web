# Quy tắc UX: tối đa 3 thao tác điều hướng

**Mục tiêu sản phẩm:** từ bất kỳ trang đang dùng bình thường, mở được điểm vào của một tính năng trong tối đa **3 thao tác điều hướng** trên máy tính, máy tính bảng và điện thoại. Việc đọc, cuộn để xem danh sách, nhập dữ liệu cần thiết cho tác vụ và xác nhận thao tác không phải chuyển trang; không bỏ bước xác thực, bảo mật hoặc kiểm tra dữ liệu để đạt con số này.

- Máy tính/máy tính bảng: nút kính lúp **Tìm tính năng** trên thanh điều hướng (mọi vị trí). Mở → chọn mục (2 thao tác), hoặc mở → lọc tên/từ khóa → chọn mục (3 thao tác).
- Điện thoại: tab **Thêm** mở cùng danh mục (mọi kiểu thanh điều hướng). Không phải mở tiếp nhóm con. Danh mục hai hoặc ba cột, nút đủ lớn, tên tiếng Việt/Anh; tìm không dấu và từ khóa tiếng Anh phổ biến.
- Menu thường vẫn giữ các lối vào chính. Catalog dùng cùng định nghĩa đích của navbar; không thêm liên kết giả hay trang trống. 71 điểm vào (web desktop với quyền quản trị; giảm theo quyền/thiết bị). Có đường dẫn cụ thể tới Coach, thư viện/12 nhóm ôn tập và BLD memo, sao lưu/nhập xuất lịch sử, các dạng xếp hạng WCA và so sánh, nhóm Cộng đồng, cài đặt theo nhóm, hướng dẫn và trang hỗ trợ.
- Mở cùng đường dẫn trong một trang đã có cần đổi đúng nhóm/view; xử lý query khi trang còn đang mount. Tài khoản/quản trị giữ quyền hiện hữu. Ứng dụng native không hiện đường dẫn ủng hộ ngoài cửa hàng; điện thoại không có chức năng đổi bố cục bảng tin nhiều cột.
- Các thao tác tài khoản/đăng nhập/đăng ký/lựa chọn giao diện và thông báo vẫn trực tiếp ở menu tiện ích hoặc đầu/cuối sheet Thêm, không tạo luồng trùng.
- Không áp dụng trong thời gian đang bấm giờ/focus mode có chủ ý ẩn navbar; phải dừng/lưu lượt giải bình thường trước để tránh mất dữ liệu. Khi ứng dụng chặn do đang đổi tài khoản, không mở điều hướng cho đến khi xử lý xong.
- Trang tài nguyên cần ID hoặc dữ liệu chia sẻ chưa có (chi tiết giải WCA, người chơi, phòng, nhóm, bài viết, chat, link replay) mở từ trang tìm/danh sách tương ứng. Không tự tạo ID/tham số; mua, đăng nhập, xác nhận xoá hoặc nhập tệp là bước thực hiện tác vụ, không phải điều hướng.

## Checklist mỗi PR thêm tính năng

1. Đăng ký điểm vào ở `client/src/components/nav/featureFinderDestinations.ts` với từ khóa và nhãn đã dịch; dùng route thật. Thêm vào menu thường nếu đây là lối dùng nhiều.
2. Rà soát các phần con mới với dữ liệu xác định: hỗ trợ deep link và đổi mục khi đang ở cùng trang; không đưa ID giả.
3. Kiểm thử danh mục/điểm vào cho từng nhóm, các vai trò tài khoản và native. Thêm route ngoại lệ có lý do rõ ràng nếu cần.
4. Kiểm thử desktop 1440×900, tablet 768×1024 và 1024×768, mobile 320×640 và 390×844, thao tác chuột/cảm ứng và bàn phím (focus trả về nút mở, Escape đóng); đo không tràn ngang, không tự bật bàn phím điện thoại khi chỉ duyệt. Không chặn lối tắt bấm giờ hoặc làm mất lượt giải.
5. Trên thiết bị cảm ứng, giữ vùng chạm 44×44px cả khi ấn (không thu nhỏ bằng scale); control min-height lớn hơn phải được giữ. Khi dùng min-h-* dưới 44px cho control desktop, khai báo coarse:min-h-11 để không giảm vùng chạm. Phản hồi chạm dùng màu highlight theo giao diện, vẫn giữ focus-visible.
6. Chạy lint UI/i18n, typecheck, unit test và E2E; CI xác nhận trước khi merge.

## Làm theo lời giải

- Điện thoại dọc và tablet dọc giữ bố cục xếp dọc. Điện thoại ngang có chiều rộng từ 640px, chiều cao tối đa 540px và cảm ứng hiển thị hai cột 5:7 (khối gọn, giữ trong tầm mắt khi cuộn; lời giải rộng hơn). Desktop giữ bố cục hai cột.
- Khi đã có lời giải, mở **Chọn bước lời giải** rồi chọn giai đoạn cần tập (2 thao tác), không phải bấm mũi tên qua nhiều giai đoạn; vẫn hỗ trợ mũi tên trước/sau. Chọn giai đoạn đưa tới nước đầu tiên của bước; không tạo bước giả cho giai đoạn không cần nước. **Xem cả lời giải** hiển thị đầy đủ các giai đoạn, kể cả 0 nước.

## Đối chiếu video cho lượt Timer

- **Kết quả → chọn lượt giải 3×3 thường đủ điều kiện → Đối chiếu video** (3 thao tác qua lối Kết quả trực tiếp). Đây là thao tác theo ngữ cảnh, cần đúng ID của lượt hiện hữu nên không tạo một điểm vào chung với ID giả trong Tìm tính năng. Mở trang Kết quả từ danh mục nếu không có lối trực tiếp; chọn lượt là chọn dữ liệu đầu vào của tác vụ.
- Chọn tệp và xác nhận hướng cầm là thao tác dữ liệu bắt buộc, không phải điều hướng. Bản xem không xác minh, không thêm lượt, không đổi lịch sử hoặc đưa vào Coach.

## Chi tiết lượt giải trong Kết quả

Chọn một lượt để xem chi tiết (1 thao tác) hoặc chọn thêm **Đối chiếu video** của lượt đủ điều kiện (2 thao tác kể từ danh sách). Tắt khung chi tiết trong bố cục tablet hoặc desktop chỉ ẩn khung ghim; từng lượt vẫn mở bằng hộp thoại riêng, có nút đóng cố định, Escape và trả focus về chính dòng đã mở. Bố cục có khung hiển thị chi tiết trực tiếp, không tạo bản sao hộp thoại.

## Vòng luyện Coach

- **Coach → Bắt đầu luyện F2L/OLL/PLL → xác nhận thiết lập Timer**. Đích Coach đã có trong thanh điều hướng/danh mục Tìm tính năng; chọn bài luyện và xác nhận thay đổi chế độ là thao tác dữ liệu, không bỏ xác nhận để giảm số lần chạm. Không tự đổi scramble hay chạy đồng hồ.
- Khi có ít nhất 10 case hợp lệ đã ghi, mở **Bắt đầu đo lại → xác nhận**; theo dõi các lượt 3×3 đầy đủ và mốc đủ bằng chứng trên Coach. Có lối tiếp tục hoặc kết thúc vòng; không tạo dữ liệu giả khi chỉ mở bài.

## Lần đầu mở trang chủ

Người chưa có lượt giải, bài học đã hoàn tất hoặc lựa chọn lộ trình có thể nhấn **Thử giải mẫu CFOP** ngay ở đầu trang (1 thao tác). Liên kết dùng một scramble mẫu hợp lệ với cơ chế chia sẻ có sẵn, chạy bộ giải thật và mở hướng dẫn từng nước; không cần khối Rubik thật, nhập 54 ô hay đăng nhập. Không ghi lượt bấm giờ, không thay đổi lựa chọn lộ trình và không ghi đè bản tô màu đang làm. Các ô Giải khối, Bấm giờ và Lộ trình vẫn giữ nguyên.

## Báo lỗi tại nơi gặp vấn đề

Khi Bộ giải hoặc tạo scramble ở Bấm giờ báo lỗi, nút **Báo lỗi này (mở tab mới)** mở form báo lỗi sau 1 thao tác, chọn trước đúng khu vực, không làm mất trang đang thao tác. Liên kết chỉ chứa loại tính năng cố định, không mang nội dung lỗi, scramble, dữ liệu lượt giải, video, tài khoản, đường dẫn đang mở hoặc referrer. Người dùng tự điền nội dung, tự bật đính kèm thông tin thiết bị nếu muốn và chọn gửi qua kênh hiện có. Cảnh báo issue GitHub công khai đặt ngay trước nút gửi; không gửi nội dung tự động.

## Giải của tôi (hồ sơ WCA)

Từ danh mục Tìm tính năng/Thêm hoặc menu tài khoản, **Giải của tôi** mở thẳng mục giải của tài khoản đã đăng nhập (2 thao tác duyệt/chọn, tối đa 3 khi tìm kiếm). Liên kết mở một màn hình chỉ xem riêng trong Hồ sơ, không phụ thuộc khối Giải của tôi có bị ẩn trong bố cục tùy chỉnh hay không. Người chưa liên kết WCA ID thấy hướng dẫn và nút về Hồ sơ để liên kết; chưa đăng nhập vẫn cần đăng nhập. Link #wca-competitions cũ được hỗ trợ. Không thay đổi hay ghi đè bố cục đã lưu.

## Xu hướng luyện case

Danh mục Tìm tính năng/Thêm → lọc **Xu hướng luyện case theo thời gian** → chọn (tối đa 3 thao tác) mở `/timer?view=case-trend` chỉ đọc, không phụ thuộc bố cục hoặc chế độ relay/bấm giờ đã chọn. Dùng lại đúng thẻ dữ liệu luyện case đã có; không dựng đồng hồ, đổi scramble, phiên hay lịch sử. Liên kết có scramble hoặc yêu cầu Coach không bị chuyển thành trang thống kê. Bấm Về Bấm giờ để quay lại chế độ đã chọn.
