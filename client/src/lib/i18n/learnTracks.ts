import type { Dictionary } from "./index";

/**
 * Lộ trình học 2×2 và 4×4 (trang Giải Rubik, tab Lộ trình). Bài học: `learn.<id>.title|summary|step<N>`,
 * chặng: `learn.stage.<loại>.<n>.title|summary`.
 */
export const learnTrackWords: Dictionary = {
  "learn.track.label": ["Loại khối", "Puzzle"],
  "learn.track.333": ["3×3", "3×3"],
  "learn.track.222": ["2×2", "2×2"],
  "learn.track.444": ["4×4", "4×4"],
  "learn.path.title.222": ["Học giải Rubik 2×2 từ con số 0", "Learn the 2×2 from zero"],
  "learn.path.subtitle.222": [
    "Ba chặng: làm quen, phương pháp cơ bản theo từng tầng, rồi Ortega và CLL. Nên học ký hiệu 3×3 trước.",
    "Three stages: basics, the beginner layer-by-layer method, then Ortega and CLL. Learn the 3×3 notation first.",
  ],
  "learn.path.title.444": ["Học giải Rubik 4×4 từ con số 0", "Learn the 4×4 from zero"],
  "learn.path.subtitle.444": [
    "Ba chặng: làm quen, phương pháp Reduction (tâm, ghép cạnh, giải như 3×3, parity), rồi các hướng nâng cao. Nên giải được 3×3 trước.",
    "Three stages: basics, the Reduction method (centres, edge pairing, 3×3 stage, parity), then advanced paths. Be able to solve the 3×3 first.",
  ],

  "learn.stage.222.0.title": ["Làm quen 2×2", "Getting started with the 2×2"],
  "learn.stage.222.0.summary": [
    "2×2 chỉ có 8 góc. Hiểu vì sao chỉ cần R, U, F và cách chọn góc làm mốc.",
    "The 2×2 has only 8 corners. Learn why R, U and F are enough and how to pick a reference corner.",
  ],
  "learn.stage.222.1.title": ["Phương pháp cơ bản", "Beginner method"],
  "learn.stage.222.1.summary": [
    "Tầng 1 bằng sexy move, định hướng tầng cuối bằng Sune, hoán vị bằng T-perm hoặc Y-perm. Mục tiêu giải được dưới 60 giây.",
    "First layer with the sexy move, orient the last layer with Sune, permute with a T-perm or Y-perm. Goal: under 60 seconds.",
  ],
  "learn.stage.222.2.title": ["Nâng cao", "Advanced"],
  "learn.stage.222.2.summary": [
    "Ortega rồi CLL: một công thức cho cả tầng cuối. Dùng trang Ôn tập để nhớ 42 trường hợp CLL và EG.",
    "Ortega, then CLL: one algorithm for the whole last layer. Use Review to remember the 42 CLL cases and EG.",
  ],
  "learn.stage.444.0.title": ["Làm quen 4×4", "Getting started with the 4×4"],
  "learn.stage.444.0.summary": [
    "4×4 không có tâm cố định và mỗi cạnh gồm hai wing. Hiểu khối và đọc được ký hiệu lớp trong, lớp rộng.",
    "The 4×4 has no fixed centres and each edge is two wings. Understand the cube and read inner-layer and wide-move notation.",
  ],
  "learn.stage.444.1.title": ["Phương pháp Reduction", "Reduction method"],
  "learn.stage.444.1.summary": [
    "Ghép tâm, ghép cạnh, giải như 3×3 rồi xử lý parity. Mục tiêu giải được dưới 10 phút.",
    "Build the centres, pair the edges, solve it like a 3×3, then fix parity. Goal: under 10 minutes.",
  ],
  "learn.stage.444.2.title": ["Nâng cao", "Advanced"],
  "learn.stage.444.2.summary": [
    "Tránh parity, giải 3×3 bằng CFOP, luyện parity và tăng tốc. Mục tiêu Ao5 dưới 2 phút.",
    "Avoid parity, solve the 3×3 stage with CFOP, drill parity and build speed. Goal: Ao5 under 2 minutes.",
  ],
  "learn.milestone.lessons": ["Học hết các bài của chặng", "Finish every lesson of the stage"],
  "learn.milestone.twoBasic": ["5 lượt giải 2×2 liên tiếp dưới 60 giây (ở Bấm giờ)", "5 consecutive 2×2 solves under 60 seconds (in the Timer)"],
  "learn.milestone.twoSpeed": ["Ao5 2×2 dưới 10 giây (ở Bấm giờ)", "2×2 average of 5 under 10 seconds (in the Timer)"],
  "learn.milestone.fourBasic": ["3 lượt giải 4×4 liên tiếp dưới 10 phút (ở Bấm giờ)", "3 consecutive 4×4 solves under 10 minutes (in the Timer)"],
  "learn.milestone.fourSpeed": ["Ao5 4×4 dưới 2 phút (ở Bấm giờ)", "4×4 average of 5 under 2 minutes (in the Timer)"],

  "learn.action.solveTwo": ["Xem lời giải 2×2 mẫu", "See a sample 2×2 solution"],
  "learn.action.solveFour": ["Xem lời giải 4×4 mẫu", "See a sample 4×4 solution"],
  "learn.action.solveYau": ["Xem lời giải Yau mẫu", "See a sample Yau solution"],
  "learn.action.solveBld": ["Xem lời giải BLD mẫu", "See a sample BLD solution"],
  "learn.action.solveHoya": ["Xem lời giải Hoya mẫu", "See a sample Hoya solution"],

  // Ghi chú alg
  "learn.alg.twoAdjacent": [
    "Hai góc cạnh nhau cần đổi chỗ: đặt cặp đã đúng (headlights) ở bên trái, hai góc cần đổi ở bên phải",
    "Two adjacent corners to swap: keep the solved pair (headlights) on the left, the two to swap on the right",
  ],
  "learn.alg.twoDiagonal": [
    "Hai góc chéo nhau cần đổi chỗ (không có headlights). Sau công thức này sẽ có headlights",
    "Two diagonal corners to swap (no headlights). After this algorithm you will have headlights",
  ],
  "learn.alg.wide": ["Xoay hai tầng ngoài cùng một lúc (chữ w nghĩa là xoay rộng)", "Turns the two outer layers together (w means wide)"],
  "learn.alg.inner": ["Chỉ xoay tầng thứ hai tính từ mặt đó", "Turns only the second layer from that face"],
  "learn.alg.inner3": ["Chỉ xoay tầng thứ ba tính từ mặt đó (cũng là tầng thứ hai từ mặt đối diện)", "Turns only the third layer from that face (also the second from the opposite face)"],
  "learn.alg.centerCycle": ["Đổi vòng ba tâm, không đổi tâm nào khác", "Cycles three centres and leaves the other centres alone"],
  "learn.alg.wingCycle": ["Đổi vòng ba wing, giữ nguyên các tâm", "Cycles three wings and keeps the centres"],
  "learn.alg.ollParity": ["Lật một cạnh (hai wing đổi chỗ trong cùng một cạnh)", "Flips one edge (its two wings swap places)"],
  "learn.alg.pllParity": ["Đổi chỗ hai cạnh ở tầng trên", "Swaps two edges on the top layer"],

  // 2×2 · chặng 0
  "learn.p2-intro.title": ["2×2 khác 3×3 chỗ nào", "How the 2×2 differs from the 3×3"],
  "learn.p2-intro.summary": ["Chỉ có 8 góc, không có tâm và cạnh.", "Only 8 corners, no centres or edges."],
  "learn.p2-intro.step1": [
    "2×2 chỉ có 8 góc (mỗi góc ba màu). Không có tâm và cạnh, nên mọi kiến thức về góc của 3×3 dùng lại được.",
    "The 2×2 has only 8 corners (three colours each). With no centres or edges, everything you know about 3×3 corners carries over.",
  ],
  "learn.p2-intro.step2": [
    "Không có tâm nên không có màu cố định cho từng mặt. Chọn một góc làm mốc (thường là góc dưới-sau-trái) và không xoay nó.",
    "With no centres no face has a fixed colour. Pick one corner as a reference (usually down-back-left) and never turn it.",
  ],
  "learn.p2-intro.step3": [
    "Vì giữ góc mốc đứng yên nên chỉ cần ba mặt R, U, F. Các mặt L, D, B chỉ là xoay cả khối.",
    "Because the reference corner stays still, three faces are enough: R, U and F. L, D and B are just whole-cube rotations.",
  ],
  "learn.p2-intro.step4": [
    "Giải xong khi mỗi mặt cùng một màu. Chỉ có 3.674.160 trạng thái, nên mọi trạng thái đều giải được trong tối đa 11 nước (tính cả nửa vòng).",
    "It is solved when every face is one colour. There are only 3,674,160 states, so every state can be solved in at most 11 moves (counting half turns).",
  ],
  "learn.p2-notation.title": ["Ký hiệu cho 2×2", "Notation for the 2×2"],
  "learn.p2-notation.summary": ["R, U, F là đủ; scramble 2×2 cũng chỉ dùng ba mặt này.", "R, U and F are enough; 2×2 scrambles use just these faces."],
  "learn.p2-notation.step1": [
    "Ký hiệu giống 3×3: chữ cái là mặt xoay thuận chiều kim đồng hồ, dấu ' là ngược chiều, số 2 là nửa vòng.",
    "Same as the 3×3: a letter is a clockwise turn, ' is anticlockwise and 2 is a half turn.",
  ],
  "learn.p2-notation.step2": [
    "Scramble của 2×2 chỉ gồm R, U, F, ví dụ R U2 R' F2 U R U' R2 F.",
    "A 2×2 scramble uses only R, U and F, for example R U2 R' F2 U R U' R2 F.",
  ],
  "learn.p2-notation.step3": [
    "Nếu khối bị xoay trong tay, dùng x, y, z để xoay cả khối về lại, đừng xoay mặt L, D, B làm lệch góc mốc.",
    "If the cube is turned in your hands use x, y or z to turn the whole cube back; do not use L, D or B because they move the reference corner.",
  ],

  // 2×2 · chặng 1
  "learn.p2-layer1.title": ["Tầng 1: bốn góc", "Layer 1: four corners"],
  "learn.p2-layer1.summary": ["Đưa bốn góc cùng một màu xuống mặt dưới bằng sexy move.", "Bring four corners of one colour to the bottom with the sexy move."],
  "learn.p2-layer1.step1": [
    "Chọn một màu cho tầng 1 (ví dụ trắng) và đưa nó xuống mặt dưới (D). Chọn màu có nhiều góc đã gần đúng chỗ nhất.",
    "Pick a colour for layer 1 (for example white) and put it on the bottom (D). Choose the colour whose corners are closest to home.",
  ],
  "learn.p2-layer1.step2": [
    "Xoay U đến khi góc cần xếp nằm ngay trên ô của nó (ô nằm giữa hai màu hông của góc đó).",
    "Turn U until the corner you want sits right above its slot (the slot between the corner's two side colours).",
  ],
  "learn.p2-layer1.step3": [
    "Chạy R U R' U' lặp lại đến khi góc vào đúng chỗ với màu tầng 1 hướng xuống (từ 1 đến 5 lần).",
    "Repeat R U R' U' until the corner drops in with the layer-1 colour facing down (1 to 5 times).",
  ],
  "learn.p2-layer1.step4": [
    "Góc tầng 1 bị kẹt ở tầng dưới sai chỗ: chạy R U R' U' một lần ở ô đó để bật nó lên, rồi làm như trên.",
    "A layer-1 corner stuck in the wrong bottom slot: run R U R' U' once at that slot to pop it out, then continue as above.",
  ],
  "learn.p2-orient.title": ["Tầng cuối: định hướng bốn góc", "Last layer: orient four corners"],
  "learn.p2-orient.summary": ["Làm cả mặt trên cùng màu bằng Sune hoặc Anti-Sune.", "Make the whole top face one colour with Sune or Anti-Sune."],
  "learn.p2-orient.step1": [
    "Nhìn mặt trên: đếm số góc có mặt trên đúng màu. Đúng một góc thì đặt nó ở trước-trái rồi chạy Sune.",
    "Look at the top: count the corners whose top sticker is the right colour. With exactly one, put it at front-left and run Sune.",
  ],
  "learn.p2-orient.step2": [
    "Nếu góc đó nằm ở sau-phải thì chạy Anti-Sune. Chưa có góc nào đúng hoặc có hai góc: chạy Sune một lần từ tư thế bất kỳ rồi nhìn lại.",
    "If the lone corner is at back-right run Anti-Sune. With none or with two correct corners, run Sune once from any position and look again.",
  ],
  "learn.p2-orient.step3": [
    "Dừng khi cả mặt trên cùng màu. Các góc có thể chưa đúng chỗ, bước sau sẽ xếp.",
    "Stop when the whole top face is one colour. The corners may not be in place yet; the next step fixes that.",
  ],
  "learn.p2-permute.title": ["Tầng cuối: hoán vị bốn góc", "Last layer: permute four corners"],
  "learn.p2-permute.summary": ["Xếp các góc vào đúng chỗ bằng T-perm hoặc Y-perm.", "Place the corners with a T-perm or a Y-perm."],
  "learn.p2-permute.step1": [
    "Xoay U để tìm hai góc cạnh nhau có màu hông giống nhau (headlights). Nếu cả bốn góc đã đúng, xoay U cho khớp màu là xong.",
    "Turn U to find two adjacent corners with matching side colours (headlights). If all four corners are right, just turn U to match the colours.",
  ],
  "learn.p2-permute.step2": [
    "Có headlights: đặt cặp đó ở bên trái rồi chạy T-perm, hai góc ở bên phải sẽ đổi chỗ.",
    "With headlights: put that pair on the left and run a T-perm; the two corners on the right swap.",
  ],
  "learn.p2-permute.step3": [
    "Không có headlights (hai cặp góc chéo nhau cần đổi): chạy Y-perm một lần, rồi sẽ có headlights.",
    "No headlights (two diagonal corners need to swap): run a Y-perm once and you will have headlights.",
  ],
  "learn.p2-permute.step4": [
    "Khi bốn góc đúng vị trí, xoay U cho các góc khớp màu. A-perm xoay vòng ba góc nếu bạn gặp trường hợp đó.",
    "When the four corners are in place turn U to match them. The A-perm cycles three corners if you meet that case.",
  ],

  // 2×2 · chặng 2
  "learn.p2-ortega.title": ["Phương pháp Ortega", "The Ortega method"],
  "learn.p2-ortega.summary": ["Làm một mặt bất kỳ, định hướng mặt đối diện, rồi hoán vị cả hai tầng.", "Build any face, orient the opposite face, then permute both layers."],
  "learn.p2-ortega.step1": [
    "Bước 1: làm một mặt bất kỳ (không cần đúng màu hông), không cần chọn trước màu. Ortega chỉ cần 12 công thức: 7 cho bước 2 và 5 cho bước 3.",
    "Step 1: build any face; the side colours do not matter and you need not pick the colour in advance. Ortega needs only 12 algorithms: 7 for step 2 and 5 for step 3.",
  ],
  "learn.p2-ortega.step2": [
    "Bước 2: định hướng mặt đối diện (OLL, cả mặt cùng màu) bằng 7 công thức: Sune, Anti-Sune, Pi, H, U, T và L.",
    "Step 2: orient the opposite face (OLL, make it one colour) with seven algorithms: Sune, Anti-Sune, Pi, H, U, T and L.",
  ],
  "learn.p2-ortega.step3": [
    "Bước 3: hoán vị cả hai tầng cùng lúc (PBL) bằng 5 công thức. Một số trường hợp bạn đã biết từ T-perm, Y-perm và A-perm.",
    "Step 3: permute both layers at once (PBL) with five algorithms. Some cases you already know from the T-perm, Y-perm and A-perm.",
  ],
  "learn.p2-ortega.step4": [
    "Ortega nhanh hơn phương pháp cơ bản nhưng chậm hơn CLL và EG. Luyện bằng Bấm giờ nội dung thi đấu 2×2 rồi chuyển sang CLL khi đã thuộc 12 công thức.",
    "Ortega is faster than the beginner method but slower than CLL and EG. Practise with the 2×2 event in the Timer, then move on to CLL once you know the 12 algorithms.",
  ],
  "learn.p2-cll.title": ["CLL: một công thức cho cả tầng cuối", "CLL: one algorithm for the last layer"],
  "learn.p2-cll.summary": ["Làm tầng 1 rồi giải cả tầng cuối trong một bước.", "Build layer 1 then solve the whole last layer in one step."],
  "learn.p2-cll.step1": [
    "Làm tầng 1 (có thể làm trực giác trong khoảng 8 nước), sau đó dùng một công thức CLL duy nhất cho cả tầng cuối.",
    "Build layer 1 (intuitively in about 8 moves), then use a single CLL algorithm for the entire last layer.",
  ],
  "learn.p2-cll.step2": [
    "CLL có 42 công thức, chia thành bảy nhóm theo cách các góc đang định hướng: Sune, Anti-Sune, H, Pi, U, T, L. (Thư viện trong app liệt kê 40 trường hợp.)",
    "CLL has 42 algorithms in seven groups by how the corners are oriented: Sune, Anti-Sune, H, Pi, U, T and L. (The library in this app lists 40 cases.)",
  ],
  "learn.p2-cll.step3": [
    "Học theo nhóm: trước hết các trường hợp có công thức ngắn và dễ nhận dạng (Sune, Anti-Sune), rồi mới đến các nhóm còn lại.",
    "Learn it group by group: start with the short, recognisable cases (Sune, Anti-Sune), then move on to the rest.",
  ],
  "learn.p2-cll.step4": [
    "Dùng trang Ôn tập (loại 2×2) để xem khối 3D, ôn lặp lại và theo dõi số trường hợp đã thuộc.",
    "Use the Review page (the 2×2 lane) for the 3D cube, spaced review and a count of mastered cases.",
  ],
  "learn.p2-eg.title": ["EG1 và EG2", "EG1 and EG2"],
  "learn.p2-eg.summary": ["Làm tầng 1 kèm định hướng sẵn góc tầng cuối rồi chỉ cần hoán vị.", "Build layer 1 with the last layer's corners already oriented."],
  "learn.p2-eg.step1": [
    "EG chỉ có hai bước: làm một mặt, rồi giải phần còn lại của khối bằng đúng một công thức.",
    "EG has only two steps: build one face, then solve the rest of the puzzle with a single algorithm.",
  ],
  "learn.p2-eg.step2": [
    "EG gồm hai bộ công thức: EG-1 khi tầng còn lại cần đổi chỗ hai góc cạnh nhau (như T-perm), EG-2 khi cần đổi chỗ hai góc chéo nhau (như Y-perm). Cả hai đã có trong trang Ôn tập (loại 2×2).",
    "EG has two algorithm sets: EG-1 when the other layer needs two adjacent corners swapped (like a T-perm) and EG-2 when it needs two diagonal corners swapped (like a Y-perm). Both are in the Review page (the 2×2 lane).",
  ],
  "learn.p2-eg.step3": [
    "Học CLL trước (sau Ortega), rồi mới học EG. Tổng cộng EG và CLL cần khoảng 128 công thức, trong đó 42 công thức là CLL.",
    "Learn CLL first (after Ortega) and only then EG. Together EG and CLL take about 128 algorithms, 42 of which are CLL.",
  ],

  // 4×4 · chặng 0
  "learn.p4-intro.title": ["4×4 khác 3×3 chỗ nào", "How the 4×4 differs from the 3×3"],
  "learn.p4-intro.summary": ["Không có tâm cố định, mỗi cạnh có hai wing.", "No fixed centres, and each edge is two wings."],
  "learn.p4-intro.step1": [
    "4×4 có 8 góc, 24 wing (mỗi cạnh gồm hai wing) và 24 tâm (mỗi mặt bốn mảnh).",
    "The 4×4 has 8 corners, 24 wings (each edge is two wings) and 24 centres (four per face).",
  ],
  "learn.p4-intro.step2": [
    "Tâm không cố định: bạn có thể xoay các tầng trong lúc làm tâm đổi chỗ. Màu mặt được quyết định bởi các tâm sau khi ghép xong.",
    "Centres are not fixed: turning the inner layers moves them. The face colours are decided by the centres once they are built.",
  ],
  "learn.p4-intro.step3": [
    "Giải bằng Reduction: ghép tâm, ghép cạnh, rồi coi khối như 3×3 và giải như thường.",
    "Solve by Reduction: build the centres, pair the edges, then treat the cube as a 3×3 and solve it as usual.",
  ],
  "learn.p4-intro.step4": [
    "Vì có thêm các mảnh nên 4×4 có thể gặp parity: trạng thái không thể có ở 3×3. Có công thức riêng để xử lý.",
    "The extra pieces mean the 4×4 can reach states a 3×3 cannot (parity). There are dedicated algorithms to fix them.",
  ],
  "learn.p4-notation.title": ["Ký hiệu lớp trong và lớp rộng", "Inner-layer and wide-move notation"],
  "learn.p4-notation.summary": ["Rw, 2R, 3R và x, y, z.", "Rw, 2R, 3R and x, y, z."],
  "learn.p4-notation.step1": [
    "R, U, F... vẫn là tầng ngoài cùng của mặt đó, như 3×3.",
    "R, U, F... are still the outer layer of that face, as on the 3×3.",
  ],
  "learn.p4-notation.step2": [
    "Rw (hoặc r) là xoay hai tầng ngoài cùng của mặt R cùng lúc. Tương tự Uw, Fw, Lw, Dw, Bw.",
    "Rw (or r) turns the two outer layers of the R side together. The same goes for Uw, Fw, Lw, Dw and Bw.",
  ],
  "learn.p4-notation.step3": [
    "2R là tầng thứ hai tính từ R (chỉ một tầng). 3R là tầng thứ ba tính từ R, cũng là tầng thứ hai từ L.",
    "2R is the second layer from R (a single layer). 3R is the third layer from R, which is also the second layer from L.",
  ],
  "learn.p4-notation.step4": [
    "Số 2 sau cùng là nửa vòng, dấu ' là ngược chiều: 2R2, Rw', Uw2. x, y, z xoay cả khối như 3×3.",
    "A trailing 2 is a half turn and ' is anticlockwise: 2R2, Rw', Uw2. x, y and z turn the whole cube as on the 3×3.",
  ],

  // 4×4 · chặng 1
  "learn.p4-centers.title": ["Bước 1: ghép tâm", "Step 1: build the centres"],
  "learn.p4-centers.summary": ["Ghép đủ bốn mảnh cùng màu cho mỗi mặt.", "Collect all four pieces of the same colour on every face."],
  "learn.p4-centers.step1": [
    "Ghép hai tâm trước (ví dụ trắng và vàng), sau đó bốn tâm còn lại, mỗi lần một khối. Tầng ngoài có thể xoay tùy ý trong lúc này.",
    "Build two centres first (for example white and yellow), then the other four, one block at a time. The outer layers may be turned freely for now.",
  ],
  "learn.p4-centers.step2": [
    "Đưa mảnh còn thiếu vào cùng hàng với chỗ trống bằng cách xoay tầng ngoài, rồi dùng Rw, 2R để đưa nó vào.",
    "Bring the missing piece in line with the empty spot by turning an outer layer, then use Rw or 2R to put it in.",
  ],
  "learn.p4-centers.step3": [
    "Khi chỉ còn vài mảnh, dùng công thức đổi vòng ba tâm: nó chỉ đổi đúng ba tâm. Xoay mặt trước để đặt các tâm đúng vị trí.",
    "When only a few pieces remain use the algorithm that cycles three centres: it moves exactly three centres. Turn outer faces first to line the pieces up.",
  ],
  "learn.p4-centers.step4": [
    "Các tâm phải khớp với màu của các góc: màu ba mặt quanh một góc phải đúng thứ tự. Kiểm tra trước khi ghép cạnh.",
    "The centres must agree with the corners: the three face colours around a corner must come in the right order. Check this before pairing edges.",
  ],
  "learn.p4-edges.title": ["Bước 2: ghép cạnh", "Step 2: pair the edges"],
  "learn.p4-edges.summary": ["Ghép hai wing của mỗi cạnh thành một cạnh như 3×3.", "Join the two wings of each edge into one edge, as on the 3×3."],
  "learn.p4-edges.step1": [
    "Mục tiêu: 12 cạnh, mỗi cạnh gồm hai wing cùng màu. Ghép các cạnh một lúc, không làm hỏng các tâm đã xong.",
    "Goal: 12 edges, each made of two wings of the same colours. Pair them one at a time without breaking the finished centres.",
  ],
  "learn.p4-edges.step2": [
    "Tìm hai wing có cùng hai màu. Đưa một wing sang vị trí cạnh nằm cùng hàng với wing còn lại bằng xoay tầng ngoài.",
    "Find two wings with the same two colours. Turn the outer layers to bring one wing to the edge slot lined up with the other.",
  ],
  "learn.p4-edges.step3": [
    "Dùng công thức đổi vòng ba wing để ghép: nó giữ nguyên các tâm và các cạnh đã ghép sẵn nếu bạn đặt wing đúng chỗ.",
    "Use the three-wing cycle to join them: it keeps the centres and the edges you already paired if you set the wings up correctly.",
  ],
  "learn.p4-edges.step4": [
    "Hai cạnh cuối dễ gặp trường hợp cần đổi tính chẵn lẻ (parity). Nếu không còn công thức đổi vòng nào phù hợp, dùng công thức parity ở bài sau.",
    "The last two edges often need a parity fix. If no three-wing cycle fits, use the parity algorithms from a later lesson.",
  ],
  "learn.p4-three.title": ["Bước 3: giải như 3×3", "Step 3: solve it like a 3×3"],
  "learn.p4-three.summary": ["Chỉ xoay tầng ngoài và dùng phương pháp 3×3 bạn đã biết.", "Turn only the outer layers and use the 3×3 method you know."],
  "learn.p4-three.step1": [
    "Sau khi tâm và cạnh đã ghép, khối giống hệt một 3×3. Chỉ dùng các nước R, L, U, D, F, B (không dùng Rw, 2R...).",
    "Once the centres and edges are done the cube looks exactly like a 3×3. Use only R, L, U, D, F and B (no Rw, 2R...).",
  ],
  "learn.p4-three.step2": [
    "Dùng phương pháp cơ bản hoặc CFOP của 3×3. Bộ giải trên trang này làm đúng như vậy cho bước 3.",
    "Use the 3×3 beginner method or CFOP. The solver on this site does exactly that for this step.",
  ],
  "learn.p4-three.step3": [
    "Nếu gặp parity: một cạnh bị lật (OLL parity) hoặc hai cạnh đổi chỗ (PLL parity), dừng lại và dùng công thức ở bài sau.",
    "If you hit parity (one flipped edge, the OLL parity, or two swapped edges, the PLL parity) stop and use the algorithm from the next lesson.",
  ],
  "learn.p4-parity.title": ["Parity: OLL và PLL", "Parity: OLL and PLL"],
  "learn.p4-parity.summary": ["Hai công thức sửa các trường hợp chỉ có ở 4×4.", "Two algorithms for situations that only exist on the 4×4."],
  "learn.p4-parity.step1": [
    "OLL parity: có một cạnh bị lật ở tầng cuối (thường là một cạnh lẻ loi trong bước OLL của 3×3). Chạy công thức OLL parity rồi giải tiếp.",
    "OLL parity: a single flipped edge in the last layer (a lone edge during the 3×3 OLL step). Run the OLL parity algorithm and carry on.",
  ],
  "learn.p4-parity.step2": [
    "PLL parity: sau OLL, hai cạnh cần đổi chỗ mà không có công thức nào của 3×3 làm được (hai cạnh kề nhau hoặc đối diện đổi chỗ riêng). Chạy công thức PLL parity rồi giải PLL như thường.",
    "PLL parity: after OLL two edges need to swap and no 3×3 algorithm can do it. Run the PLL parity algorithm and then solve PLL as usual.",
  ],
  "learn.p4-parity.step3": [
    "Hai công thức này giữ nguyên tâm, các cạnh đã ghép và hai tầng đầu; chỉ tầng cuối bị xáo lại. Chúng dùng cả lớp trong (2R, Rw, Lw).",
    "Both algorithms keep the centres, the paired edges and the first two layers; only the last layer gets rearranged. They use inner layers (2R, Rw, Lw).",
  ],
  "learn.p4-parity.step4": [
    "Muốn tránh parity, học thêm cách ghép cạnh cuối ở bài nâng cao. Tập từng công thức ở trang Ôn tập (loại 4×4).",
    "To avoid parity learn the last-edge techniques in the advanced lessons. Drill each algorithm in the Review page (the 4×4 lane).",
  ],

  // 4×4 · chặng 2
  "learn.p4-advanced.title": ["Các hướng nâng cao", "Advanced directions"],
  "learn.p4-advanced.summary": ["Yau và cách xử lý parity sớm.", "Yau and dealing with parity early."],
  "learn.p4-advanced.step1": [
    "Yau: ghép hai tâm đối diện, làm ba cạnh Cross, ghép bốn tâm còn lại, hoàn thành cạnh Cross cuối, rồi ghép tám cạnh còn lại và giải như 3×3. Đây là phương pháp phổ biến nhất ở 4×4 hiện nay.",
    "Yau: build two opposite centres and three cross edges, then the last four centres, finish the last cross edge, pair the remaining eight edges and solve it like a 3×3. It is the most popular 4×4 method today.",
  ],
  "learn.p4-advanced.step2": [
    "Hãy nắm chắc Reduction rồi mới đổi sang Yau: bạn không cần học công thức mới, chỉ đổi thứ tự các bước.",
    "Master Reduction before switching to Yau: you need no new algorithms, only a different order of steps.",
  ],
  "learn.p4-advanced.step3": [
    "Parity không thể tránh hoàn toàn, nhưng có thể xử lý sớm: nhiều người sửa parity ngay lúc ghép cạnh cuối để không phải dừng ở bước OLL hay PLL.",
    "Parity cannot be avoided entirely, but it can be fixed early: many cubers fix it while pairing the last edges so they do not stop at OLL or PLL.",
  ],
  "learn.p4-advanced.step4": [
    "Phần 3×3 nên dùng CFOP (xem lộ trình 3×3, chặng 2 và 3) thay cho phương pháp cơ bản để giảm số nước.",
    "Use CFOP for the 3×3 stage (see the 3×3 roadmap, stages 2 and 3) instead of the beginner method to cut the move count.",
  ],
  "learn.p4-yau.title": ["Phương pháp Yau", "The Yau method"],
  "learn.p4-yau.summary": ["Làm Cross sớm, ghép tâm xen kẽ, rồi giải 3×3 bằng CFOP.", "Build the cross early, interleave the centres, then finish the 3×3 with CFOP."],
  "learn.p4-yau.step1": [
    "Bước 1: ghép hai tâm đối diện (ví dụ trắng ở dưới, vàng ở trên) bằng các chu trình tâm đã học ở Reduction.",
    "Step 1: build two opposite centres (for example white below and yellow above) with the centre cycles from Reduction.",
  ],
  "learn.p4-yau.step2": [
    "Bước 2: ghép ba cạnh Cross đầu tiên ở tầng dưới (mỗi cạnh là một cặp wing cùng màu). Chưa làm cạnh thứ tư.",
    "Step 2: pair the first three cross edges on the bottom layer (each is a matching pair of wings). Leave the fourth for later.",
  ],
  "learn.p4-yau.step3": [
    "Bước 3: ghép bốn tâm còn lại mà không phá hai tâm và ba cạnh đã làm, rồi hoàn thành cạnh Cross thứ tư.",
    "Step 3: build the other four centres without breaking the two centres and three edges you have, then finish the fourth cross edge.",
  ],
  "learn.p4-yau.step4": [
    "Bước 4: ghép tám cạnh còn lại bằng công thức wing 3-cycle, giữ nguyên bốn cạnh Cross. Nếu gặp parity, sửa bằng OLL hay PLL parity như thường.",
    "Step 4: pair the remaining eight edges with wing 3-cycles while keeping the four cross edges. Fix any parity with the OLL or PLL parity algorithm as usual.",
  ],
  "learn.p4-yau.step5": [
    "Bước 5: Cross đã có sẵn, nên chỉ còn F2L, OLL và PLL như trên 3×3. Mở lời giải mẫu để xem từng giai đoạn được tách ra thế nào.",
    "Step 5: the cross is already done, so only F2L, OLL and PLL remain, as on the 3×3. Open the sample solution to see each stage separated.",
  ],
  "learn.p4-hoya.title": ["Phương pháp Hoya", "The Hoya method"],
  "learn.p4-hoya.summary": ["Ghép bốn tâm trước, làm Cross rồi mới ghép hai tâm cuối.", "Build four centres first, make the cross, then the last two centres."],
  "learn.p4-hoya.step1": [
    "Bước 1: ghép bốn tâm của các mặt R, L, D và B (tầng dưới và hai bên). Hai tâm U và F để lại sau.",
    "Step 1: build the four centres on R, L, D and B (the bottom and the two sides). Leave U and F for later.",
  ],
  "learn.p4-hoya.step2": [
    "Bước 2: ghép cả bốn cạnh Cross ở tầng dưới. Vì hai tâm cuối chưa xong nên có nhiều chỗ trống để thao tác hơn Yau.",
    "Step 2: pair all four cross edges on the bottom layer. The last two centres are not done yet, so there is more room to work than in Yau.",
  ],
  "learn.p4-hoya.step3": [
    "Bước 3: ghép hai tâm U và F bằng các chu trình tâm không đụng đến Cross và bốn tâm đã xong.",
    "Step 3: build the U and F centres with centre cycles that leave the cross and the four finished centres alone.",
  ],
  "learn.p4-hoya.step4": [
    "Bước 4: ghép tám cạnh còn lại bằng wing 3-cycle, giữ nguyên Cross, rồi sửa parity nếu có.",
    "Step 4: pair the remaining eight edges with wing 3-cycles while keeping the cross, then fix parity if it shows up.",
  ],
  "learn.p4-hoya.step5": [
    "Bước 5: giải F2L, OLL và PLL như 3×3. Hoya và Yau khác nhau ở thứ tự ghép tâm và Cross; chọn cách nào cũng được, hãy thử cả hai trên cùng một scramble.",
    "Step 5: solve F2L, OLL and PLL like a 3×3. Hoya and Yau differ in the order of centres and cross; either works, so try both on the same scramble.",
  ],
  "learn.p4-bld.title": ["4×4 BLD", "4×4 BLD"],
  "learn.p4-bld.summary": ["Ghi nhớ wing, góc, tâm rồi giải bằng các 3-cycle.", "Memorise wings, corners and centres, then solve with 3-cycles."],
  "learn.p4-bld.step1": [
    "Ý tưởng: mỗi loại mảnh (wing, góc, tâm) có một mảnh đệm (buffer) cố định. Mảnh đang ở buffer thuộc về một ô nào đó; mảnh ở ô đó lại thuộc về ô kế tiếp… Dãy ô này là phần cần ghi nhớ.",
    "The idea: each piece type (wings, corners, centres) has a fixed buffer. The piece in the buffer belongs somewhere; the piece there belongs somewhere else… that chain of positions is what you memorise.",
  ],
  "learn.p4-bld.step2": [
    "Mỗi hai ô trong dãy là một 3-cycle: buffer → ô thứ nhất → ô thứ hai. Công thức là commutator đã học ở Reduction, bọc bởi chuỗi chuẩn bị đưa hai ô cần đổi về đúng vị trí của công thức.",
    "Every two positions in the chain make one 3-cycle: buffer → first → second. The formula is a commutator from Reduction, wrapped in a setup that brings the two positions to where the formula works.",
  ],
  "learn.p4-bld.step3": [
    "Thứ tự: sửa parity trước (nếu cần), rồi wing, rồi góc (cuối cùng là xoắn góc), rồi tâm. Bốn mảnh tâm cùng màu giống hệt nhau, nên chọn cách gán đích sao cho số lần đổi chẵn.",
    "Order: fix parity first (if needed), then wings, then corners (finally the corner twists), then centres. The four centres of one colour look identical, so assign targets so that the number of swaps is even.",
  ],
  "learn.p4-bld.step4": [
    "Khi một chu trình khép lại mà vẫn còn mảnh sai chỗ, chọn một mảnh chưa giải làm điểm ngắt chu trình và tiếp tục. Ngắt chu trình là chuyện bình thường, không phải lỗi.",
    "When a cycle closes but pieces are still wrong, pick any unsolved piece as a cycle break and carry on. Breaking a cycle is normal, not a mistake.",
  ],
  "learn.p4-bld.step5": [
    "Parity: nếu số hoán vị góc lẻ, hoặc số hoán vị wing lẻ, một 3-cycle không đủ. Khi cả hai cùng lẻ thì dùng alg parity (đổi hai góc và ba cặp wing); khi chỉ wing lẻ thì xoay một lớp trong 2R. Làm trước, rồi mới ghi nhớ.",
    "Parity: when the corner permutation is odd, or the wing permutation is odd, 3-cycles are not enough. If both are odd use the parity algorithm (swaps two corners and three pairs of wings); if only the wings are odd turn an inner 2R layer. Do that first, then memorise.",
  ],
  "learn.p4-bld.step6": [
    "Mở lời giải mẫu: mỗi giai đoạn có một dòng Ghi nhớ liệt kê các cặp ô theo thứ tự thực hiện. Tập đọc dòng đó rồi nhắm mắt làm lại từng 3-cycle.",
    "Open the sample solution: every stage has a Memo line listing the pairs of positions in execution order. Practise reading that line, then redo each 3-cycle with your eyes closed.",
  ],
  "learn.alg.bldParity": ["Đổi hai góc và ba cặp wing; dùng khi số hoán vị góc và số hoán vị wing đều lẻ.", "Swaps two corners and three pairs of wings; use it when both the corner and the wing permutation are odd."],
  "learn.p4-parity-review.title": ["Luyện parity", "Drill parity"],
  "learn.p4-parity-review.summary": ["Học thuộc các công thức OLL parity và PLL parity trong trang Ôn tập.", "Memorise the OLL parity and PLL parity algorithms in the Review page."],
  "learn.p4-parity-review.step1": [
    "Mở trang Ôn tập, loại 4×4, để xem các công thức OLL parity và PLL parity cùng khối 3D.",
    "Open the Review page, 4×4 lane, to see the OLL parity and PLL parity algorithms with a 3D cube.",
  ],
  "learn.p4-parity-review.step2": [
    "Mỗi công thức parity cần luyện cho tay quen, vì mỗi loại parity xuất hiện trong khoảng một nửa số lượt giải, nên phần lớn lượt giải có ít nhất một loại.",
    "Drill each parity algorithm until your hands know it: each kind turns up in roughly half of your solves, so most solves have at least one.",
  ],
  "learn.p4-parity-review.step3": [
    "Đặt mục tiêu: chạy công thức parity dưới 10 giây không dừng giữa chừng.",
    "Set a goal: run a parity algorithm in under 10 seconds without stopping.",
  ],
  "learn.p4-speed.title": ["Tăng tốc", "Building speed"],
  "learn.p4-speed.summary": ["Ghi lượt giải 4×4 ở Bấm giờ và theo dõi Ao5.", "Log 4×4 solves in the Timer and watch your Ao5."],
  "learn.p4-speed.step1": [
    "Chọn nội dung thi đấu 4×4 trong Bấm giờ và ghi lại các lượt giải để mốc qua chặng tự cập nhật.",
    "Choose the 4×4 event in the Timer and log your solves so the stage goal updates by itself.",
  ],
  "learn.p4-speed.step2": [
    "Ghép tâm nhanh: đừng nhìn quá lâu, hãy xoay khối để tìm mảnh thay vì nhìn từng mảnh.",
    "Build centres quickly: do not stare, turn the cube to find pieces instead of studying each one.",
  ],
  "learn.p4-speed.step3": [
    "Tối ưu bước ghép cạnh: nhìn trước hai cặp tiếp theo khi đang ghép cặp hiện tại.",
    "Optimise edge pairing: look ahead to the next two pairs while pairing the current one.",
  ],
  "learn.p4-speed.step4": [
    "Mục tiêu Ao5 dưới 2 phút. Sau đó mới cân nhắc học thêm các phương pháp nâng cao.",
    "Aim for an Ao5 under 2 minutes. Only then consider learning the advanced methods.",
  ],
};
