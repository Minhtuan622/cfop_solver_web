import type { Dictionary } from "./index";

/** Chữ của ba trang Tổng kết, Ghép tranh và Thách đấu. */
export const toolsWords: Dictionary = {
  "nav.recap": ["Tổng kết năm", "Year recap"],
  "nav.mosaic": ["Ghép tranh", "Mosaic"],
  "nav.challenge": ["Thách đấu", "Challenge"],

  "recap.title": ["Tổng kết {year}", "{year} recap"],
  "recap.empty": [
    "Năm {year} chưa có lượt giải nào. Bấm giờ vài lượt là có ảnh tổng kết.",
    "No solves in {year} yet. Time a few and your recap appears.",
  ],
  "recap.solves": ["lượt giải", "solves"],
  "recap.days": ["ngày luyện", "days practised"],
  "recap.streak": ["ngày liền dài nhất", "longest day streak"],
  "recap.single": ["PB {event}", "{event} PB"],
  "recap.ao5": ["Ao5 tốt nhất {event}", "Best {event} Ao5"],
  "recap.level": ["{name} · cấp {level}", "{name} · level {level}"],
  "recap.share": ["Lưu hoặc chia sẻ ảnh", "Save or share image"],
  "recap.failed": [
    "Không tạo được ảnh trên trình duyệt này.",
    "This browser could not draw the image.",
  ],

  "mosaic.title": ["Ghép tranh rubik", "Cube mosaic"],
  "mosaic.intro": [
    "Chọn một tấm hình, web chỉ cách xếp từng mặt cube để ghép lại thành hình đó.",
    "Pick a picture and see how to set each cube face to rebuild it.",
  ],
  "mosaic.pick": ["Chọn ảnh", "Choose a picture"],
  "mosaic.change": ["Đổi ảnh", "Change picture"],
  "mosaic.private": [
    "Ảnh chỉ xử lý trên máy bạn.",
    "The picture never leaves your device.",
  ],
  "mosaic.size": ["Số khối mỗi hàng", "Cubes per row"],
  "mosaic.smooth": ["Chuyển màu mịn", "Smooth shading"],
  "mosaic.style": ["Kiểu màu", "Colour style"],
  "mosaic.style.tone": ["Rõ nét", "High contrast"],
  "mosaic.style.color": ["Đúng màu", "True colour"],
  "mosaic.zoom": ["Phóng to", "Zoom"],
  "mosaic.frame": [
    "Khung cắt ảnh, kéo để chọn phần muốn ghép",
    "Picture frame, drag to choose what to use",
  ],
  "mosaic.frameHint": [
    "Kéo ảnh và phóng to vào phần chính. Hình nhiều chi tiết thì chọn 30 hoặc 40 khối mỗi hàng.",
    "Drag and zoom in on the subject. Busy pictures work best at 30 or 40 cubes per row.",
  ],
  "mosaic.count": [
    "Cần {count} khối 3x3 ({columns} × {rows}). Chạm một khối để xem cách xếp.",
    "{count} 3x3 cubes needed ({columns} × {rows}). Tap one to see how to set it.",
  ],
  "mosaic.cube": [
    "Khối {index}: hàng {row}, cột {column}",
    "Cube {index}: row {row}, column {column}",
  ],
  "mosaic.hold": [
    "Cầm khối đã giải xong, tâm {top} ở trên, tâm {front} hướng về bạn.",
    "Hold a solved cube with the {top} centre up and the {front} centre facing you.",
  ],
  "mosaic.none": ["Không cần xoay, để nguyên mặt này.", "No moves needed."],
  "mosaic.previous": ["Khối trước", "Previous cube"],
  "mosaic.next": ["Khối sau", "Next cube"],
  "mosaic.download": ["Lưu ảnh tranh", "Save mosaic image"],
  "mosaic.failed": [
    "Không đọc được ảnh này. Thử ảnh JPG hoặc PNG khác.",
    "That picture could not be read. Try another JPG or PNG.",
  ],
  "mosaic.color.white": ["trắng", "white"],
  "mosaic.color.yellow": ["vàng", "yellow"],
  "mosaic.color.red": ["đỏ", "red"],
  "mosaic.color.orange": ["cam", "orange"],
  "mosaic.color.blue": ["xanh dương", "blue"],
  "mosaic.color.green": ["xanh lá", "green"],

  "challenge.title": ["Thách đấu bằng link", "Challenge by link"],
  "challenge.intro": [
    "Tạo một scramble, giải trước rồi gửi link cho bạn bè xem ai nhanh hơn.",
    "Make a scramble, solve it, then send the link and see who is faster.",
  ],
  "challenge.event": ["Loại Rubik", "Puzzle"],
  "challenge.create": ["Tạo thách đấu", "Create challenge"],
  "challenge.new": ["Scramble mới", "New scramble"],
  "challenge.board": ["Bảng thời gian", "Times"],
  "challenge.empty": [
    "Chưa ai giải. Bạn đi trước.",
    "Nobody has solved it yet. You go first.",
  ],
  "challenge.name": ["Tên của bạn", "Your name"],
  "challenge.mine": ["Lượt của bạn: {time}", "Your time: {time}"],
  "challenge.send": ["Gửi link cho bạn bè", "Send link to friends"],
  "challenge.invite": ["Gửi luôn, giải sau", "Send now, solve later"],
  "challenge.copied": ["Đã chép link", "Link copied"],
  "challenge.copyFailed": ["Không chép được link", "Could not copy the link"],
  "challenge.shareText": [
    "Thi Rubik cùng scramble với mình, xem ai nhanh hơn.",
    "Race me on the same scramble.",
  ],
  "challenge.ahead": ["Bạn đang dẫn đầu.", "You are in the lead."],
  "challenge.behind": [
    "Bạn chậm hơn {name} {time} giây.",
    "You are {time}s behind {name}.",
  ],
};
