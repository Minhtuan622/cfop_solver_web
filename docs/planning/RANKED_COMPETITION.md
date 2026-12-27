# Thi đấu nâng cao — nền tảng Ranked 1v1

**Trạng thái:** bản đầu chỉ có bộ tính/kiểm tra Elo phía server, chạy bằng fixture và
unit test. Không có hàng chờ Ranked, điểm thật, dữ liệu xác minh, API hay migration
mới; không chuyển dữ liệu giải cũ thành điểm Ranked. Đây là đề xuất luật v1 cần thử nghiệm
và xét duyệt trước khi mở tính năng công khai.

## Những gì hiện đã có và những gì còn thiếu

| Nhóm D | Hiện tại trong mã nguồn | Bước tiếp theo |
|---|---|---|
| Ranked 1v1 Elo/Glicko-2 | Rooms có Best of 3 (single tốt nhất), Ao5, Ao12 và Multiplayer. Bảng tuần/tháng cộng điểm theo hạng phòng, không phải Elo. | **Đã có lõi tính Elo v1 + điều kiện chốt trận an toàn**; cần ticket/ledger server, không áp cho phòng thường. Glicko-2 (độ bất định rating, rating period) chỉ cân nhắc sau dữ liệu thử đủ lớn; không trộn hai hệ giữa một mùa. |
| Matchmaking theo trình độ | Người chơi chủ động tạo/tham gia phòng hoặc đấu lại. | Hàng chờ opt-in, một ticket hoạt động/tài khoản, TTL/huỷ, khoảng Elo nới dần theo thời gian chờ; kiểm tra lại hạng và thành viên khi hai bên đồng ý. Không tự biến rematch hay phòng mời bạn bè thành Ranked. |
| Mùa giải/phần thưởng | Bảng tuần/tháng hiện tại. | Mùa có UTC start/end công khai, rating riêng mỗi mùa, lịch sử và tiêu chí trao huy hiệu minh bạch. Chỉ huy hiệu danh dự, không tiền/vật phẩm có giá trị; trận bị giữ/không chốt không nhận điểm. |
| Knockout online | Phòng nhiều người; chưa có bracket. | Từ kết quả trận đã chốt bất biến, seed có phiên bản, bye/tie/forfeit có luật và kiểm thử riêng, tiến bracket idempotent. Không lấy thứ hạng tạm thời để loại người. |
| Spectating | Vai trò player/spectator/moderator, SSE và moderation log. | Giữ quyền xem hiện tại cho phòng thường; Ranked cần chính sách hiển thị trễ/ẩn scramble và hạn chế chat chỉ đạo, không lộ dữ liệu kiểm định riêng. Thử reconnect, nhiều khán giả, gỡ quyền. |
| Smart Cube verification | `RoomRoundPanel` nhận thời gian từ Smart Cube/Bluetooth; `competition.submit` chỉ gửi thời gian, inspection và penalty. | Luồng chứng cứ riêng, gắn đúng ticket/round/account/scramble; kiểm thứ tự move và replay trạng thái, thời gian có nguồn rõ ràng. Trace từ client vẫn có thể giả, gọi là **đã kiểm tra trace**, không phải xác minh khối thật/thi hợp lệ. Chưa có attestation thiết bị hay cơ chế chống giả mạo đáng tin cậy. |
| Anomaly detection | `competitionIntegrity` gắn cờ thời gian bất khả thi, quá nhanh, trùng chính xác; có hard floor. Cờ không chứng minh gian lận. | Lõi Ranked giữ điểm khi có cờ (kể cả cờ lạ), kiểm lại thời gian/penalty từ row server. Cần quy trình người xét duyệt độc lập, bằng chứng, lý do quyết định và khiếu nại. Không auto ban/DSQ dựa trên heuristic hoặc speed cá nhân. |

### Ranh giới của Rooms hiện tại

- `drizzle/schema.ts`: room, membership, round, result có unique
  `(roomId, sequence)` và `(roundId, accountId)`. Chưa có ranked ticket,
  roster khoá bất biến, mùa, rating event hay bằng chứng xét duyệt.
- `server/routers/competitionRounds.ts`: chủ phòng mở lượt mới khi chưa đủ lượt,
  nộp được cả lượt liền trước; thời gian và penalty do client khai báo. Kết quả
  được gắn cờ nhưng không nhất thiết bị từ chối. Chủ phòng có thể chốt sớm ở
  `competitionRooms.ts`; player có thể rời phòng và mất membership row.
- `server/services/competition.ts`: điểm tuần/tháng là xếp hạng phòng có kết quả,
  không cam kết đủ cả hai người và mọi lượt, không có zero-sum/hệ số Elo.
  Không dùng công thức này để cộng Ranked. Không thay đổi điểm/hành vi phòng hiện có trong PR này.
- `client/src/features/rooms/components/RoomRoundPanel.tsx`: Smart Cube chỉ truyền
  thời gian kết thúc vào giao diện nộp, không có trace server; đồng bộ lịch sử Timer
  của người dùng cũng không phải chứng cứ thi đấu.
- `docs/development/project-guide.md` §15: trước khi scale cần đo tải,
  giữ MySQL là nguồn sự thật, SSE làm thông báo thay đổi và transaction cho mutation.

## Luật đề xuất v1: 3×3, ba scramble chung, Elo

Lõi `server/services/rankedCompetition.ts` chỉ nhận snapshot **do server đọc từ
nguồn có thẩm quyền trong tương lai**, không nhận payload tự khai từ browser. Không
export router, không gắn vào `competition.submit` hoặc bảng xếp hạng hiện có.

1. Matchmaker cấp ticket riêng, gắn hai ID tài khoản khác nhau, một room, mùa
   và phiên bản luật `333-head-to-head-elo-v1`. Roster phải đủ đúng hai player;
   spectator không tính. Bắt buộc cả ba lượt đã đóng theo thứ tự, mỗi lượt một
   scramble 3×3 chung khác nhau, mỗi player đúng một kết quả. Chỉ chốt trong
   một mùa UTC (trước end, chưa có ân hạn xét duyệt xuyên mùa).
2. So từng lượt bằng thời gian hiệu lực: +2 cộng 2 giây, cắt đến 0,01 giây;
   thời gian nhỏ hơn thắng một lượt. Cả hai bằng nhau hoặc cùng DNF thì không
   ai thắng lượt đó. Người có nhiều lượt thắng hơn thắng trận; bằng nhau
   là hòa. Cả sáu kết quả DNF: không tính điểm. Bộ này khác với phòng thường
   Best of 3; không suy ra kết quả từ single nhanh nhất.
3. Không tính trận thiếu lượt, đóng sớm, người chơi/round sai, nộp trễ sau
   thời điểm round đóng, mốc đóng không bằng mốc nộp muộn nhất của hai
   kết quả (D5 ghi cùng giao dịch), số âm/không nguyên, hard floor, penalty thấp hơn
   quy định inspection hiện có (>15s ít nhất +2, >17s phải DNF). Tái kiểm cờ
   từ mốc thời gian server; thời gian khai báo vượt thời gian quan sát +1s
   (timestamp MySQL hiện có độ chính xác đến giây) giữ lại để xét.
4. Cờ rỗng **không phải bằng chứng**. Mỗi kết quả cần một row xét duyệt
   độc lập do server quản lý, khớp cả `roundId/accountId`, thời gian,
   inspection, penalty và mốc nộp. Reviewer không phải người thi, đã được
   xác thực quyền staff ở adapter tương lai; quyết định accepted/rejected.
   Lõi hiện không tự cung cấp row này hay lấy nhãn Smart Cube từ client.
   Mọi cờ chưa giải quyết đều giữ trận ngoài rating (kể cả staff đã đánh
   dấu accepted); cần quy trình xử lý false positive/kháng nghị riêng
   trước khi có thể bỏ cờ. Review không phải chứng minh vật lý tuyệt đối.
   Xét duyệt thủ công cả sáu kết quả/trận chỉ là chốt an toàn cho alpha giới hạn,
   không phải quy trình cuối có thể scale; đánh giá chứng cứ độc lập và thử nghiệm
   false positives trước khi chuyển sang xét theo rủi ro. Không coi cờ rỗng là tự xác minh.
5. Điểm đầu mùa đề xuất 1500, K=32 cố định. Với A và B:
   `E_A = 1 / (1 + 10^((R_B - R_A)/400))`.
   `delta = round_symmetric(K*(S_A - E_A))`, S=1/0.5/0. Cộng delta cho
   A, trừ đúng delta của B, dùng rating trước trận của cả hai; làm tròn
   đối xứng để tổng Elo không đổi. Không có sàn/bonus thắng streak bí mật.
   Đây là chỉ số kết quả đấu, không đo tuyệt đối năng lực giải Rubik.
6. Chặn farm cặp: đề xuất tối đa 3 trận được tính rating của cùng cặp tài khoản
   (không phân biệt thứ tự) trong ngày UTC của lần nộp kết quả cuối cùng
   (phải trùng mốc đóng lượt), không phải ngày xét duyệt. Trận vượt hạn
   vẫn có kết quả nhưng không cộng/trừ Elo, không phải cáo buộc gian lận.
   Hạn này cần thử trên cộng đồng nhỏ; không đủ ngăn tài khoản phụ, cố tình thua,
   hoặc thông đồng. Cần cooldown/đối thủ đa dạng, kiểm tra hành vi, quyền từ chối
   match, chính sách disconnect/forfeit và xử lý false positive công khai.

## Idempotency, mùa và lưu trữ (chưa migration)

`projectRankedSeason` là phép dựng lại xác định từ snapshot: sắp thứ tự thời
điểm chốt và ID ticket, một kết quả mỗi ticket, bỏ toàn bộ bản trùng ID có nội
dung mâu thuẫn và nhiều ticket tái sử dụng room. Fingerprint SHA-256 chỉ giúp
so sánh snapshot trong rebuild, **không phải chữ ký chống giả mạo**. Cùng dữ liệu
và thứ tự mảng khác cho cùng rating. Không gọi rebuild toàn mùa trên mỗi request.

Trước khi mở alpha, thiết kế migration **chỉ thêm**, review sức tải và kích
thước trên MySQL test riêng (không chạy Railway/production):

- `ranked_seasons`: id, UTC start/end, trạng thái đóng, rules version.
- `ranked_match_tickets`: id bất biến, unique room ID, roster, thời điểm tạo/chốt,
  trạng thái hàng chờ/đấu/chờ xét/chốt/hủy. Khoá roster sau khi đồng ý; riêng phòng
  Ranked cấm host tự chốt/lấy lượt mới khi chưa đủ điều kiện. Chính sách timeout/
  disconnect/forfeit chưa triển khai, mặc định không tính điểm.
- `ranked_result_reviews`: tham chiếu unique round/account, checksum kết quả,
  reviewer được xác thực, quyết định/lý do/thời điểm. Chứng cứ tối thiểu, truy cập
  giới hạn và thời hạn giữ; không đính kèm video/raw camera, không công khai log
  Smart Cube hay cáo buộc cá nhân.
- `ranked_rating_events`: unique ticket ID, season/rules version, thời điểm và
  thứ tự chốt server, điểm trước/sau của hai người, lý do không tính nếu có.
  `ranked_ratings`: unique season/account. Một transaction khoá ticket và hai
  row rating theo ID tăng dần, gate và ghi event + cập nhật rating cùng lúc;
  retry chỉ trả event đã có. Đảm bảo thứ tự ledger khi nhiều trận chốt đồng thời,
  rebuild khớp ledger; nếu có tranh chấp/correction, append sự kiện xử lý và
  rebuild theo quy tắc đã công bố, không ghi đè lịch sử.
- Hàng chờ ban đầu dùng bảng có TTL/index giới hạn; không thêm Redis, worker trả phí
  hoặc polling dày chỉ để ra mắt. Mở sau khi đo mức RAM/CPU/MySQL của luồng hiện có,
  và có đủ người dùng thật. Giữ hoặc snapshot ledger độc lập khi room bị xóa;
  thống nhất chính sách xoá tài khoản/dữ liệu trước khi giữ lịch sử lâu dài.

UI dự kiến sau khi tính điểm an toàn: Phòng thi → Ranked 1v1 → tìm đối thủ (tối đa
3 thao tác), song ngữ và responsive; giải thích rating/luật/điểm chờ xét rõ.
Spectator chỉ thấy thông tin được phép. Không hiển thị Elo demo như hạng thật,
không chuyển bảng tuần/tháng hiện có thành Ranked. Thêm bracket, season badge
sau khi có dữ liệu alpha đủ đáng tin và kiểm thử chống gửi trùng/đứt kết nối.

## Kiểm thử hiện tại và cổng mở tính năng

`pnpm exec vitest run server/rankedCompetition.test.ts` chạy fixture tổng hợp
mô phỏng các row hiện có và ticket/review đề xuất. Kiểm tra thắng/thua/hòa,
+2/DNF/centisecond, replay, trạng thái/roster/round/penalty sai, cờ/thiếu xét duyệt,
self-review, kết quả thay đổi, trùng ticket/room, thứ tự ổn định, zero-sum, giới hạn
cặp/ngày và tách mùa. Không có tài khoản hoặc kết quả thi đấu thật trong fixture.

Chưa có điều kiện để tuyên bố Ranked production hoặc tính năng xác minh Smart Cube.
Trước alpha: migration MySQL test và test concurrent transaction/rollback/duplicate,
auth tRPC (không nộp thay người khác, giả ticket/review hoặc replay kết quả), timeout,
round lock và reconnect nhiều máy, kiểm UX/mobile/accessibility và đo tải thực tế.
