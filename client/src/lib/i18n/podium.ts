import type { Dictionary } from "./index";

/** Chữ của trang Đoán podium và danh hiệu trên trang cá nhân. */
export const podiumWords: Dictionary = {
  "nav.podium": ["Đoán podium", "Guess the podium"],

  "podium.title": ["Đoán podium", "Guess the podium"],
  "podium.description": ["Đoán top 3 ở các giải WCA tại Việt Nam, không dính tiền", "Pick the top 3 at WCA competitions in Vietnam, no money involved"],
  "podium.tabs.label": ["Mục của Đoán podium", "Podium guessing sections"],
  "podium.tabs.guess": ["Đoán", "Guess"],
  "podium.tabs.results": ["Kết quả", "Results"],
  "podium.tabs.board": ["Xếp hạng", "Leaderboard"],

  "podium.competition": ["Giải", "Competition"],
  "podium.allCompetitions": ["Tất cả các giải", "All competitions"],
  "podium.event": ["Nội dung", "Event"],
  "podium.noUpcoming": ["Chưa có giải nào ở Việt Nam sắp diễn ra", "No upcoming competitions in Vietnam"],
  "podium.lockAt": ["Khoá lúc {time}", "Locks at {time}"],
  "podium.closed": ["Giải đã bắt đầu, hết giờ đoán", "The competition has started, guesses are closed"],
  "podium.rules": [
    "Đúng người đúng hạng 3 điểm, đúng người sai hạng 1 điểm, trúng trọn cả ba thêm 2 điểm.",
    "3 points for the right person in the right place, 1 for a podium finisher in the wrong place, 2 extra for a perfect podium.",
  ],
  "podium.guessed": ["{count} người đã đoán", "{count} people have guessed"],
  "podium.slot": ["Hạng {place}", "Place {place}"],
  "podium.slotEmpty": ["Chọn trong danh sách bên dưới", "Pick from the list below"],
  "podium.remove": ["Bỏ {name} khỏi hạng {place}", "Remove {name} from place {place}"],
  "podium.search": ["Tìm theo tên hoặc WCA ID", "Search by name or WCA ID"],
  "podium.firstTimer": ["Lần đầu thi", "First competition"],
  "podium.best": ["Thành tích tốt nhất {time}", "Personal best {time}"],
  "podium.pickFor": ["Chọn người cho hạng {place}", "Pick who takes place {place}"],
  "podium.shown": ["Đang hiện {shown}/{total} người", "Showing {shown} of {total}"],
  "podium.showMore": ["Xem thêm", "Show more"],
  "podium.confirm": ["Dự đoán cho {competition} · {event}, theo thứ tự 1, 2, 3 ở trên.", "Your guess for {competition} · {event}, in the 1, 2, 3 order above."],
  "podium.noMatch": ["Không tìm thấy ai", "No one found"],
  "podium.tooFew": ["Nội dung này chưa đủ 3 người đăng ký", "Fewer than 3 people registered for this event"],
  "podium.save": ["Lưu dự đoán", "Save guess"],
  "podium.signIn": ["Đăng nhập để lưu", "Sign in to save"],
  "podium.saved": ["Đã lưu, đổi được tới khi giải bắt đầu", "Saved, you can change it until the competition starts"],

  "podium.results.empty": ["Chưa có giải nào có người đoán", "No guessed competitions yet"],
  "podium.results.actual": ["Podium thật", "Actual podium"],
  "podium.results.mine": ["Bạn đoán", "Your guess"],
  "podium.results.waiting": ["Chưa có kết quả", "No results yet"],
  "podium.results.noGuess": ["Bạn chưa đoán giải này", "You did not guess this competition"],
  "podium.points": ["+{points} điểm", "+{points} points"],

  "podium.board.empty": ["Chưa có ai được chấm điểm", "Nobody has been scored yet"],
  "podium.board.points": ["{points} điểm", "{points} points"],
  "podium.board.perfect": ["trúng trọn {count} lần", "{count} perfect podiums"],

  "podium.badges": ["Danh hiệu đoán podium", "Podium guessing badges"],
  "podium.badge.perfect": ["Trúng trọn podium ×{count}", "Perfect podium ×{count}"],
  "podium.badge.sharp": ["Mắt tinh · {count} điểm đoán", "Sharp eye · {count} points"],
  "podium.badge.seer": ["Thầy đoán podium · {count} điểm", "Podium seer · {count} points"],

  "podium.error.notVn": ["Chỉ đoán được giải ở Việt Nam.", "Only competitions in Vietnam can be guessed."],
  "podium.error.locked": ["Giải đã bắt đầu nên không đoán được nữa.", "The competition has started, guesses are closed."],
  "podium.error.pick": [
    "Chỉ chọn được người có tên trong danh sách đăng ký, ba người khác nhau.",
    "Pick three different people from the registration list.",
  ],
  "podium.error.event": ["Giải này không có nội dung đó.", "This competition does not have that event."],
};
