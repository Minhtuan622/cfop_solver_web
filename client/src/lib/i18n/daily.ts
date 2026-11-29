import type { Dictionary } from "./index";

export const dailyWords: Dictionary = {
  "daily.title": ["Thử thách hằng ngày", "Daily challenge"],
  "daily.description": [
    "Mọi người cùng giải một scramble mỗi ngày ({date}, đổi ngày lúc nửa đêm theo giờ Việt Nam). Mỗi tài khoản có một lượt chính thức cho mỗi nội dung.",
    "Everyone solves the same scramble each day ({date}, the day changes at midnight Vietnam time). Each account gets one official attempt per event.",
  ],
  "daily.events": ["Chọn nội dung", "Choose an event"],
  "daily.scramble": ["Scramble hôm nay", "Today's scramble"],
  "daily.scrambleNote": [
    "Scramble sinh từ chuỗi nước ngẫu nhiên có hạt giống theo ngày, không phải trạng thái ngẫu nhiên chuẩn WCA.",
    "Generated from a date-seeded random move sequence, not a WCA random-state scramble.",
  ],
  "daily.attempt": ["Lượt giải của bạn", "Your attempt"],
  "daily.signInHint": ["Đăng nhập để nộp kết quả và giữ chuỗi ngày liên tiếp.", "Sign in to submit a result and keep your streak."],
  "daily.signIn": ["Đăng nhập", "Sign in"],
  "daily.submitted": ["Đã nộp hôm nay: {result}", "Submitted today: {result}"],
  "daily.oneAttempt": ["Chỉ nộp được một lần cho mỗi ngày và nội dung.", "Only one submission per day and event."],
  "daily.submit": ["Nộp kết quả", "Submit result"],
  "daily.discard": ["Bỏ kết quả này", "Discard this result"],
  "daily.streak": ["Chuỗi ngày liên tiếp", "Streak"],
  "daily.streakCurrent": ["Hiện tại", "Current"],
  "daily.streakBest": ["Dài nhất", "Best"],
  "daily.daysPlayed": ["Số ngày đã chơi", "Days played"],
  "daily.streakSignedOut": ["Đăng nhập để theo dõi chuỗi ngày của bạn.", "Sign in to track your streak."],
  "daily.leaderboard": ["Bảng xếp hạng hôm nay", "Today's leaderboard"],
  "daily.emptyBoard": ["Chưa có ai nộp kết quả hôm nay.", "Nobody has submitted today yet."],
  "daily.myRank": ["Hạng của bạn: {rank}/{total}", "Your rank: {rank}/{total}"],
  "daily.errorAlreadySubmitted": ["Bạn đã nộp kết quả hằng ngày cho nội dung này.", "You already submitted a daily result for this event."],
};
