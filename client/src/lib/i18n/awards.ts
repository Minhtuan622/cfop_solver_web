import type { Dictionary } from "./index";

/** Chữ của trang Cubing Awards và danh hiệu trên trang cá nhân. */
export const awardsWords: Dictionary = {
  "nav.awards": ["Cubing Awards", "Cubing Awards"],

  "awards.title": ["Cubing Awards", "Cubing Awards"],
  "awards.season": ["Giải {month} · còn {days} ngày", "{month} awards · {days} days left"],
  "awards.tabs.label": ["Mục của Cubing Awards", "Cubing Awards sections"],
  "awards.tabs.web": ["Web trao", "By the site"],
  "awards.tabs.vote": ["Bình chọn", "Community vote"],
  "awards.tabs.hall": ["Vinh danh", "Hall of fame"],

  "awards.web.note": ["Tính tự động từ số liệu, chốt khi hết tháng.", "Worked out from site data and locked in when the month ends."],
  "awards.web.empty": ["Chưa có ai đủ điều kiện", "No one qualifies yet"],
  "awards.web.more": ["và {count} người nữa cùng dẫn đầu", "and {count} more tied for the lead"],
  "awards.web.post": ["Xem bài", "View post"],

  "awards.fastest333": ["Nhanh nhất 3x3", "Fastest 3x3"],
  "awards.fastest333.rule": ["Single nhanh nhất ở Thử thách ngày", "Fastest Daily challenge single"],
  "awards.fastest333oh": ["Nhanh nhất 3x3 OH", "Fastest 3x3 OH"],
  "awards.fastest333oh.rule": ["Single OH nhanh nhất ở Thử thách ngày", "Fastest Daily challenge OH single"],
  "awards.diligent": ["Chăm chỉ nhất", "Most dedicated"],
  "awards.diligent.rule": ["Nhiều ngày chơi Thử thách ngày nhất, từ 5 ngày", "Most Daily challenge days, at least 5"],
  "awards.improved": ["Tiến bộ nhất", "Most improved"],
  "awards.improved.rule": [
    "Trung bình 3x3 ở Thử thách ngày giảm nhiều nhất so với tháng trước, mỗi tháng từ 5 lượt",
    "Biggest drop in Daily 3x3 mean from last month, 5+ solves in each",
  ],
  "awards.roomWins": ["Vua phòng thi", "Room champion"],
  "awards.roomWins.rule": ["Thắng nhiều ván ở phòng thi đấu nhất, từ 3 ván", "Most racing room wins, at least 3"],
  "awards.topPost": ["Bài viết được yêu thích", "Favourite post"],
  "awards.topPost.rule": ["Bài công khai nhiều cảm xúc nhất, từ 3", "Public post with the most reactions, at least 3"],

  "awards.value.days": ["{count} ngày", "{count} days"],
  "awards.value.improved": ["nhanh hơn {percent}%", "{percent}% faster"],
  "awards.value.wins": ["{count} ván thắng", "{count} wins"],
  "awards.value.reactions": ["{count} cảm xúc", "{count} reactions"],
  "awards.value.votes": ["{count} phiếu", "{count} votes"],

  "awards.vote.note": [
    "Mỗi hạng mục một phiếu, đổi được tới hết tháng. Số phiếu giữ kín, ai thắng cần ít nhất 2 phiếu.",
    "One vote per category, changeable until the month ends. Counts stay hidden and a winner needs at least 2 votes.",
  ],
  "awards.inspire": ["Người truyền cảm hứng", "Most inspiring"],
  "awards.inspire.rule": ["Người làm bạn muốn cầm cube lên luyện", "The one who makes you want to practise"],
  "awards.helper": ["Người hỗ trợ nhiệt tình", "Most helpful"],
  "awards.helper.rule": ["Hay chỉ công thức, góp ý, giúp người khác", "Shares algorithms and helps others"],
  "awards.newcomer": ["Tân binh triển vọng", "Rising newcomer"],
  "awards.newcomer.rule": ["Thành viên tham gia chưa quá 60 ngày", "Joined within the last 60 days"],
  "awards.vote.pick": ["Bầu", "Vote"],
  "awards.vote.picked": ["Đã bầu", "Voted"],
  "awards.vote.other": ["Đề cử người khác", "Nominate someone"],
  "awards.vote.noNominee": ["Chưa ai được đề cử. Bạn mở hàng nhé.", "No nominees yet. Be the first."],
  "awards.vote.search": ["Tìm theo tên hoặc WCA ID", "Search by name or WCA ID"],
  "awards.vote.signIn": ["Đăng nhập để bỏ phiếu", "Sign in to vote"],
  "awards.vote.tooNew": ["Tài khoản mới tạo cần đợi 3 ngày mới bỏ phiếu được.", "New accounts can vote after 3 days."],
  "awards.vote.done": ["Đã ghi phiếu của bạn", "Your vote is in"],
  "awards.vote.removed": ["Đã rút phiếu", "Vote removed"],

  "awards.hall.empty": ["Chưa có mùa nào kết thúc", "No season has finished yet"],
  "awards.hall.emptyDetail": [
    "Mùa đầu tiên chốt khi hết tháng 12, người thắng sẽ hiện ở đây.",
    "The first season closes at the end of December. Winners will appear here.",
  ],
  "awards.badges": ["Danh hiệu", "Awards"],
  "awards.badge": ["{name} · {month}", "{name} · {month}"],

  "awards.error.tooNew": ["Tài khoản cần tạo được vài ngày mới bỏ phiếu được.", "Your account needs to be a few days old to vote."],
  "awards.error.notNewcomer": ["Giải này chỉ dành cho thành viên mới.", "This award is only for new members."],
};
