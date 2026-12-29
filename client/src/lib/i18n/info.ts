import type { Dictionary } from "./index";

export const infoWords: Dictionary = {
  "nav.info": ["Thông tin", "Info"],
  "nav.infoLabel": ["Giới thiệu và hỗ trợ", "About and support"],
  "nav.about": ["Về chúng tôi", "About us"],
  "nav.donate": ["Ủng hộ", "Donate"],
  "nav.guide": ["Hướng dẫn sử dụng", "User guide"],
  "nav.guide.short": ["Hướng dẫn", "Guide"],

  "about.title": ["Về chúng tôi", "About us"],
  "about.subtitle": [
    "Cubivance là ứng dụng web mã nguồn mở để giải, luyện tập, bấm giờ và thi đấu Rubik.",
    "Cubivance is an open-source web app for solving, practising, timing and competing at the Rubik's Cube.",
  ],
  "about.eyebrow": ["Mã nguồn mở · MIT", "Open source · MIT"],
  "about.hero.title": [
    "Giải, luyện và thi đấu Rubik trong một nơi, miễn phí.",
    "Solve, practice and compete at Rubik in one place, for free.",
  ],
  "about.featureTitle.solve": ["Giải khối", "Solve"],
  "about.featureTitle.timer": ["Bấm giờ", "Timer"],
  "about.featureTitle.study": ["Học công thức", "Learn algorithms"],
  "about.featureTitle.compete": ["Thi đấu", "Compete"],
  "about.mission.title": ["Mục tiêu", "Our goal"],
  "about.mission.body": [
    "Giúp người mới hiểu lời giải CFOP từng bước, và giúp người đã thạo có chỗ luyện tập, theo dõi tiến bộ và thi đấu với nhau, tất cả trong một nơi, miễn phí.",
    "To help beginners understand a CFOP solution step by step, and give experienced cubers one place to practise, track progress and compete, all for free.",
  ],
  "about.features.title": ["Bạn có thể làm gì", "What you can do"],
  "about.features.solve": [
    "Giải khối 3×3 theo CFOP với báo cáo từng giai đoạn, khối 2D/3D và phát lại từng nước.",
    "Solve a 3×3 with CFOP, with a report for every phase, 2D/3D cube and move-by-move replay.",
  ],
  "about.features.timer": [
    "Bấm giờ nhiều nội dung thi đấu với scramble chuẩn WCA, thống kê và lịch sử lượt giải.",
    "Time many events with WCA-style scrambles, statistics and a solve history.",
  ],
  "about.features.study": [
    "Học công thức (OLL, PLL, ZBLL, BLD…) với lịch ôn tập lặp lại ngắt quãng.",
    "Learn algorithms (OLL, PLL, ZBLL, BLD…) with a spaced-repetition review schedule.",
  ],
  "about.features.compete": [
    "Thi đấu trong phòng, xem bảng xếp hạng và lịch giải WCA.",
    "Compete in rooms, follow the rankings and the WCA competition calendar.",
  ],
  "about.tech.title": ["Công nghệ", "Technology"],
  "about.tech.body": [
    "Bộ giải viết bằng Rust, biên dịch ra WebAssembly và chạy ngay trong trình duyệt của bạn, nên vẫn dùng được khi offline sau lần tải đầu. Dữ liệu cá nhân nằm trên máy bạn trừ khi bạn đăng nhập để đồng bộ.",
    "The solver is written in Rust, compiled to WebAssembly and runs in your own browser, so it keeps working offline after the first load. Your data stays on your device unless you sign in to sync it.",
  ],
  "about.open.title": ["Mã nguồn mở", "Open source"],
  "about.open.body": [
    "Dự án phát hành theo giấy phép MIT. Bạn có thể xem mã nguồn, báo lỗi, đề xuất tính năng hoặc đóng góp trực tiếp trên GitHub.",
    "The project is released under the MIT license. You can read the source, report bugs, suggest features or contribute directly on GitHub.",
  ],
  "about.open.link": ["Mở trên GitHub", "Open on GitHub"],

  "donate.title": ["Ủng hộ dự án", "Support the project"],
  "donate.subtitle": [
    "Ứng dụng miễn phí và không có quảng cáo. Mọi sự hỗ trợ, dù bằng tiền hay bằng công sức, đều giúp dự án đi tiếp.",
    "The app is free and has no ads. Every bit of support, in money or in effort, helps the project keep going.",
  ],
  "donate.money.title": ["Ủng hộ bằng tiền", "Donate money"],
  "donate.money.body": [
    "Khoản ủng hộ giúp chi trả máy chủ và thời gian phát triển.",
    "Donations help pay for the server and development time.",
  ],
  "donate.money.none": [
    "Hiện chưa có kênh nhận ủng hộ tiền. Khi có, các liên kết sẽ xuất hiện ở đây.",
    "There is no way to donate money yet. Links will appear here once there is.",
  ],
  "donate.free.title": ["Cách ủng hộ khác (miễn phí)", "Other ways to help (free)"],
  "donate.free.star": [
    "Cho kho mã nguồn trên GitHub.",
    "On the GitHub repository.",
  ],
  "donate.free.share": [
    "Cho bạn bè cùng chơi Rubik.",
    "With friends who cube.",
  ],
  "donate.free.report": [
    "Gặp lỗi thì ghi lại ở mục Báo lỗi trong nhóm Thông tin để mình sửa.",
    "Found a bug? Tell us under Info, Report a bug, so we can fix it.",
  ],
  "donate.free.contribute": [
    "Mã nguồn, bản dịch hoặc tài liệu.",
    "Code, translations or documentation.",
  ],
  "donate.github": ["Mở GitHub", "Open GitHub"],
  "donate.qr.empty": ["Chưa có ảnh QR", "No QR image yet"],
  "donate.qr.emptyHint": [
    "Khi có kênh ủng hộ, mã QR sẽ hiện ở đây.",
    "The QR code will appear here once a donation channel is added.",
  ],
  "donate.qr.alt": ["Mã QR ủng hộ: {label}", "Donation QR code: {label}"],
  "donate.qr.scan": [
    "Quét bằng ứng dụng ngân hàng hoặc ví điện tử",
    "Scan with your banking or wallet app",
  ],
  "donate.qr.copy": ["Chép số tài khoản", "Copy account number"],
  "donate.qr.copied": ["Đã chép số tài khoản", "Account number copied"],
  "donate.qr.download": ["Tải QR", "Save QR"],
  "donate.qr.channels": ["Kênh ủng hộ", "Donation channels"],
  "donate.free.starTitle": ["Tặng một sao", "Star the repo"],
  "donate.free.shareTitle": ["Chia sẻ", "Share"],
  "donate.free.reportTitle": ["Báo lỗi, góp ý", "Report or suggest"],
  "donate.free.contributeTitle": ["Đóng góp", "Contribute"],
  "donate.thanks": ["Cảm ơn bạn đã đồng hành!", "Thank you for being with us!"],

  "guide.title": ["Hướng dẫn sử dụng", "User guide"],
  "guide.subtitle": [
    "Chọn một phần để xem hướng dẫn chi tiết của phần đó.",
    "Pick a part to read its detailed guide.",
  ],
  "guide.group.learn": ["Giải và học", "Solve and learn"],
  "guide.group.practice": ["Luyện tập", "Practice"],
  "guide.group.compete": ["Thi đấu", "Compete"],
  "guide.group.wca": ["WCA và tài khoản", "WCA and account"],
  "guide.group.faq": ["Câu hỏi thường gặp", "FAQ"],
  "guide.faq.summary": [
    "Miễn phí không, có cần tài khoản không, dữ liệu đi đâu, xóa tài khoản thế nào.",
    "Is it free, do I need an account, where does my data go, how do I delete my account.",
  ],
  "guide.faq.free.title": ["Có mất phí không?", "Is it free?"],
  "guide.faq.free.body": [
    "Không. Mọi tính năng đều miễn phí, không có quảng cáo và không có gói trả phí. Mã nguồn mở theo giấy phép MIT.",
    "Yes. Every feature is free, there are no ads and no paid plan. The source code is open under the MIT license.",
  ],
  "guide.faq.account.title": ["Có cần tạo tài khoản không?", "Do I need an account?"],
  "guide.faq.account.body": [
    "Không cần. Giải khối, bấm giờ, học công thức và Rubik ảo đều dùng được ngay. Tài khoản chỉ cần khi bạn muốn đồng bộ giữa các máy, vào phòng thi đấu hoặc lên bảng xếp hạng. Bạn đăng nhập bằng email, Google, Facebook hoặc WCA.",
    "No. Solving, the timer, algorithm training and the virtual cube all work right away. You only need an account to sync between devices, join racing rooms or appear on the leaderboard. You can sign in with email, Google, Facebook or the WCA.",
  ],
  "guide.faq.data.title": ["Dữ liệu của tôi được lưu ở đâu?", "Where is my data stored?"],
  "guide.faq.data.body": [
    "Khi chưa đăng nhập, lịch sử solve và tiến độ học chỉ nằm trong trình duyệt của bạn. Khi đăng nhập, chúng được lưu thêm trên máy chủ để đồng bộ. Trang Chính sách quyền riêng tư trong mục Thông tin nói rõ từng loại dữ liệu.",
    "Before you sign in, your solve history and learning progress stay in your browser only. Once you sign in, they are also stored on the server so they can sync. The Privacy policy page under Info lists every kind of data.",
  ],
  "guide.faq.offline.title": ["Có dùng được khi không có mạng không?", "Does it work offline?"],
  "guide.faq.offline.body": [
    "Được, sau lần mở đầu tiên. Bộ giải chạy ngay trong trình duyệt nên giải khối, bấm giờ và học công thức vẫn chạy khi mất mạng. Những phần cần máy chủ như phòng thi đấu, bảng xếp hạng và dữ liệu WCA thì cần có mạng.",
    "Yes, after the first visit. The solver runs in your browser, so solving, the timer and algorithm training keep working without a connection. Parts that need the server, such as racing rooms, the leaderboard and WCA data, need to be online.",
  ],
  "guide.faq.install.title": ["Có cài lên điện thoại được không?", "Can I install it on my phone?"],
  "guide.faq.install.body": [
    "Được. Mở trang bằng Chrome trên Android rồi chọn Thêm vào màn hình chính, hoặc mở bằng Safari trên iPhone, bấm nút Chia sẻ rồi chọn Thêm vào MH chính. App sẽ mở toàn màn hình như một ứng dụng bình thường.",
    "Yes. Open the site in Chrome on Android and choose Add to Home screen, or open it in Safari on iPhone, tap Share and choose Add to Home Screen. It then opens full screen like a regular app.",
  ],
  "guide.faq.solution.title": ["Lời giải có phải ngắn nhất không?", "Is the solution the shortest one?"],
  "guide.faq.solution.body": [
    "Không, và đó là chủ ý. Bộ giải tìm lời giải CFOP theo cách người thật giải (Cross, F2L, OLL, PLL) để bạn học theo được, chứ không tìm số nước ít nhất như bộ giải máy. Bạn có thể chọn mở đầu XCross hoặc Tự động để lời giải ngắn hơn.",
    "No, on purpose. The solver finds a CFOP solution the way a person would solve it (Cross, F2L, OLL, PLL) so you can learn from it, rather than the fewest moves a computer solver would find. You can pick an XCross or Auto opening for a shorter solution.",
  ],
  "guide.faq.wca.title": ["Ứng dụng có thuộc WCA không?", "Is this an official WCA app?"],
  "guide.faq.wca.body": [
    "Không. Cubivance là dự án độc lập. Thông tin giải đấu và xếp hạng lấy từ dữ liệu công khai của World Cube Association. Kết quả chính thức luôn nằm trên worldcubeassociation.org.",
    "No. Cubivance is an independent project. Competition and ranking information comes from the World Cube Association's public data. Official results always live on worldcubeassociation.org.",
  ],
  "guide.faq.delete.title": ["Xóa tài khoản thế nào?", "How do I delete my account?"],
  "guide.faq.delete.body": [
    "Vào trang Hồ sơ, bấm nút Tùy chọn ở góc trên của thẻ hồ sơ, chọn Xóa tài khoản, nhập email để xác nhận rồi bấm Xóa vĩnh viễn. Tài khoản và dữ liệu trên máy chủ bị xóa ngay. Trang Xóa dữ liệu trong mục Thông tin có thêm cách gửi yêu cầu xóa từ Facebook.",
    "Go to the Profile page, press the Options button at the top of the profile card, choose Delete account, type your email to confirm and press Delete permanently. Your account and its server data are removed right away. The Data deletion page under Info also explains how to request deletion from Facebook.",
  ],
  "guide.faq.bug.title": ["Gặp lỗi thì báo ở đâu?", "Where do I report a bug?"],
  "guide.faq.bug.body": [
    "Mở mục Thông tin rồi chọn Báo lỗi, ghi lại bạn đã làm gì và thấy gì. Bạn cũng có thể mở issue trên GitHub của dự án.",
    "Open Info and choose Report a bug, then describe what you did and what you saw. You can also open an issue on the project's GitHub.",
  ],
  "guide.toc": ["Mục lục", "Contents"],
  "guide.solve.summary": [
    "Học từ con số 0 ở trang Lộ trình; ở trang Giải khối, chọn phương pháp (Cơ bản, CFOP, Roux, FM hoặc BLD), nhập khối rồi làm theo.",
    "Learn from zero on the Roadmap page; on the Solver page, pick a method (beginner, CFOP, Roux, FM or BLD), enter your cube and follow along.",
  ],
  "guide.study.summary": [
    "Ôn các bộ công thức OLL, PLL, ZBLL, BLD với lịch 7 ngày, và tra mọi trường hợp ở Thư viện công thức.",
    "Review OLL, PLL, ZBLL and BLD sets on a 7-day schedule, and look up every case in the Algorithm library.",
  ],
  "guide.play.summary": [
    "Xoay khối 2×2, 3×3, 4×4 bằng bàn phím hoặc nút trên màn hình.",
    "Turn a 2×2, 3×3 or 4×4 with the keyboard or on-screen buttons.",
  ],
  "guide.timer.summary": [
    "Chọn nội dung thi đấu, làm theo scramble rồi bấm giờ; có quan sát và +2/DNF.",
    "Pick an event, follow the scramble and time yourself; inspection and +2/DNF included.",
  ],
  "guide.history.summary": [
    "Lịch sử lượt giải, PB, Ao5, Ao12 và biểu đồ xu hướng.",
    "Solve history, PB, Ao5, Ao12 and trend charts.",
  ],
  "guide.rooms.summary": [
    "Tạo hoặc vào phòng bằng mã phòng để giải cùng bạn bè. Cần đăng nhập.",
    "Create or join a room by code to solve with friends. Requires an account.",
  ],
  "guide.rankings.summary": [
    "Bảng xếp hạng tuần và tháng, hồ sơ từng người chơi.",
    "Weekly and monthly rankings, and each player's profile.",
  ],
  "guide.wca.summary": [
    "Lịch giải, kết quả từng vòng, bảng xếp hạng, kỷ lục và luật WCA.",
    "Calendar, round results, rankings, records and WCA regulations.",
  ],
  "guide.settings.summary": [
    "Ngôn ngữ, giao diện, màu sắc và tùy chọn bấm giờ.",
    "Language, theme, colours and timer options.",
  ],
  "guide.account.summary": [
    "Dùng được không cần tài khoản; đăng nhập để đồng bộ giữa các thiết bị.",
    "Works without an account; sign in to sync across devices.",
  ],
  "guide.solve.title": ["Giải khối", "Solve"],
  "guide.solve.body": [
    "Trang Giải khối đi theo ba bước. Chọn phương pháp; nhập scramble hoặc tô trạng thái sáu mặt (gõ tay hoặc quét bằng camera), chọn mở đầu (Cross, XCross… hoặc Tự động) rồi bấm giải; sau đó làm theo từng giai đoạn trên khối 2D/3D và phát lại từng nước.",
    "The Solver page has three steps. Pick a method; enter a scramble or colour all six faces (by hand or by camera), choose an opening (Cross, XCross… or Auto) and press solve; then follow it phase by phase on the 2D/3D cube and replay it move by move.",
  ],
  "guide.timer.title": ["Bấm giờ", "Timer"],
  "guide.timer.body": [
    "Chọn nội dung thi đấu, làm theo scramble hiển thị rồi bấm giờ. Có quan sát, +2/DNF, chế độ tập trung và hỗ trợ Smart Cube hoặc GAN Timer qua Bluetooth. Phiên, chế độ luyện và cách nhập thời gian nằm trong nút Tùy chọn.",
    "Pick an event, follow the scramble shown, then start the timer. It has inspection, +2/DNF, a focus mode and support for Smart Cubes or GAN Timers over Bluetooth. Sessions, practice modes and time entry are under the Options button.",
  ],
  "guide.history.title": ["Kết quả", "History"],
  "guide.history.body": [
    "Xem lịch sử lượt giải, các chỉ số như PB, Ao5, Ao12 và biểu đồ xu hướng. Lọc theo nội dung thi đấu, nhập từ csTimer hoặc xuất JSON/CSV.",
    "Browse past solves, stats such as PB, Ao5 and Ao12, and the trend chart. Filter by event, import from csTimer or export JSON/CSV.",
  ],
  "guide.study.title": ["Ôn tập", "Review"],
  "guide.study.body": [
    "Trang Ôn tập gợi ý trường hợp nên học tiếp theo, lên lịch ôn 7 ngày và theo dõi mục tiêu mỗi ngày (OLL, PLL, ZBLL, 3-Style BLD và các khối khác). Đổi loại khối ở cột bên trái trên máy tính, hoặc bằng nút Tùy chọn trên điện thoại. Muốn tra công thức thì mở Thư viện công thức: mỗi trường hợp là một ô có hình, chọn loại khối, bộ công thức hoặc tìm theo tên.",
    "The Review page suggests the next case to learn, schedules 7-day reviews and tracks a daily goal (OLL, PLL, ZBLL, 3-Style BLD and other puzzles). Switch puzzle in the left column on a computer, or with the Options button on a phone. To look up an algorithm, open the Algorithm library: every case is a picture tile; pick a puzzle and a set, or search by name.",
  ],
  "guide.play.title": ["Rubik ảo", "Virtual cube"],
  "guide.play.body": [
    "Xoay khối bằng bàn phím hoặc nút trên màn hình. Chơi tự do, giải có giờ hoặc xếp hoa văn; đổi chế độ và loại khối (2×2, 3×3, 4×4) bằng nút Tùy chọn.",
    "Turn the cube with the keyboard or on-screen buttons. Free play, timed solves or patterns; switch mode and puzzle (2×2, 3×3, 4×4) with the Options button.",
  ],
  "guide.video.title": ["Phân tích video", "Video analysis"],
  "guide.video.body": [
    "Thả video một lượt giải 3×3 vào trang Phân tích video, app đọc ra từng nước xoay để bạn xem lại, lưu vào lịch sử và so với bộ giải.",
    "Drop a video of a 3×3 solve on the Video analysis page and the app reads out the moves, so you can review them, save them to your history and compare them with the solver.",
  ],
  "guide.community.title": ["Cộng đồng", "Community"],
  "guide.community.body": [
    "Đăng bài và khoe lượt giải trên Bảng tin, tìm người chơi ở Khám phá, kết bạn, nhắn tin và lập nhóm để xếp hạng với nhau. Cần đăng nhập để đăng bài và kết bạn.",
    "Post and share solves on the Feed, find players under Explore, add friends, send messages and set up groups with their own rankings. Sign in to post and add friends.",
  ],
  "guide.rooms.title": ["Phòng thi đấu", "Rooms"],
  "guide.rooms.body": [
    "Tạo hoặc vào phòng thi đấu bằng mã phòng để giải cùng bạn bè. Cần đăng nhập tài khoản.",
    "Create or join a room with a room code to solve together with friends. Signing in is required.",
  ],
  "guide.daily.title": ["Thử thách ngày", "Daily challenge"],
  "guide.daily.body": [
    "Mỗi ngày mọi người giải chung một scramble, mỗi nội dung một lượt, bài mới lúc 0 giờ Việt Nam. Bảng xếp hạng xem theo ngày hoặc tuần, của mọi người, bạn bè hoặc nhóm, và xem lại được 7 ngày trước. Trang cũng giữ chuỗi ngày bạn đã giải liên tiếp.",
    "Everyone solves the same scramble each day, one attempt per event, with a new one at midnight Vietnam time. The leaderboard shows the day or the week, for everyone, your friends or a group, and the past 7 days. The page also keeps your streak of consecutive days.",
  ],
  "guide.rankings.title": ["Xếp hạng", "Rankings"],
  "guide.rankings.body": [
    "Xem bảng xếp hạng theo tuần và tháng, và mở hồ sơ của từng người chơi.",
    "See the weekly and monthly leaderboards and open each player's profile.",
  ],
  "guide.wca.title": ["Giải WCA", "WCA"],
  "guide.wca.body": [
    "Trang Giải WCA có ba phần, đổi bằng nút Tùy chọn. \"Lịch giải\" lọc theo năm, tháng, quốc gia hoặc tên; bấm vào một giải để xem lịch thi, kết quả từng vòng và psych sheet. \"Bảng xếp hạng\" có top theo môn, kỷ lục hiện tại và mới lập, lịch sử kỷ lục thế giới, thống kê Việt Nam và tìm người thi; trang người thi có nút so sánh hai người. \"Luật & đội ngũ\" có ô tra cứu luật WCA, phiên bản TNoodle, danh sách delegate và các đội WCA. Giải bạn đã và sẽ tham gia nằm ở trang Hồ sơ, sau khi liên kết WCA ID.",
    "The WCA page has three parts, switched with the Options button. \"Calendar\" filters by year, month, country or name; open a competition for its schedule, round-by-round results and psych sheet. \"Rankings\" has top lists per event, current and new records, world record history, Vietnam stats and competitor search; a competitor page has a button to compare two people. \"Rules & teams\" has a WCA regulations search, the TNoodle version, delegates and WCA teams. Competitions you attended or will attend are on your Profile page once your WCA ID is linked.",
  ],
  "guide.settings.title": ["Cài đặt", "Settings"],
  "guide.settings.body": [
    "Đổi ngôn ngữ, giao diện sáng/tối và màu sắc, độ sâu tìm kiếm của bộ giải, tùy chọn bấm giờ và mục tiêu học. Mục Giao diện còn có Phong cách: chọn một trong năm kiểu màu, phông chữ và góc bo. Mọi thay đổi được lưu tự động.",
    "Change the language, light/dark theme and colours, the solver search depth, timer options and study goals. Under Appearance, Style offers five looks, each with its own colours, font and corners. Changes save automatically.",
  ],
  "guide.account.title": ["Tài khoản và đồng bộ", "Account and sync"],
  "guide.account.body": [
    "Bạn dùng được phần lớn ứng dụng mà không cần tài khoản. Đăng nhập để đồng bộ dữ liệu giữa các thiết bị, vào phòng thi đấu và lên bảng xếp hạng: bấm biểu tượng người ở góc phải thanh trên, hoặc trên điện thoại mở mục Thêm.",
    "You can use most of the app without an account. Sign in to sync data between devices, join rooms and appear in the rankings: press the person icon at the right of the top bar, or open More on a phone.",
  ],
  "guide.link.path": ["Bắt đầu ở Lộ trình", "Start with the learning path"],
  "guide.link.solve": ["Mở Giải khối", "Open Solve"],
  "guide.link.review": ["Mở Ôn tập", "Open Review"],
  "guide.link.catalog": ["Mở Thư viện công thức", "Open the algorithm library"],
  "guide.link.play": ["Mở Rubik ảo", "Open the virtual cube"],
  "guide.link.timer": ["Mở Bấm giờ", "Open Timer"],
  "guide.link.history": ["Xem Kết quả", "See Results"],
  "guide.link.coach": ["Luyện cùng Coach", "Practice with Coach"],
  "guide.link.video": ["Mở Phân tích video", "Open Video analysis"],
  "guide.link.rooms": ["Mở Phòng thi đấu", "Open Rooms"],
  "guide.link.daily": ["Mở Thử thách ngày", "Open the daily challenge"],
  "guide.link.rankings": ["Xem Xếp hạng", "See Rankings"],
  "guide.link.community": ["Mở Cộng đồng", "Open Community"],
  "guide.link.wca": ["Mở Giải WCA", "Open WCA"],
  "guide.link.settings": ["Mở Cài đặt", "Open Settings"],
  "guide.link.account": ["Mở Hồ sơ", "Open Profile"],
  "guide.link.privacy": ["Đọc Chính sách quyền riêng tư", "Read the Privacy policy"],
  "guide.link.delete": ["Xem cách xóa dữ liệu", "See how to delete your data"],
  "guide.link.bug": ["Mở trang Báo lỗi", "Open the bug report page"],
  "donate.qr.copyFailed": ["Trình duyệt không cho chép. Bạn nhấn giữ vào số ở trên để chọn rồi chép nhé.", "The browser blocked copying. Press and hold the number above to select and copy it."],
  "donate.qr.onePhone": ["Đang xem trên chính điện thoại sẽ chuyển? Tải QR rồi chọn ảnh đó trong app ngân hàng, hoặc chép số tài khoản.", "Paying from this same phone? Save the QR and pick that image in your banking app, or copy the account number."],
  "donate.qr.imageFailed": ["Chưa tải được ảnh QR. Bạn dùng số tài khoản bên dưới nhé.", "The QR image did not load. Use the account number below."],
};
