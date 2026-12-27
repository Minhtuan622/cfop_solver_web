# Keyhole F2L: một ví dụ học có kiểm chứng

- Điểm vào: Tìm tính năng, gõ "keyhole f2l", rồi mở **Bài tập Keyhole F2L**
  (ba thao tác). Bài "Tận dụng slot còn trống" (3×3, chặng 6) cũng có liên
  kết trực tiếp. Nút về lộ trình học dùng hành vi nhớ bài đang mở hiện có.
- Trang chỉ phát lại một trường hợp 3×3 cố định ở cách cầm trắng D, xanh lá F;
  không chạy WASM để tìm lời giải, không tự ghi lịch sử, không đánh dấu bài học.
  Người học có thể dùng khối ảo 2D hoặc tự chuẩn bị khối thật.
- Chuẩn bị từ khối giải: `L' U L D R U R' D'`. Công thức cho ví dụ:
  `D R U' R' D'`. Từng checkpoint phát lại trên mô hình sticker trong trình
  duyệt. Unit test đối chiếu từng trạng thái với engine Rust/WASM độc lập.
- Trước: Cross đúng, góc DRF đúng, cạnh FR ở UF; slot FL chưa giải, hai slot sau
  đúng. Sau D, góc đích ở DBR; cubie đang ở vị trí góc FL dịch sang DRF.
  Trước khi trả D', cạnh FR đã chèn, góc đích vẫn ở DBR và Cross đang lệch.
  Sau D', Cross và slot FR đúng, hai slot sau được trả nguyên trạng; FL vẫn
  chưa giải. Không khẳng định hai slot sau "không bị động" trong mỗi nước.
- Bảng trạng thái góc/cạnh từng slot và vị trí mảnh đích tính từ sticker thật,
  không từ text gắn nhãn; cuối ví dụ không báo đã giải xong cả khối.

Đây mới là **ví dụ Keyhole**, không phải hỗ trợ tự động sinh Keyhole cho các
trạng thái bất kỳ. Ví dụ Pseudo F2L bên dưới minh họa hai slot cùng hoàn thành;
Multislotting tổng quát vẫn cần các ví dụ và điều kiện tìm kiếm riêng. Nếu
sau này thêm bộ tìm kiếm Keyhole có giới hạn, cần kiểm tra precondition,
cùng trạng thái ban đầu, toàn bộ replay, giữ các slot đã giải và báo thất bại
khi không chứng minh được, không tự gắn nhãn hoặc chạy ngầm.

## Ví dụ Pseudo F2L: hai slot cùng hoàn thành

Finder: "pseudo f2l" → bài tập; hoặc chuyển ví dụ từ trang Keyhole.
Chuẩn bị từ khối đã giải: `R U R' U R U2 R' D R U R' D'`; phục hồi bằng
`D R U' R' D'`. Khi bắt đầu, Cross và hai slot sau đã đúng; góc FR và
cạnh FL đúng, nhưng góc FL ở UFL và cạnh FR ở UF. Tại bước 3, góc thuộc
FL ở URF, cạnh FR ở UR; bước 4 chèn chúng cạnh nhau ở vị trí FR, dù thuộc
hai slot khác nhau. Bước D' cuối trả cả hai slot trước, Cross và hai
slot sau đúng; tầng cuối vẫn chưa giải. Không tuyên bố đây là thuật toán
tối ưu, hoặc engine tự sinh Pseudo F2L/Multislotting cho mọi trường hợp.
