/**
 * Tiêu đề và mô tả cho từng trang, dùng ở hai nơi: máy chủ chèn vào HTML trước khi gửi (cho Google, Facebook,
 * Discord, Reddit… vốn không chạy JavaScript khi lấy thẻ chia sẻ) và client cập nhật khi chuyển trang.
 * Trang cá nhân (hồ sơ, lịch sử, cài đặt, phòng thi riêng) có `index: false` để không lên kết quả tìm kiếm.
 */
export type SeoLanguage = "vi" | "en";
type Words = readonly [vi: string, en: string];

export type RouteSeo = {
  path: string;
  title: Words;
  description: Words;
  index: boolean;
  /** Trang con động (vd `/wca/persons/:id`) dùng chung thẻ của trang cha. */
  prefix?: boolean;
};

export const SITE_NAME = "CFOP Solver Studio";
export const DEFAULT_SITE_URL = "https://cfopsolver.up.railway.app/";
export const SHARE_IMAGE_PATH = "/og.png";
export const SHARE_IMAGE_ALT: Words = [
  "CFOP Solver Studio: giải, học và bấm giờ Rubik 3x3",
  "CFOP Solver Studio: solve, learn and time the 3x3",
];

const COMMUNITY_DESCRIPTION: Words = [
  "Bảng tin, nhóm và tin nhắn của cộng đồng cuber trên CFOP Solver Studio.",
  "Feed, groups and messages from the cuber community on CFOP Solver Studio.",
];

/** Thẻ chia sẻ cho đường dẫn một bài (`/community/p/:id`) và một hashtag (`/community/tag/:tag`). */
export const COMMUNITY_POST_SEO = {
  /** `{name}` là tên người đăng. */
  title: ["Bài của {name}", "Post by {name}"] as Words,
  /** Bài chỉ có ảnh hay thành tích, không có lời nhắn. */
  description: ["Xem bài viết trong cộng đồng CFOP Solver Studio.", "See this post in the CFOP Solver Studio community."] as Words,
  tagTitle: ["#{tag}", "#{tag}"] as Words,
  tagDescription: [
    "Bài viết có hashtag #{tag} trong cộng đồng CFOP Solver Studio.",
    "Posts tagged #{tag} in the CFOP Solver Studio community.",
  ] as Words,
};

const HOME: RouteSeo = {
  path: "/",
  title: ["Giải Rubik 3x3 theo CFOP, từng bước", "Free CFOP solver, timer and trainer for the 3x3"],
  description: [
    "Nhập scramble hoặc tô màu khối để xem lời giải CFOP từng bước. Có bấm giờ kiểu WCA, luyện OLL, PLL, BLD và thi đấu với bạn bè. Miễn phí, không cần đăng ký.",
    "Enter a scramble or paint your cube to get a step-by-step CFOP solution. Includes a WCA-style timer, OLL, PLL and BLD trainers, and races with friends. Free, no sign-up needed.",
  ],
  index: true,
};

export const ROUTE_SEO: readonly RouteSeo[] = [
  HOME,
  {
    path: "/learn",
    title: ["Học CFOP: lộ trình, giải và ôn tập", "Learn CFOP: path, solver and review"],
    description: [
      "Lộ trình học CFOP từ Cross tới PLL, giải khối của bạn từng bước và ôn công thức theo lịch lặp lại ngắt quãng.",
      "A CFOP learning path from Cross to PLL, step-by-step solutions for your own cube and spaced-repetition review of algorithms.",
    ],
    index: true,
    prefix: true,
  },
  {
    path: "/timer",
    title: ["Bấm giờ Rubik kiểu WCA", "WCA-style Rubik's cube timer"],
    description: [
      "Bấm giờ có inspection 15 giây, scramble chính thức, Ao5/Ao12, chia thời gian Cross, F2L, OLL, PLL và hỗ trợ timer Bluetooth.",
      "A cube timer with 15-second inspection, official scrambles, Ao5/Ao12, Cross/F2L/OLL/PLL splits and Bluetooth timer support.",
    ],
    index: true,
  },
  {
    path: "/play",
    title: ["Rubik ảo trên trình duyệt", "Virtual Rubik's cube in your browser"],
    description: [
      "Xoay khối Rubik ảo bằng bàn phím hoặc cảm ứng, thử các pattern đẹp và đua giải với bạn bè.",
      "Turn a virtual cube with your keyboard or touch screen, try classic patterns and race your friends.",
    ],
    index: true,
  },
  {
    path: "/daily",
    title: ["Thử thách Rubik hằng ngày", "Daily cube challenge"],
    description: [
      "Mỗi ngày một scramble chung cho mọi người. Giải rồi so thời gian với cộng đồng.",
      "One shared scramble every day. Solve it and compare your time with everyone else.",
    ],
    index: true,
  },
  {
    path: "/rooms",
    title: ["Phòng thi đấu Rubik trực tuyến", "Online cube racing rooms"],
    description: [
      "Tạo phòng, gửi mã cho bạn bè và thi cùng một scramble theo thời gian thực.",
      "Create a room, share the code with friends and race on the same scrambles in real time.",
    ],
    index: true,
  },
  {
    path: "/competition",
    title: ["Bảng xếp hạng thi đấu", "Competition rankings"],
    description: [
      "Bảng xếp hạng các vòng thi đấu trực tuyến trên CFOP Solver Studio.",
      "Rankings from online competition rounds on CFOP Solver Studio.",
    ],
    index: true,
  },
  {
    path: "/leaderboard",
    title: ["Bảng xếp hạng", "Leaderboard"],
    description: [
      "Thời gian tốt nhất của cộng đồng CFOP Solver Studio.",
      "The best times from the CFOP Solver Studio community.",
    ],
    index: true,
  },
  {
    path: "/wca",
    title: ["Giải đấu WCA, kết quả và kỷ lục", "WCA competitions, results and records"],
    description: [
      "Tìm giải đấu WCA sắp diễn ra, xem kết quả trực tiếp, hồ sơ VĐV và bảng xếp hạng dựa trên dữ liệu công khai của WCA.",
      "Find upcoming WCA competitions, follow live results, look up competitors and rankings, based on public WCA data.",
    ],
    index: true,
    prefix: true,
  },
  {
    path: "/records",
    title: ["Kỷ lục Rubik WCA", "WCA cubing records"],
    description: [
      "Kỷ lục thế giới, châu lục và quốc gia của các nội dung WCA.",
      "World, continental and national records for every WCA event.",
    ],
    // Chỉ chuyển hướng sang /wca?tab=rankings nên không đưa vào sitemap.
    index: false,
  },
  {
    path: "/video",
    title: ["Phân tích video giải Rubik", "Cube solve video analysis"],
    description: [
      "Mở video giải Rubik ngay trên máy để đánh dấu từng giai đoạn và xem TPS, không tải video lên máy chủ.",
      "Open a solve video on your device to mark each phase and see your TPS. The video never leaves your device.",
    ],
    index: true,
  },
  {
    path: "/guide",
    title: ["Hướng dẫn sử dụng", "Guide"],
    description: [
      "Cách dùng bộ giải, bấm giờ, luyện tập, phòng thi đấu và đồng bộ tài khoản.",
      "How to use the solver, timer, drills, racing rooms and account sync.",
    ],
    index: true,
    prefix: true,
  },
  {
    path: "/about",
    title: ["Giới thiệu", "About"],
    description: [
      "CFOP Solver Studio là dự án mã nguồn mở, miễn phí, giúp người mới học và luyện giải Rubik theo CFOP.",
      "CFOP Solver Studio is a free, open-source project that helps cubers learn and practise CFOP.",
    ],
    index: true,
  },
  {
    path: "/donate",
    title: ["Ủng hộ dự án", "Support the project"],
    description: ["Ủng hộ để CFOP Solver Studio tiếp tục miễn phí.", "Help keep CFOP Solver Studio free."],
    index: true,
  },
  {
    path: "/contact",
    title: ["Liên hệ", "Contact"],
    description: ["Gửi câu hỏi hoặc góp ý cho CFOP Solver Studio.", "Send a question or feedback to CFOP Solver Studio."],
    index: true,
  },
  {
    path: "/report-bug",
    title: ["Báo lỗi", "Report a bug"],
    description: ["Gửi báo lỗi cho CFOP Solver Studio.", "Report a bug in CFOP Solver Studio."],
    index: true,
  },
  {
    path: "/privacy",
    title: ["Chính sách quyền riêng tư", "Privacy policy"],
    description: [
      "Dữ liệu nào CFOP Solver Studio lưu, lưu ở đâu và cách xóa.",
      "What data CFOP Solver Studio stores, where it is kept and how to delete it.",
    ],
    index: true,
  },
  {
    path: "/terms",
    title: ["Điều khoản sử dụng", "Terms of use"],
    description: ["Điều khoản sử dụng CFOP Solver Studio.", "Terms of use for CFOP Solver Studio."],
    index: true,
  },
  {
    path: "/licenses",
    title: ["Giấy phép bên thứ ba", "Third-party licenses"],
    description: [
      "Các thư viện mã nguồn mở và nguồn dữ liệu mà CFOP Solver Studio dùng.",
      "The open-source libraries and data sources CFOP Solver Studio is built on.",
    ],
    index: true,
  },
  {
    path: "/data-deletion",
    title: ["Xóa dữ liệu", "Data deletion"],
    description: [
      "Cách xóa tài khoản CFOP Solver Studio và mọi dữ liệu, kể cả khi đăng nhập bằng Facebook.",
      "How to delete your CFOP Solver Studio account and all its data, including Facebook sign-ins.",
    ],
    index: true,
  },
  // Trang riêng của từng người: có thẻ tiêu đề nhưng không cho lập chỉ mục.
  {
    path: "/coach",
    title: ["Rubik Coach", "Rubik Coach"],
    description: ["Kế hoạch luyện tập Rubik 3x3 cá nhân từ lịch sử giải và thống kê CFOP.", "Personal 3x3 Rubik training plans based on solve history and CFOP statistics."],
    index: false,
  },
  { path: "/history", title: ["Lịch sử solve", "Solve history"], description: HOME.description, index: false },
  { path: "/profile", title: ["Hồ sơ", "Profile"], description: HOME.description, index: false, prefix: true },
  { path: "/settings", title: ["Cài đặt", "Settings"], description: HOME.description, index: false },
  { path: "/study", title: ["Ôn tập", "Study"], description: HOME.description, index: false },
  {
    path: "/awards",
    title: ["Cubing Awards: giải thưởng cuối năm", "Cubing Awards: yearly cubing awards"],
    description: [
      "Giải năm cho người chơi rubik: web trao theo số liệu và cộng đồng bình chọn.",
      "Yearly awards for cubers, from site data, WCA results and community votes.",
    ],
    index: true,
  },
  {
    path: "/podium",
    title: ["Đoán podium giải rubik ở Việt Nam", "Guess the podium at Vietnamese cubing competitions"],
    description: [
      "Đoán top 3 từng nội dung trước giải WCA tại Việt Nam, web tự chấm theo WCA Live và xếp hạng người đoán. Không dính tiền.",
      "Pick the top 3 before WCA competitions in Vietnam. Scored from WCA Live, with a leaderboard. No money involved.",
    ],
    index: true,
  },
  { path: "/recap", title: ["Tổng kết năm", "Year recap"], description: HOME.description, index: false },
  { path: "/cubes", title: ["Sổ khối", "My cubes"], description: HOME.description, index: false },
  {
    path: "/mosaic",
    title: ["Ghép tranh rubik từ ảnh", "Rubik's cube mosaic maker"],
    description: [
      "Chọn một tấm hình và xem cách xếp từng mặt cube 3x3 để ghép lại thành tranh. Ảnh chỉ xử lý trên máy bạn.",
      "Turn a picture into a 3x3 cube mosaic with the moves for every face. The picture stays on your device.",
    ],
    index: true,
  },
  { path: "/replay", title: ["Xem lại", "Replay"], description: HOME.description, index: false },
  { path: "/rooms/", title: ["Phòng thi đấu", "Racing room"], description: HOME.description, index: false, prefix: true },
  // Bài và hashtag do người dùng viết: máy chủ ghép tiêu đề riêng (xem COMMUNITY_POST_SEO), không lập chỉ mục.
  { path: "/community", title: ["Cộng đồng", "Community"], description: COMMUNITY_DESCRIPTION, index: false, prefix: true },
];

export type ResolvedSeo = {
  title: string;
  description: string;
  index: boolean;
  /** Đường dẫn chuẩn (không query, không dấu `/` thừa) để làm canonical. */
  canonicalPath: string;
  known: boolean;
};

function normalizePath(pathname: string): string {
  const clean = pathname.split(/[?#]/)[0].replace(/\/{2,}/g, "/");
  return clean.length > 1 ? clean.replace(/\/+$/, "") : "/";
}

function findRoute(path: string): RouteSeo | undefined {
  const exact = ROUTE_SEO.find(route => route.path === path);
  if (exact) return exact;
  // Chọn tiền tố dài nhất để `/rooms/abc` khớp `/rooms/` chứ không phải `/rooms`.
  return ROUTE_SEO.filter(route => route.prefix && route.path !== "/")
    .filter(route => path.startsWith(route.path.endsWith("/") ? route.path : `${route.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];
}

export function resolveSeo(pathname: string, language: SeoLanguage): ResolvedSeo {
  const path = normalizePath(pathname);
  const route = findRoute(path);
  const index = language === "vi" ? 0 : 1;
  const base = route ?? HOME;
  const pageTitle = base.title[index];
  return {
    title: base === HOME ? `${SITE_NAME}: ${pageTitle}` : `${pageTitle} · ${SITE_NAME}`,
    description: base.description[index],
    index: route ? route.index : false,
    canonicalPath: route ? path : "/",
    known: Boolean(route),
  };
}

/** Các trang đưa vào sitemap.xml. */
export function sitemapPaths(): string[] {
  return ROUTE_SEO.filter(route => route.index).map(route => route.path);
}

/** Chọn ngôn ngữ thẻ chia sẻ theo Accept-Language: tiếng Việt khi trình duyệt ưu tiên tiếng Việt, còn lại tiếng Anh. */
export function languageFromAcceptLanguage(header: string | undefined): SeoLanguage {
  const first = (header ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("vi") ? "vi" : "en";
}

/** Ghép địa chỉ gốc của site (luôn có một dấu `/` ở cuối) với đường dẫn. */
export function absoluteUrl(siteUrl: string, path: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  return path === "/" ? `${base}/` : `${base}${path}`;
}
