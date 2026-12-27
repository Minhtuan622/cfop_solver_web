# Phân tích video: bộ đo và dữ liệu test

Tính năng "Phân tích video" (dựng lại lời giải 3×3 từ video người dùng quay) đang làm theo giai đoạn.
Tài liệu này ghi phần **giai đoạn 0**: format kết quả chung, bộ chấm điểm, video tổng hợp và bộ kịch bản
quay video test. Chưa có giao diện hay engine nhận diện; các phần đó sẽ dùng lại đúng format và bộ chấm ở đây.

Mã nằm ở:

- `client/src/features/video-analysis/lib/reconstruction.ts`: format kết quả (`VideoReconstruction`) và đáp án (`VideoLabel`), kiểm tra một chuỗi move có giải được khối không.
- `lib/moveSequence.ts`, `lib/reconstructionMetrics.ts`: căn chuỗi move và chấm điểm.
- `lib/moveGeometry.ts`: hình học từng move (trục, lớp, góc) suy ra từ chính hoán vị của `fastCube`.
- `lib/syntheticPlan.ts`, `lib/webmMuxer.ts`, `synthetic/syntheticRenderer.ts`: video tổng hợp.
- `lib/recordingKit.ts`: trang kịch bản quay.
- `scripts/video-analysis/`: `synth.mts`, `kit.mts`, `bench.mts` (chạy qua `pnpm video:synth`, `pnpm video:kit`, `pnpm video:bench`) và bộ kịch bản đã đóng băng `kits/kit-v1.json`.

## Quy ước hướng khối

Scramble luôn áp lên khối ở hướng WCA: trắng trên, xanh lá trước. `inspection` là các nước xoay cả khối
đưa khối về hướng cầm lúc bắt đầu giải; bộ dữ liệu hiện dùng `z2` (trắng xuống dưới, xanh lá vẫn ở trước).
Các move tính từ hướng cầm đó, giống reconstruction trên reco.nz. Một kết quả hợp lệ khi
`scramble` rồi `inspection` rồi `moves` đưa khối về trạng thái đã giải ở hướng bất kỳ (`checkReconstruction`).

Lời giải mẫu lấy từ bộ giải CFOP Rust/WASM với cùng tuỳ chọn trang Giải Rubik (cross ở mặt D), chạy thẳng trong
Node qua `scripts/video-analysis/node-solver.mts`.

## Format

Kết quả dựng lại, do engine tự nhận diện hoặc người dùng dựng tay:

```json
{
  "version": 1,
  "scramble": "R U R' F2 …",
  "inspection": "z2",
  "producer": "engine",
  "moves": [{ "move": "U'", "startMs": 1338, "endMs": 1512, "confidence": 0.93 }]
}
```

Mỗi move là một ký hiệu đơn (`R`, `r'`, `M2`, `y`…; viết `Rw` thành `r`). `confidence` từ 0 đến 1; dưới
`DEFAULT_FLAG_THRESHOLD` (0,6) thì giao diện sẽ tô màu nghi ngờ.

Đáp án (`VideoLabel`) có thêm `id`, `source` (`synthetic` hoặc `recorded`), `phases` (cross, f2l_XX, oll, pll,
theo chỉ số move) và với video tổng hợp thì có thời điểm từng move, thông tin video và toàn bộ tham số dựng hình
(`render`). `findLabelProblems` kiểm đáp án: giải được khối, thời điểm không chồng nhau, phase phủ đúng các move,
move cuối nằm trong video.

## Cách chấm

`scoreReconstruction(kết quả, đáp án)` căn hai chuỗi move theo khoảng cách chỉnh sửa (Levenshtein) trên từng move,
nhưng ghép miễn phí các đoạn ngắn (tối đa 3 move mỗi bên) cùng trục có cùng tác dụng lên khối: `R R` với `R2`,
`R M'` với `r`, `r L'` với `x`, `L R` với `R L`, `U D'` với `y E`; đoạn tự triệt tiêu như `U U'` trong đáp án có thể được bỏ qua. Hai move thừa tự triệt tiêu ở dự đoán không được ghép miễn phí vào một move đúng (kể cả không liền nhau, như `L R L'` so với `R`), trừ khi đáp án cũng có nhóm triệt tiêu tương ứng.
Lỗi đếm trên move gốc nên một move bị sót không kéo theo hai move bên cạnh bị tính sai.

| Chỉ số | Định nghĩa |
|---|---|
| Độ chính xác | 1 − số lỗi / số move đáp án; gộp cả bộ thì tính trên tổng số move |
| Lỗi được đánh dấu | tỷ lệ lỗi nằm ở move có độ tin cậy dưới ngưỡng; move bị sót tính là được đánh dấu nếu move ngay trước hoặc sau nó bị đánh dấu |
| Độ chính xác của đánh dấu | tỷ lệ move bị đánh dấu thật sự dính lỗi |
| Lượt đúng hoàn toàn, số lỗi trung vị mỗi lượt | như tên |
| Giải được khối | chuỗi đoán có đưa khối về đã giải không |
| Lệch thời điểm | độ lệch điểm giữa của move khớp, chỉ có với video tổng hợp |

Điểm quyết định sau giai đoạn 2 (`RECOGNITION_GATE`): độ chính xác từ 90% **và** lỗi được đánh dấu từ 80%.
Đạt thì giữ engine cổ điển; chưa đạt thì giai đoạn 3 thay khối đọc màu bằng model nhỏ chạy trong trình duyệt.

## Video tổng hợp

```bash
pnpm build:solver                 # một lần, nếu chưa có packages/solver/solver-wasm/pkg
pnpm video:synth --count 20 --seed 1 --out tmp/video-synthetic
pnpm video:synth --help           # kích thước, fps, tốc độ, chỉ sinh đáp án
```

Mỗi video có scramble ngẫu nhiên (21 move mặt), lời giải CFOP từ bộ giải và thời điểm theo tốc độ chậm/vừa/nhanh
(nghỉ nhìn giữa các phase, thỉnh thoảng dừng giữa phase, giữ yên 0,8–1,5 giây ở hai đầu). Cảnh đổi ngẫu nhiên theo
seed: góc máy (từ trước-phải, hơi cao), khối chiếm 30–60% chiều cao khung, lệch tâm, nghiêng, rung nhẹ, ánh sáng,
màu nền, màu sticker lệch nhẹ, độ bóng, viền sticker, khối lắc nhẹ trong tay, nhoè chuyển động (trộn 1–4 khung con),
nhiễu hạt và tay giả che một phần sticker. Cùng seed cho cùng đáp án và cùng cảnh.

Video được dựng trong Chromium của Playwright: Three.js vẽ từng frame đúng thời điểm, WebCodecs mã hoá VP9
(dự phòng VP8) với timestamp chính xác, `webmMuxer.ts` ghép WebM có Duration và Cues để tua được ngay. Không quay theo
thời gian thực nên máy chậm cũng không rớt frame. Dùng WebM/VP9 vì Chromium bản mã nguồn mở (bản Playwright dùng)
không giải mã được H.264. Trong môi trường cloud cần
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`.

Đo ngày 05/12/2026 trên cloud: video 960×540, 30fps dài 17–47 giây dựng trong 12–60 giây, nặng 1,8–12 MB
(nhiễu hạt làm file to hơn). `ffprobe` đọc đúng VP9, 30fps, đủ số frame; thẻ `<video>` của Chromium mở qua blob URL
(như file người dùng tải lên) báo đúng thời lượng và tua tới giữa/cuối video trong dưới 100 ms.

Giới hạn: hình sạch hơn video thật, tay giả chỉ là khối tròn, không có ngón tay gạt sticker hay khối bị nghiêng mạnh.
Vì vậy video tổng hợp dùng để test tự động và đo phần tìm move; độ chính xác ở điểm quyết định đo trên video quay thật.

## Bộ kịch bản quay video test

```bash
pnpm video:kit                    # in lại trang từ kits/kit-v1.json vào tmp/video-kit/
```

Trang `kit-v1.html` (in được) có 15 lượt: scramble, lưới màu sau khi đảo để tự kiểm, hướng cầm và lời giải chia
theo phase. Người quay làm đúng từng move, mỗi lượt một video (khoảng 15–30 giây), đặt tên file theo mã lượt
(`kit-01.mp4`…). Bộ kịch bản được **đóng băng** trong `scripts/video-analysis/kits/kit-v1.json`: video quay theo bộ nào
thì chấm bằng đúng bộ đó, kể cả khi bộ giải đổi sau này. `--regenerate` tạo bộ mới với tên khác (ví dụ `--name kit-v2`);
ghi đè bộ đã có phải thêm `--force`. Test `recordingKit.test.ts` kiểm mọi lượt trong bộ đã đóng băng đều giải được khối.

Video quay thật **không commit** vào repo (repo public, video có tay và có thể có mặt người quay, file nặng).
Để ở thư mục riêng ngoài git, ví dụ `tmp/recordings/`, với sự đồng ý của người tham gia.

**Kit chỉ là phiếu quay, không phải đầu vào của recon**: file MP4/MOV từ điện thoại và JSON kit không có metadata
video thực. Không đổi đuôi file thành WebM, không chép move trong kit làm nhãn thực tế. Theo
[quy trình ground truth local](video-ground-truth.md) để chuyển mã tại máy sang VP8/VP9 WebM có cadence đều, tạo manifest,
chạy `ground-truth.mts --prepare` để lấy PTS thực và hai mẫu soát trống, rồi điền hai bản soát độc lập theo từng khung.
Sau khi đồng thuận, `ground-truth.mts --out` kiểm hash/metadata và tạo cặp `<id>.webm` / `<id>.json` cùng tên trong
`development/` hoặc `holdout/`; JSON ghi scramble/hướng/move đã soát và `video.file,width,height,fps,durationMs`.

Ví dụ chạy **sau khi** hai người soát xong, từ thư mục repo (manifest và cách điền mô tả trong link trên):

```bash
node --import tsx scripts/video-analysis/ground-truth.mts --manifest tmp/recordings/manifest.json --prepare
# Sau khi điền và đối chiếu độc lập hai bản review của từng clip:
node --import tsx scripts/video-analysis/ground-truth.mts --manifest tmp/recordings/manifest.json --out tmp/recordings/frozen-v1
pnpm video:recon --dir tmp/recordings/frozen-v1/holdout --out tmp/recordings/pred-blind-v1 --blind
pnpm video:bench --labels tmp/recordings/frozen-v1/holdout --predictions tmp/recordings/pred-blind-v1 --blind --enforce-gate --report tmp/recordings/blind-report-v1.json
```

Mỗi đợt thử dùng thư mục dự đoán mới, không dùng `--limit` để báo đầy đủ độ phủ. Chưa có clip thật được phép dùng và
hai bản soát độc lập: quy trình trên sẵn sàng, nhưng chưa có kết quả kiểm định thật.

## Benchmark

```bash
pnpm video:bench --self-test                                   # kiểm chính bộ chấm, không cần video
pnpm video:bench --labels tmp/video-synthetic --predictions <thư mục kết quả> --report tmp/bench.json
pnpm video:bench --labels tmp/recordings/frozen-v1/holdout --predictions <thư mục kết quả> --blind --enforce-gate
```

Kết quả đặt ở `<thư mục>/<id>.json`; lượt thiếu kết quả tính đúng 0 điểm (kể cả đáp án có move tự triệt tiêu); `--enforce-gate` trả mã thoát 1 nếu gate không đạt hoặc thiếu bất kỳ kết quả nào, vẫn ghi báo cáo nếu có `--report`. Mặc định CLI chỉ báo cáo để thử nghiệm. `--self-test` tạo kết quả giả từ đáp án với
lỗi biết trước. Trên `kit-v1` (05/12/2026): bản sao đúng đạt 100%; khoảng 5% lỗi, đánh dấu hết, cho độ chính xác
93,2% và 98,2% lỗi được đánh dấu (đạt); khoảng 15% lỗi với một nửa được đánh dấu cho 85,2% và 49,2% (không đạt).

## Benchmark đọc mù (không biết scramble)

Trang `/video` hiện dùng chế độ đọc mù mặc định. `engine/blindReconstruct.ts` tìm khối đã giải ở cuối video,
đặt tên sáu màu theo hướng khối lúc đó rồi tìm move ngược về đầu. Scramble trả về là nghịch đảo của chuỗi move dự đoán,
**không phải scramble WCA đã được xác minh độc lập**; kiểm chuỗi đó giải chính scramble suy ra không chứng minh nhận diện đúng.

```bash
pnpm video:recon --dir tmp/video-synthetic --out tmp/video-predictions-blind --blind
pnpm video:bench --labels tmp/video-synthetic --predictions tmp/video-predictions-blind --blind --enforce-gate --report tmp/blind-report.json
```

- `video:recon --blind` không truyền scramble hay hướng cầm từ đáp án vào engine. JSON đầu ra ghi scramble suy ra,
  hướng cầm rỗng trong hệ tương đối cuối video, move/time/confidence thực tế, và metadata riêng của benchmark
  (`mode=blind`, `frame=solved-end-relative`, `status`, `startMs`, `endMs`, `lostFrames`). Chế độ mặc định
  `mode=known` vẫn ghi rõ scramble/hướng cầm **được cấp sẵn**, không coi chúng là dự đoán.
- Khi chấm mù, màu tương đối được đổi tên một lần theo sáu tâm ở trạng thái cuối đã giải của đáp án; không tìm phép xoay
  nào cho điểm cao nhất và không thay move. Trạng thái 54 sticker ở đầu sau đổi tên phải khớp trạng thái thực từ nhãn.
  Chuỗi move cũng phải giải khối **bắt đầu từ scramble và hướng cầm độc lập của đáp án**.
  Việc đúng trạng thái đầu và giải được khối chưa đảm bảo mọi move đúng: vẫn dùng căn chuỗi và gate 90%/80% như trên.
- `--blind` yêu cầu metadata chế độ mù, tránh chấm nhầm các kết quả legacy từng ghi scramble/hướng cầm đáp án.
  Báo cáo tách riêng `summary.gate` (move/flag) và `validation.passed` (gồm độ phủ, kiểm độc lập trạng thái mù).
  `blind.scores` ghi đúng trạng thái đầu/hướng tương đối, việc giải từ đáp án, sai số mốc đầu/cuối khi nhãn có thời gian,
  và tỷ lệ move có confidence trên ngưỡng. Chẩn đoán từng phase chỉ tính move khớp được gán rõ vào một phase trong đáp án,
  số move khớp/tổng move, confidence và sai số mốc cuối nếu có nhãn thời gian. Không đo mốc của đoạn tương đương xuyên phase.
  Đây không phải nhận diện phase/case độc lập và tỷ lệ confidence **không phải** tỷ lệ move đúng.
- Thiếu file dự đoán, JSON lỗi, lượt không đọc được hoặc bị huỷ đều chấm 0, không loại khỏi mẫu. Lượt ghi `cancelled`
  trước khi chạy; kể cả `--limit` bỏ qua lượt hoặc Chromium bị gián đoạn cũng không dùng lại kết quả cũ. Dùng thư mục
  đầu ra riêng cho mỗi đợt thử. `--enforce-gate` trả mã 1 khi bất kỳ kiểm tra nào không đạt, nhưng vẫn ghi báo cáo.
  Không bật cờ này thì chỉ báo cáo để nghiên cứu và giữ hành vi CLI cũ.
- `missing-video-or-metadata` là lỗi đầu vào (thiếu file WebM cùng tên hoặc metadata `video`), không phải lỗi tracking.
  `reconstruction-error` nghĩa là bước mở/giải mã/tua/chạy engine lỗi; `no-cube` / `no-solved-end` / `no-moves`
  là engine đã chạy nhưng không tạo được bản dựng. `cancelled/not-processed` là lượt chưa xử lý. Xem
  `report.unavailable`, `report.missing` và `report.validation.coverage` để giữ tất cả lượt thất bại trong mẫu.
- `invalid-prediction-timeline`: move đảo thứ tự, chồng thời gian hoặc vượt điểm cuối clip đều chấm 0 trong cả known/blind.
  Chấp nhận mốc chạm nhau hoặc tại một thời điểm; không coi đó là bằng chứng thời lượng vật lý. Điểm cuối chỉ nới đến
  giới hạn lấy mẫu của decoder (số frame làm tròn chia fps, làm tròn lên mili giây).
- Smoke E2E `video-ingestion.spec.ts` dùng đúng WebM VP9 tổng hợp 320×180, 30fps, 466 frame đã có trong repo,
  metadata từ ffprobe có hash byte cố định. Test thường kiểm hash/metadata/nhãn. Smoke decoder chạy **opt-in**
  vì chưa đo thời gian trên Chromium CI; không chạy trong gate phát hành thông thường. Trên máy có Chromium Playwright
  hỗ trợ, chạy `RUN_VIDEO_INGEST_SMOKE=1 pnpm exec playwright test e2e/video-ingestion.spec.ts`.
  Test này chạy CLI blind thật và chấm độ phủ (không đặt ngưỡng accuracy); không gán mốc move chưa biết và
  không đóng giả clip thật hoặc bản soát độc lập.

Các test dùng fixture JSON tổng hợp kiểm cả trường hợp hướng cầm xoay, chuỗi move đúng nhưng scramble dự đoán sai,
chuỗi nghịch đảo sai dù tự giải được, và kết quả thiếu/huỷ. Đây là kiểm **bộ chấm**, chưa phải số liệu chất lượng nhận diện
trên video thật. Trước khi dùng kết quả để khuyên tập luyện: thu video thật có scramble/hướng cầm, chuỗi move và mốc phase
được ghi/đối chiếu độc lập (log Smart Cube hoặc người soát khung), giữ video ngoài git; đánh giá trên bộ người quay/thiết bị
tách riêng, gồm lỗi nhận diện và thời điểm, độ phủ, thời gian xử lý. Không đánh giá TPS, pause hay case yếu từ video chưa kiểm chứng.

## Đối chiếu video với lượt Timer đã có (xem thử)

Từ Kết quả, mở chi tiết một lượt 3×3 thường, hợp lệ, không có hình phạt và có scramble nguồn Timer; chọn **Đối chiếu video**.
ID lượt chỉ nằm trong fragment URL (`#solve=…`), không gửi máy chủ; tra đúng lịch sử cục bộ, không dò theo thời gian gần nhất.
Nếu mất lượt, bị xoá, bị chuyển vào phiên luyện, hoặc scramble/thời gian/nguồn đã đổi trong khi xem thì yêu cầu chọn lại.
Chỉ dùng lượt có nguồn manual/Bluetooth/Smart Cube rõ ràng; chưa hỗ trợ dữ liệu nguồn không rõ hay video cũ.

Chọn file video trên máy, xem hướng cầm lúc bắt đầu giải (trắng trên, xanh lá trước theo WCA; hoặc xoay cả khối `x/y/z`).
Lưới màu cho thấy trạng thái dự kiến từ scramble thật/hướng đã chọn. Nút đọc chạy engine biết scramble và hướng cầm,
có tiến độ/huỷ; người dùng xem các nước nghi ngờ, tua video và sửa hoặc nhập tay. Chỉ kiểm chuỗi giải được scramble thật hay không;
không tuyên bố nhận diện đúng hoặc xác minh video đúng lượt. Thời gian Timer và khoảng nước đầu–cuối ước tính hiện riêng;
không tính TPS, phase hoặc case cho Coach từ bản xem thử.

Đây là luồng chỉ đọc, chạy tại thiết bị, tách khỏi trang Video thông thường. Không lưu video/frame, không đổi lịch sử,
không tạo lượt mới, không đồng bộ và không chạm bản nháp Video cũ; khi rời trang kết quả xem thử mất. Kiểm thử nhận diện
trên clip có nhãn độc lập vẫn là điều kiện bắt buộc trước khi có tính năng gắn trace đã xác minh vào Timer.

## Chỉ số và mức kiểm chứng của bản dựng độc lập

Trang `/video` tính ETM/STM từ **chuỗi ký hiệu đang được xem**, không dùng số nước trong bản ghi đã đổi về
hướng tâm cố định để vẽ biểu đồ/lưu lịch sử. Hai quy ước của bảng này: mỗi ký hiệu xoay lớp (mặt ngoài, slice,
wide và nửa vòng) tính 1 ETM và 1 STM; xoay cả khối `x/y/z` tính 1 ETM nhưng 0 STM. Không gộp nước liên tiếp,
không triệt tiêu nước, không đếm scramble và hướng xoay trong inspection. Ví dụ `R R' r M2 x2` có ETM 5,
STM 4, một xoay cả khối. Các số đếm chỉ mô tả bản dựng hiện tại: engine có thể sót hoặc đọc sai nước.

TPS ở bảng này là STM chia thời gian đã đánh dấu (gồm cả khoảng trống), khác với TPS của Timer tính từ nguồn riêng.
Ban đầu chỉ hiện số đếm và khoảng thời gian có mốc hợp lệ (từ 1 ms); không hiện TPS. Phải có chuỗi giải được khối,
mốc đầu/cuối hợp lệ, thời điểm từng nước hữu hạn/nằm trong khoảng/không chồng lấn **và người dùng tự xác nhận** đã
đối chiếu toàn bộ nước và mốc với video gốc. Xác nhận này không chứng minh độ chính xác engine và không lưu vào bản nháp,
JSON, link chia sẻ, Timer, PB hay Coach. Sửa bản dựng, đổi nguồn video hoặc mở lại phải xác nhận mới. Chỉ tua/đổi vị trí phát không xoá xác nhận. Không sửa cách lưu lịch sử hiện có.

Sau xác nhận, nếu *mọi* move có cả thời điểm bắt đầu và kết thúc khác nhau, bảng liệt kê khoảng trống giữa hai move liên
tiếp từ 400 ms (kể cả xoay khối); tối đa năm khoảng dài nhất, bấm để chọn nước trước khoảng đó. Không tính khoảng trước
nước đầu/sau nước cuối. Khi chỉ có mốc điểm (nhập tay/dán nhiều nước), chồng lấn, mốc thiếu hoặc sai thứ tự thì không
suy diễn thời lượng nước hay khoảng dừng vật lý. Các khoảng này vẫn chỉ là khoảng trống theo dữ liệu người dùng duyệt,
không chứng minh vị trí tay hay nguyên nhân ngập ngừng. Xoay cả khối được đánh dấu riêng trong danh sách move.

### Tình trạng nhóm C (Video Reconstruction)

- **Motion/nhận diện nước**: engine thử nghiệm chạy tại thiết bị, có cờ nghi ngờ, sửa tay và benchmark blind/known tách biệt.
  Chưa có số liệu độ tin cậy trên bộ video thật độc lập; không coi chuỗi tự giải được là bằng chứng nhận diện đúng.
- **Giai đoạn CFOP**: có phân nhóm suy ra từ chuỗi hợp lệ; chưa đo độ chính xác mốc phase trên footage thật.
- **TPS/ETM/STM, xoay, khoảng trống**: đã có số đếm theo quy ước rõ ràng và phần thời gian có xác nhận người dùng, với
  giới hạn mốc điểm/overlap ở trên. Chưa có phân tích khoảng dừng độc lập từ motion.
- **3D đồng bộ**: [bộ xem bản dựng](video-replay.md) đồng bộ trạng thái sau nước ghi lại cuối cùng với đồng hồ video,
  có lưới màu mặc định và 3D tải lười. Mốc chồng lấn/trùng hoặc không có đồng hồ chuyển sang xem từng nước; không mô
  phỏng chuyển động thật giữa hai mốc.
- **So sánh thực tế với Solver**: [đối chiếu chỉ đọc](video-reference-comparison.md) dùng scramble độc lập đã lưu và hướng
  cầm được người dùng xác nhận, kiểm cả hai chuỗi cùng trạng thái xuất phát và so ETM/STM/mốc trạng thái, không so tốc độ
  người với Solver. Không gửi kết quả chưa kiểm chứng sang Coach.

### Kế hoạch ground truth video thật (tool đã sẵn sàng, chưa thu clip thật)

Xem [manifest, chuẩn hóa clip và hai bản soát độc lập](video-ground-truth.md) để thực hiện quy trình.

Quay với đồng ý của người tham gia, giữ clip ngoài git và xử lý cục bộ. Bắt đầu từ kịch bản đóng băng `kit-v1`, bổ sung các
lượt có xoay cả khối, slice, wide, half turn, pause, che khuất tay, nhiều thiết bị (30/60 fps), tốc độ và góc quay khác nhau.
Mỗi clip ghi scramble, hướng cầm bắt đầu, toàn bộ chuỗi ký hiệu thực thi (ETM/STM theo định nghĩa trên), mốc bắt đầu/kết
thúc từng nước và phase; đối chiếu log Smart Cube khi có và người soát từng khung độc lập, ghi bất đồng/mốc bất định thay vì
đoán. Giữ tập phát triển và tập kiểm riêng theo người/thiết bị, không chỉnh ngưỡng bằng tập kiểm; chạy blind và known riêng.
Dùng benchmark `--enforce-gate` hiện có (accuracy ≥90%, flag recall ≥80%), báo thêm tỷ lệ thiếu/huỷ/không đọc được, sai
scramble/hướng, lỗi thời điểm trung vị/p90, sai phase, sai ETM/STM/rotation và gap ≥400 ms theo nhãn; tách số liệu synthetic
và thật, báo theo clip và tổng số move. Chỉ cân nhắc khuyên tập luyện hoặc gắn trace đã xác minh vào lượt Timer sau khi đạt
điểm quyết định trên tập video thật độc lập và kiểm tra sai số thời gian/motion phù hợp; không tuyên bố đã đạt từ test JSON.

## Việc tiếp theo

- Giai đoạn 1 (PR 1, đã có): trang `/video` dựng lời giải bằng tay từ file video cục bộ (phát chậm, bước khung hình,
  nhập nước bằng bàn phím hoặc bàn phím bấm, lưới màu sau từng nước, lưu vào lịch sử với nguồn `video`, xuất/nhập JSON).
  Move được viết lại thành nước xoay mặt tâm cố định theo khung WCA (`frameConvert.ts`) để hộp phân tích và bộ so sánh
  đọc được; tên case PLL phụ thuộc khung của catalog nên chưa được kiểm trong test. Video không bao giờ được lưu hay gửi đi.
- Giai đoạn 1 (PR 2, đã có): quay bằng camera (`getUserMedia` + `MediaRecorder`, tối đa 60 giây, bước kiểm độ sáng/độ phân giải/fps
  và xác nhận khối nằm trọn khung), nhúng YouTube qua IFrame API (`youtube-nocookie`, chỉ để phát, không tải video về), câu mới trong
  trang Quyền riêng tư. CSP (report-only) thêm `frame-src` và `script-src` cho YouTube. WebM do MediaRecorder tạo ra thiếu thời lượng nên
  trình phát tua tới cuối một lần để trình duyệt tính ra. Thử tay còn lại: quay thật trên iPhone/Android (MediaRecorder trên Safari cho mp4).
- Giai đoạn 2: engine v1 (Web Worker + Rust/WASM đọc màu và tìm move), chạy benchmark trên video tổng hợp
  và video quay theo `kit-v1`, rồi xét điểm quyết định.

## Giai đoạn 2, PR A: đọc màu sticker từ khung hình (`reader/`)

Thư viện thuần TypeScript (chưa nối vào UI, chưa chạy trong Worker; việc đó thuộc PR C), nhận ảnh RGBA:

1. `locateCube`: nền = trung vị vành khung; thân khối là các điểm ảnh tối nối lại bằng giãn nở, bao lồi rút về lục giác (chỉ để khởi tạo).
2. `fitCubePose`: mô hình camera lỗ kim (tiêu cự cố định theo FOV dọc 52°), sáu tham số `yaw/pitch/roll/u0/v0/depth`. Leo đồi nhiều tầng,
   nhiều góc nhìn ban đầu: các đường kẻ lưới đen phải tối, tâm sticker phải sáng, điểm rơi vào vùng màu da (tay che) bị bỏ qua.
   Mô hình 3D giữ hình khối đúng dù bàn tay che nửa khối.
3. `sampleVisibleStickers`: chiếu tâm 27 facelet của ba mặt U/R/F, lấy trung vị ô nhỏ; điểm màu da được đánh dấu `occluded`.
4. `ColorPalette`: láng giềng gần nhất trong Lab, học từ các sticker không bị che ở khung đầu vì trạng thái đầu đã biết (scramble bắt buộc).

Đo: `pnpm video:synth --count 8 --seed 11 --width 640 --height 360 --out tmp/video-synthetic` rồi `pnpm video:read --dir tmp/video-synthetic --frames 30`
(khung đứng yên giữa các move, so với trạng thái thật từ đáp án).

| Kết quả (8 video tổng hợp, 4374 sticker) | Giá trị |
|---|---|
| Sticker không bị che đọc đúng | **99.9%** (3882/3885) |
| Mọi sticker (tính cả bị che) | 91.1% |
| Video không tay | 100% |
| Video có tay: phần sticker bị che | 15–18% |

Điểm quyết định của PR A (≥90% sticker đọc được) đạt. Hạn chế đã biết: chỉ video tổng hợp và chỉ khung đứng yên; FOV giả định 52° (thật có thể khác);
bảng màu học từ khung đầu của chính video; chưa xử lý khối xoay hẳn đi (x/y/z) hay tay che mặt U; sticker bị tay che sẽ do bước beam search (PR B) suy ra.

## GĐ2 PR B — engine đọc move (đo trên video tổng hợp)

Cách làm: đọc mỗi khung (fit pose 3D, lấy màu sticker nhìn thấy) → năng lượng đổi màu sticker → tách các lần dừng/đoạn chuyển động → beam search trên trạng thái 54 facelet (mặt, xoay cube, wide, slice) → gán thời gian.

Chạy: `pnpm video:synth --count 8 --seed 11 --width 640 --height 360 --fps 30 --speed mixed --out tmp/vs8`, rồi `pnpm video:recon --dir tmp/vs8 --out tmp/pred8` và `pnpm video:bench --labels tmp/vs8 --predictions tmp/pred8`.

Kết quả (8 video tổng hợp): 7/8 video đạt 95.6–100% move đúng, 99.4% lỗi được gắn cờ. Video 0015 (cube chiếm 31% khung, nhiễu 4.5%, rung 4.3°) hỏng hoàn toàn (0%) nên gate tổng vẫn FAIL (62.5%).

Giới hạn: chỉ đo trên video tổng hợp; chậm (~25–140 s/video khi đọc mọi khung); seek `currentTime = index/fps` đôi khi trả khung trước (seek giữa khung tệ hơn).

## GĐ2 PR C — nút "Tự động đọc"

Trang /video có nút "Tự động đọc lời giải" (chỉ với file/video quay, chưa hỗ trợ YouTube). Luồng chính tua từng khung, thu nhỏ về rộng tối đa 640 px rồi chuyển cho Worker (`engine/autoReadWorker.ts`) chạy engine; có thanh tiến độ và nút huỷ (terminate Worker). Kết quả nạp vào danh sách move; nước có độ tin cậy < 0.6 được viền cam để kiểm tra. Bắt buộc có scramble hợp lệ. Tốc độ chưa tối ưu thêm (chưa bỏ khung/ROI).

## GĐ4 — đọc YouTube tự động (Element Capture)

Với video YouTube, nút "Tự động đọc" dùng `getDisplayMedia({ preferCurrentTab: true })` + `restrictTo(RestrictionTarget.fromElement(khung trình phát))` (Chrome 132+ trên máy tính). Trình phát chạy từ đầu ở 1×; engine lấy từ bộ đệm ≈ 4 giây khung đã ghi (kèm mốc thời gian của trình phát) đúng khung theo mốc, nên không phụ thuộc engine nhanh hay chậm. Không tải video, không gửi đi đâu.

Đã chạy thử đầu-cuối bằng Chromium có màn hình ảo, ghi một phần tử `<video>` cục bộ (video tổng hợp 0013, 28 s, 840 khung, 30 fps): 57/57 move đúng ở một lần chạy, lần khác ra 58 (một nước `L'` bị tách thành `L2 L`, cùng kết quả khối) vì đọc thời gian thực có chút dao động; mất 28 s. **Chưa thử trên YouTube thật** (môi trường cloud không ra được YouTube); khi chạy thật, trình duyệt sẽ hỏi chia sẻ tab và có viền xanh quanh tab.

## GĐ5 — hoàn thiện

- Nút "Nước nghi ngờ tiếp theo" nhảy video tới nước đọc chưa chắc (`lib/flaggedMoves.ts`).
- Lưới màu chạy theo video: chưa chọn nước nào thì hiện trạng thái sau các nước đã xảy ra tới thời điểm đang xem.
- Link chia sẻ: `Sao chép link chia sẻ` mã hoá scramble, hướng cầm, mốc và các nước vào phần `#s=…` của URL (`lib/shareLink.ts`); không có video, không qua máy chủ. Mở link là nạp lại phiên.
- Không làm: sửa màu sticker bằng tay (người dùng sửa trực tiếp các nước, đã có cờ nghi ngờ nên ít cần), và hiển thị 3D (lưới màu 2D đủ để so với video).

## GĐ3 — model ONNX: chưa làm

Chỉ cần khi gate hỏng trên video thật. Hiện chỉ đo trên video tổng hợp (7/8 video ≥ 95%, hỏng ở video cube nhỏ + nhiễu + rung), và huấn luyện model cần video thật có nhãn mà chưa có. Quyết định: chờ video thật; nếu đọc màu vẫn là điểm yếu thì mới thêm model nhỏ.
