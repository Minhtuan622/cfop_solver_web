# Scramble và lời giải của kỷ lục thế giới

Sinh `client/src/features/wca/lib/wrReconstructions.data.ts`, dữ liệu cho nút **Scramble & lời giải** trên thẻ kỷ lục thế giới ở trang Kỷ lục.

## Nguồn

| Dữ liệu | Nguồn | Ghi chú |
|---|---|---|
| Kỷ lục, người giữ, cuộc thi, các lượt | [Bản export kết quả của WCA](https://www.worldcubeassociation.org/export/results) | chính thức |
| Scramble | Bảng scramble của cùng bản export (dữ liệu scramble chính thức) | chỉ nhận khi vòng chỉ có một nhóm scramble, khi đó lượt thứ n dùng scramble thứ n |
| Scramble và lời giải | [reco.nz](https://reco.nz) (kế thừa cubesolv.es, speedcubedb, kho reconstruction của speedsolving.com) | cộng đồng dựng lại từ video, ghi tên người dựng và link video |

speedsolving.com chặn truy cập tự động (HTTP 403) nên không dùng được.

## Quy tắc nhận dữ liệu

Không có nguồn đáng tin thì để trống, không suy đoán và không tự sinh lời giải bằng bộ giải.

- Lời giải chỉ nhận khi người giải, cuộc thi và thời gian trên reco.nz trùng lượt trong dữ liệu WCA.
- Scramble của reco.nz chỉ nhận khi trùng một scramble chính thức của cuộc thi, hoặc (3×3, 3×3 một tay) khi scramble cộng lời giải đưa khối về trạng thái đã giải (`verify.mjs`, dùng cubing.js).
- Dữ liệu nằm cạnh giá trị kỷ lục (`valueCs`). Ứng dụng chỉ hiện bản ghi khi giá trị vẫn bằng kỷ lục hiện tại, nên kỷ lục bị phá thì phần này tự ẩn cho tới khi chạy lại script.

## Chạy lại (khi có kỷ lục mới)

```bash
# 1. tải và giải nén bản export (khoảng 400 MB nén, 1,7 GB giải nén)
curl -L -o /tmp/wca-export.zip https://www.worldcubeassociation.org/export/results/v2/tsv
mkdir -p /tmp/wca-export && unzip -q -o /tmp/wca-export.zip -d /tmp/wca-export

# 2. từ gốc repo
mkdir -p /tmp/wr-work
python3 scripts/wr-reconstructions/derive.py /tmp/wca-export /tmp/wr-work
python3 scripts/wr-reconstructions/build.py /tmp/wr-work
pnpm test client/src/features/wca
```

Cần mạng tới worldcubeassociation.org và reco.nz. `build.py` lưu trang reco.nz vào `/tmp/wr-work/cache`.

## Độ phủ hiện tại

- **Có scramble và lời giải**: 3×3 (single, average), 3×3 một tay (single, average), 4×4 (single, average), 5×5 (single), Square-1 (average).
- **Chỉ có scramble**: 5×5 average, 7×7, FMC (single, mean), 4×4 và 5×5 bịt mắt, Clock single, Pyraminx average, Skewb average.
- **Chưa có**: 2×2, 6×6, Megaminx, 3×3 bịt mắt, Multi-Blind, Clock average, Pyraminx single, Skewb single, Square-1 single. Các vòng đó có nhiều nhóm scramble (không biết người giải ở nhóm nào) và reco.nz chưa có bản dựng lại.
