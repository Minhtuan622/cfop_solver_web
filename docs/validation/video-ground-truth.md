# Video Reconstruction: quy trình tạo ground truth video thật tại máy

Tool `scripts/video-analysis/ground-truth.mts` chuẩn bị mốc khung, đối chiếu hai bản ghi độc lập và tập hợp clip/nhãn vào định dạng sẵn có của `video:recon` / `video:bench`. **Không chạy engine hay bộ giải để tạo move đáp án, không tải video lên đâu, không đụng Timer, lịch sử hoặc Coach.** Đây là kiểm tra sự nhất quán của nhãn và khai báo của người soát, không phải chứng nhận video thật hay độ chính xác nhận diện. Chưa có video thật được người dùng cung cấp và gắn nhãn độc lập, vì vậy chưa thể báo kết quả nhận diện trên footage thật.

## 1. Chuẩn bị thật, không dùng lời giải dự đoán làm nhãn

- Có người quay đồng ý cho dùng clip để kiểm thử; giữ video/frame/nhãn tại thư mục riêng, **không commit**, không dùng video của người khác khi chưa được phép. Trong manifest chỉ dùng ID bí danh `p01`, `device-01`, `reviewer-a`… không cần tên, email hay thông tin cá nhân.
- Cài Node/pnpm và dependency của repo như hướng dẫn phát triển; cài FFmpeg (`ffprobe` trên `PATH`) tại máy. Dùng kit đã đóng băng `scripts/video-analysis/kits/kit-v1.json` để biết scramble, theo quy ước trắng trên, xanh lá trước. Có thể giải theo cách khác thực tế; không chép danh sách move trong kit hoặc kết quả engine vào nhãn. Mỗi người soát phải xem clip gốc (hoặc bản WebM chuẩn hóa) độc lập, chưa thấy dự đoán và chưa thấy bản soát của người kia.
- Quay đầy đủ khối và tay, đầu/cuối rõ. Bổ sung nhiều tốc độ/góc quay/độ che khuất, xoay khối, wide/slice/half turn, dừng giữa giai đoạn. Đối chiếu độc lập thêm Smart Cube nếu có, nhưng lưu ý log Smart Cube có thể thiếu xoay cả khối và timestamp đồng hồ khác; đối chiếu bằng khung hình thực, không tự ghép mốc thiếu.
- Chuẩn bị clip WebM VP8/VP9, 10–240fps, thời lượng không quá 60 giây (dung sai metadata 0,5 giây), mốc khung bắt đầu 0 và cadence đều. Mỗi PTS phải nằm trong 2 ms quanh mốc index/fps; số frame phải bằng round(thời lượng × fps), đúng cách recon lấy mẫu. Padding nhỏ được chấp nhận nếu không làm thay đổi số frame; audio/container kéo dài hơn video phải chuẩn hóa lại video-only trước khi soát. Nếu clip điện thoại là MP4/MOV hoặc biến thiên fps, chuẩn hóa **trước khi** soát, ở máy cục bộ. Ví dụ bản 30fps (có thể chọn 60fps nếu nguồn đủ):

```bash
ffmpeg -i source.mp4 -an -vf fps=30 -c:v libvpx-vp9 -crf 24 -b:v 0 clip-01.webm
```

Tạo thư mục riêng bằng `mkdir -p tmp/recordings` trước khi ghi manifest/clip; đặt kết quả WebM cùng thư mục đó. Kit có thể đề xuất tên MP4/MOV để quay, nhưng CLI chỉ nhận WebM VP8/VP9 thực, không nhận đổi tên đuôi file. Giữ nguyên bản gốc riêng. Bản chuẩn hóa có thể rớt/lặp khung: nhãn và mọi kết quả thời điểm ở đây chỉ áp dụng cho **đúng byte WebM đã soát**. Không được dùng mốc ghi trên bản gốc cho bản đổi fps. ffprobe kiểm metadata và PTS từng khung; nếu không đều hoặc clip bắt đầu khác 0, chuẩn hóa lại rồi soát mới. Ưu tiên 30/60fps và kích thước đủ rõ, không cần 4K. Không cần tải công cụ từ script, đăng nhập hoặc gửi dữ liệu ra ngoài.

## 2. Manifest và hai bản soát riêng

Tạo `tmp/recordings/manifest.json` (hoặc thư mục riêng ngoài repo); đặt clip tại **cùng thư mục**, tên file đơn giản, không đường dẫn/URL/symlink. Ví dụ một mẫu manifest (không có clip thật đi kèm):

```json
{
  "version": 1,
  "mode": "recorded",
  "kit": "kit-v1",
  "clips": [
    {"id":"real-01","kitId":"kit-01","file":"clip-01.webm","participant":"p01","device":"device-01","split":"development","consent":true},
    {"id":"real-02","kitId":"kit-02","file":"clip-02.webm","participant":"p02","device":"device-02","split":"holdout","consent":true}
  ]
}
```

Giữ `holdout` ngoài quá trình chỉnh engine/ngưỡng. Không dùng cùng participant/device cho cả hai tập, không lặp file/hash/id. Một clip hoặc một người không đủ để đánh giá đa dạng thiết bị; một tập chưa có holdout chỉ là phát triển.

Chạy từ thư mục repo:

```bash
node --import tsx scripts/video-analysis/ground-truth.mts --manifest tmp/recordings/manifest.json --prepare
```

Mỗi clip tạo `<id>.frames.csv` (`frame,timeMs`, chỉ số 0-based, từ PTS thực) và `<id>.review-a.json`, `<id>.review-b.json` với SHA-256 byte video. Hai file **trống move**, không có gợi ý move từ kit/engine. `--prepare` không ghi đè file đã soát; nếu clip bị đổi hash hoặc frame index không còn khớp, dùng id/thư mục mới. Đừng ghi đè bản đang soát. Có thể dùng trình phát cục bộ có bước khung hoặc xuất ảnh theo khung bằng FFmpeg (giữ ảnh ngoài git); dùng CSV để đối chiếu chính xác thời điểm, không dùng đồng hồ FPS ước tính.

Mỗi reviewer chỉ điền file của mình, `annotator` khác nhau, `method` là `independent-frame-review`, `reviewedWithoutPrediction: true` **chỉ khi đúng sự thật**. Nhập scramble từ phiếu quay, hướng cầm thực tế từ hướng WCA (`""` nếu không xoay, `"z2"` nếu xoay z 180°, không điền nếu còn bất định). Nếu hướng cầm khác kit nhưng hai người đồng ý và chuỗi giải đúng, tool giữ hướng đã quan sát và báo khác kit. Không tự sửa hướng theo dự đoán.

Ví dụ **định dạng minh hoạ** một đoạn nhãn, không phải lời giải/video thật:

```json
{
  "version": 1,
  "clipId": "real-01",
  "videoSha256": "<giữ nguyên hash tool tạo>",
  "annotator": "reviewer-a",
  "method": "independent-frame-review",
  "reviewedWithoutPrediction": true,
  "scramble": "<scramble từ phiếu quay>",
  "inspection": "z2",
  "moves": [
    {"move":"R2","startFrame":31,"endFrame":36},
    {"move":"r'","startFrame":44,"endFrame":49},
    {"move":"x","startFrame":52,"endFrame":56}
  ],
  "phases": []
}
```

- Điền **toàn bộ** thứ tự ký hiệu thực thi; dùng `r` cho wide `Rw`, `M/E/S`, `x/y/z`, dấu `'` và `2`. Đừng gom hai ký hiệu thành một hoặc bỏ cặp triệt tiêu, vì ETM/STM và xoay khối phụ thuộc thực thi chứ không chỉ trạng thái cuối.
- `startFrame` là khung đầu thấy chuyển động của nước, `endFrame` là khung đầu đã kết thúc nước; end phải lớn hơn start. Hai khoảng có thể chia sẻ mốc biên, không được chồng lấn. Nếu bị che khuất không xác định được mốc, đánh dấu là clip chưa đủ nhãn và quay/soát lại; không bịa thời điểm. Tool đòi mọi move có khoảng; dữ liệu điểm không dùng cho pause.
- `phases` nếu xác định độc lập: mảng `{ "name": "cross", "from": 0, "to": 6 }` với `from` inclusive, `to` exclusive (chỉ số move 0-based). Các phase có độ dài dương, liền nhau, phủ đúng toàn chuỗi, bỏ phase skip. Thống nhất tên để so sánh (ví dụ `cross`, `f2l_FL`, `f2l_BR`, `f2l_FR`, `f2l_BL`, `oll`, `pll`). Để `[]` ở cả hai bản nếu chưa biết; báo thiếu độ phủ phase, không gán phase từ solver.
- So sánh hai file sau khi đã ghi độc lập. Nếu khác move, hướng hoặc mốc lệch hơn một khung, quay lại clip cùng người soát thứ ba để giải quyết, lưu lại bản ghi ban đầu bên ngoài tập chuẩn. Không sửa nhãn theo engine. Tool từ chối chứ không tự chọn/ghép nước. Mốc của reviewer A là mốc chuẩn đã chọn trước; reviewer B phải khớp từng ký hiệu và từng biên trong một khung. Không tính trung bình mốc đoán.

## 3. Kiểm tra và đóng băng đầu vào benchmark

```bash
node --import tsx scripts/video-analysis/ground-truth.mts --manifest tmp/recordings/manifest.json --out tmp/recordings/frozen-v1
```

Tool kiểm SHA-256, metadata/frame PTS của clip, hai reviewer khác nhau và khai báo độc lập/consent; đối chiếu scramble từ kit bằng trạng thái khối, hướng cầm đã quan sát, toàn bộ chuỗi move thật giải được scramble qua phép biến đổi khối, mốc frame hữu hạn/đúng thứ tự và phase nếu có. Không so move với lời giải của kit. Nếu bất kỳ clip nào chưa hợp lệ, không tạo tập đầu ra. Không dùng lại thư mục đã có (tránh nhãn cũ). Khi thành công, **sao chép local** byte WebM sang `development/` và/hoặc `holdout/` cùng file `.json` tương ứng; cần dung lượng cục bộ đủ. `validation.json` ở thư mục gốc ghi hash manifest/kit/clip, nhãn đã đóng băng và từng reviewer, mức đồng thuận biên, độ phủ phase; `mode: recorded` chỉ là khai báo + kiểm tra nhất quán, không chứng minh nguồn video/độc lập một cách tự động. Đầu ra `mode: fixture` dùng cho kiểm thử tooling, nhãn `synthetic` và trạng thái `fixture-only-not-real-evidence`, **tuyệt đối không báo đó là kết quả ghi hình thật**.

Ví dụ chạy riêng tập holdout đã đóng băng (cần Chromium local có decode VP8/VP9; không có thì dừng và báo thiếu):

```bash
pnpm video:recon --dir tmp/recordings/frozen-v1/holdout --out tmp/recordings/pred-holdout-blind --blind --require-frozen
pnpm video:bench --labels tmp/recordings/frozen-v1/holdout --predictions tmp/recordings/pred-holdout-blind --blind --enforce-gate --require-frozen --report tmp/recordings/blind-report.json
pnpm video:recon --dir tmp/recordings/frozen-v1/holdout --out tmp/recordings/pred-holdout-known --require-frozen
pnpm video:bench --labels tmp/recordings/frozen-v1/holdout --predictions tmp/recordings/pred-holdout-known --enforce-gate --require-frozen --report tmp/recordings/known-report.json
```

Benchmark frozen bắt buộc tách đúng chế độ: bỏ `--blind` nghĩa là known. Kết quả phải khai báo
`producer: engine` và giữ đúng hash đầu vào; khai báo nguồn không tự chứng minh công cụ nào thực sự tạo file.
Known phải có frame WCA, scramble/inspection khớp chính xác đầu vào đã cung cấp, có move và mốc đầu/cuối nhất quán.
Sai chế độ, nguồn hoặc metadata được tính là kết quả không khả dụng; hash sai vẫn là lỗi đầu tiên. Không coi đây là
chứng minh độ chính xác nhận diện thực.


Không dùng `--limit` để tuyên bố đạt gate đầy đủ. Giữ báo cáo blind/known tách riêng, kể cả clip thất bại/huỷ/không có dự đoán; `--enforce-gate` chỉ đạt khi đủ coverage và ngưỡng hiện có (90% accuracy, 80% flag recall; blind còn kiểm trạng thái bắt đầu và giải độc lập). Báo số lượng, nhóm thiết bị/tốc độ/góc quay, sai nhận diện, thời điểm, phase coverage, ETM/STM/rotation và gap theo nhãn khi bổ sung bộ chấm; không suy diễn TPS/phase/case trên video chưa kiểm chứng. Tập fixture và synthetic chỉ kiểm cơ chế; không đủ điều kiện khuyên tập luyện hay ghi trace vào Timer/Coach. Khi chưa có clip thật và hai bản soát độc lập, **blocker là dữ liệu**, không phải thêm suy đoán từ engine.


### Phân biệt lỗi và độ phủ

`missing-video-or-metadata` báo thiếu cặp WebM/JSON hoặc metadata đầu vào, chưa chạy tracking. `reconstruction-error` báo lỗi thực thi/giải mã; `no-cube`, `no-solved-end`, `no-moves` là engine đã chạy nhưng không tạo được bản dựng. `cancelled/not-processed` là lượt chưa chạy. Xem `report.unavailable`, `report.missing` và `report.validation.coverage` theo toàn bộ tập đóng băng, không bỏ các lượt fail. Smoke E2E opt-in (`RUN_VIDEO_INGEST_SMOKE=1 pnpm exec playwright test e2e/video-ingestion.spec.ts`, cần Chromium hỗ trợ) với clip tổng hợp có sẵn chỉ xác minh cặp file có metadata vào được decoder blind và ghi đúng độ phủ; không thay cho hai bản soát thật hoặc ngưỡng accuracy. Test thường vẫn kiểm đúng byte, metadata đã đo và nhãn không có mốc tự đoán.

**Hợp đồng split đóng băng (validation.json v2):** recon và bench đối chiếu toàn bộ danh sách nhãn/video và SHA-256 trước khi chạy. Thiếu/thừa thành viên hoặc byte đã đổi sẽ dừng, không thu nhỏ mẫu số; dự đoán phải khớp hash manifest/nhãn/video, nếu cũ hoặc thiếu thì tính là không có kết quả. Với manifest v1 cần stage lại; benchmark nghiêm ngặt của nhãn recorded không được dùng thư mục generic chưa đóng băng. Đây là kiểm tra nhất quán dữ liệu local, không xác thực độc lập nguồn video hay ngăn người có quyền sửa lại toàn bộ manifest. Fixture vẫn chỉ là synthetic, không phải bằng chứng độ chính xác thực.
