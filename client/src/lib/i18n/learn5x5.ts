import type { Dictionary } from "./index";

/** Lộ trình học 5×5 (trang Giải Rubik, tab Lộ trình). Bài học: `learn.p5-*.title|summary|step<N>`, chặng: `learn.stage.555.<n>.*`. */
export const learnFiveWords: Dictionary = {
  "learn.track.555": [
    "5×5",
    "5×5",
  ],
  "learn.path.title.555": [
    "Học giải Rubik 5×5 từ con số 0",
    "Learn the 5×5 from zero",
  ],
  "learn.path.subtitle.555": [
    "Ba chặng: làm quen, phương pháp Reduction (tâm X và T, ghép cạnh, giải như 3×3, parity), rồi Yau, Hoya và BLD. Nên giải được 3×3 và 4×4 trước.",
    "Three stages: basics, the Reduction method (X and T centres, edge pairing, 3×3 stage, parity), then Yau, Hoya and BLD. Be able to solve the 3×3 and 4×4 first.",
  ],
  "learn.stage.555.0.title": [
    "Làm quen 5×5",
    "Getting started with the 5×5",
  ],
  "learn.stage.555.0.summary": [
    "5×5 có tâm cố định như 3×3 nhưng mỗi cạnh gồm ba mảnh và mỗi mặt có chín mảnh tâm. Đọc được ký hiệu lớp trong và lớp rộng.",
    "The 5×5 has fixed centres like the 3×3, but each edge is three pieces and each face has nine centre pieces. Learn to read inner-layer and wide-move notation.",
  ],
  "learn.stage.555.1.title": [
    "Phương pháp Reduction",
    "Reduction method",
  ],
  "learn.stage.555.1.summary": [
    "Ghép tâm X và T, ghép cạnh quanh cạnh giữa, giải như 3×3 rồi xử lý parity. Mục tiêu giải được dưới 15 phút.",
    "Build the X and T centres, pair the edges around the midges, solve it like a 3×3, then fix parity. Goal: under 15 minutes.",
  ],
  "learn.stage.555.2.title": [
    "Nâng cao",
    "Advanced",
  ],
  "learn.stage.555.2.summary": [
    "Yau, Hoya, BLD, luyện L2E và tăng tốc. Mục tiêu Ao5 dưới 4 phút.",
    "Yau, Hoya, BLD, L2E drills and speed. Goal: Ao5 under 4 minutes.",
  ],
  "learn.milestone.fiveBasic": [
    "3 lượt giải 5×5 liên tiếp dưới 15 phút (ở Bấm giờ)",
    "3 consecutive 5×5 solves under 15 minutes (in the Timer)",
  ],
  "learn.milestone.fiveSpeed": [
    "Ao5 5×5 dưới 4 phút (ở Bấm giờ)",
    "5×5 average of 5 under 4 minutes (in the Timer)",
  ],
  "learn.action.solveFive": [
    "Xem lời giải 5×5 mẫu",
    "See a sample 5×5 solution",
  ],
  "learn.action.solveYauFive": [
    "Xem lời giải Yau 5×5 mẫu",
    "See a sample 5×5 Yau solution",
  ],
  "learn.action.solveHoyaFive": [
    "Xem lời giải Hoya 5×5 mẫu",
    "See a sample 5×5 Hoya solution",
  ],
  "learn.action.solveBldFive": [
    "Xem lời giải BLD 5×5 mẫu",
    "See a sample 5×5 BLD solution",
  ],
  "learn.alg.wide3": [
    "Xoay ba tầng ngoài cùng của mặt đó cùng lúc",
    "Turns the three outer layers of that face together",
  ],
  "learn.alg.xCenterCycle": [
    "Đổi vòng ba tâm X (mảnh tâm ở góc của ô 3×3 tâm), không đổi tâm nào khác",
    "Cycles three X-centres (the diagonal centre pieces) and leaves every other centre alone",
  ],
  "learn.alg.tCenterCycle": [
    "Đổi vòng ba tâm T (mảnh tâm ở giữa cạnh của ô 3×3 tâm), không đổi tâm nào khác",
    "Cycles three T-centres (the edge-adjacent centre pieces) and leaves every other centre alone",
  ],
  "learn.alg.midgeCycle": [
    "Đổi vòng ba cạnh giữa (mảnh ở giữa mỗi cạnh), không đổi gì khác",
    "Cycles three midges (the middle piece of each edge) and changes nothing else",
  ],
  "learn.alg.fiveParity": [
    "Parity cạnh 5×5: đổi chỗ hai góc, hai cạnh giữa và sáu wing. Dùng khi chỉ còn hai cạnh cuối lệch wing",
    "5×5 edge parity: swaps two corners, two midges and six wings. Use it when only the last two edges have mismatched wings",
  ],
  "learn.p5-intro.title": [
    "5×5 khác 4×4 chỗ nào",
    "How the 5×5 differs from the 4×4",
  ],
  "learn.p5-intro.summary": [
    "Tâm cố định trở lại, mỗi cạnh có ba mảnh.",
    "Fixed centres are back, and each edge has three pieces.",
  ],
  "learn.p5-intro.step1": [
    "5×5 có 8 góc, 12 cạnh giữa, 24 wing (hai wing mỗi cạnh) và 54 mảnh tâm: mỗi mặt có một tâm cố định ở giữa cộng tám mảnh tâm di động.",
    "The 5×5 has 8 corners, 12 midges, 24 wings (two per edge) and 54 centre pieces: every face has one fixed centre plus eight movable centre pieces.",
  ],
  "learn.p5-intro.step2": [
    "Khác 4×4: tâm giữa của mỗi mặt không đổi chỗ, nên màu mặt được biết ngay từ đầu. Không cần ghép hai tâm xem chúng thuộc màu nào.",
    "Unlike the 4×4, the middle centre of each face never moves, so the face colours are known from the start. No need to guess which colour a centre belongs to.",
  ],
  "learn.p5-intro.step3": [
    "Giải bằng Reduction: ghép tâm (X và T), ghép mỗi cạnh thành ba mảnh khớp màu quanh cạnh giữa, rồi coi khối như 3×3.",
    "Solve by Reduction: build the centres (X and T), join each edge into a matching three pieces around its midge, then treat the cube as a 3×3.",
  ],
  "learn.p5-intro.step4": [
    "Mở lời giải mẫu để xem một lời giải 5×5 đầy đủ chia theo giai đoạn. Các bài sau giải thích từng giai đoạn.",
    "Open the sample solution to see a complete 5×5 solve split into stages. The next lessons explain each stage.",
  ],
  "learn.p5-notation.title": [
    "Ký hiệu lớp trong và lớp rộng 5×5",
    "5×5 inner-layer and wide-move notation",
  ],
  "learn.p5-notation.summary": [
    "Rw, 2R, 3R, 3Rw.",
    "Rw, 2R, 3R, 3Rw.",
  ],
  "learn.p5-notation.step1": [
    "R, U, F... vẫn là tầng ngoài cùng của mặt đó, như 3×3 và 4×4.",
    "R, U, F... are still the outer layer of that face, as on the 3×3 and 4×4.",
  ],
  "learn.p5-notation.step2": [
    "Rw xoay hai tầng ngoài cùng của mặt R cùng lúc. 3Rw xoay ba tầng ngoài cùng, nghĩa là tất cả trừ hai tầng bên mặt L.",
    "Rw turns the two outer layers of the R side together. 3Rw turns the three outer layers, that is everything except the two layers on the L side.",
  ],
  "learn.p5-notation.step3": [
    "2R là tầng thứ hai tính từ R (một tầng), 3R là tầng giữa, 4R là tầng thứ hai tính từ L. Tầng giữa 3R là tầng mang cạnh giữa.",
    "2R is the second layer from R (a single layer), 3R is the middle layer and 4R is the second layer from L. The middle layer 3R carries the midges.",
  ],
  "learn.p5-notation.step4": [
    "Số 2 sau cùng là nửa vòng, dấu ' là ngược chiều: 3R2, Rw', 3Uw2. Thử từng nước ở khối 3D bên dưới.",
    "A trailing 2 is a half turn and ' is anticlockwise: 3R2, Rw', 3Uw2. Try each move on the 3D cube below.",
  ],
  "learn.p5-centers.title": [
    "Bước 1: ghép tâm X và T",
    "Step 1: build the X and T centres",
  ],
  "learn.p5-centers.summary": [
    "Mỗi mặt cần tám mảnh tâm cùng màu với tâm giữa.",
    "Every face needs eight centre pieces matching its middle centre.",
  ],
  "learn.p5-centers.step1": [
    "Tám mảnh tâm di động của mỗi mặt chia làm hai loại: bốn mảnh X ở các góc của ô 3×3 tâm và bốn mảnh T ở giữa bốn cạnh của ô đó. Hai loại không bao giờ đổi chỗ cho nhau.",
    "The eight movable centre pieces of each face split into two kinds: four X pieces at the corners of the centre 3×3 area and four T pieces at the middle of its four edges. The two kinds never swap with each other.",
  ],
  "learn.p5-centers.step2": [
    "Ghép tâm X và tâm T riêng với nhau. Tâm giữa cố định cho biết màu mà mỗi mặt phải có, nên có thể bắt đầu từ mặt nào cũng được.",
    "Build X-centres and T-centres separately. The fixed middle centre tells you the colour every face must have, so you can start on any face.",
  ],
  "learn.p5-centers.step3": [
    "Dùng công thức 3-cycle cho từng loại: mỗi lần đưa ba mảnh sai về đúng chỗ. Chọn công thức tâm X hoặc T tùy loại mảnh đang xử lý.",
    "Use a 3-cycle for each kind: it moves three wrong pieces into place at a time. Pick the X or T algorithm depending on the kind of piece.",
  ],
  "learn.p5-centers.step4": [
    "Ghép ba mặt đầu bằng trực giác, các mặt còn lại cần 3-cycle. Mở lời giải mẫu để xem giai đoạn Ghép tâm.",
    "Build the first three faces by intuition; the remaining faces need 3-cycles. Open the sample solution to see the centre-building stage.",
  ],
  "learn.p5-edges.title": [
    "Bước 2: ghép cạnh",
    "Step 2: pair the edges",
  ],
  "learn.p5-edges.summary": [
    "Đưa ba mảnh của mỗi cạnh về cùng màu quanh cạnh giữa.",
    "Bring the three pieces of every edge into matching colours around the midge.",
  ],
  "learn.p5-edges.step1": [
    "Mỗi cạnh gồm ba mảnh thẳng hàng: cạnh giữa ở giữa và hai wing hai bên. Mục tiêu là hai wing khớp màu với cạnh giữa, tạo thành một cạnh như 3×3.",
    "Each edge is three pieces in a row: the midge in the middle and a wing on each side. The goal is for both wings to match the midge, making one edge like on the 3×3.",
  ],
  "learn.p5-edges.step2": [
    "Cạnh giữa không đổi chỗ so với tâm (như cạnh 3×3), nên chỉ cần ghép hai wing vào đúng cạnh giữa. Có thể ghép từng cạnh bằng công thức wing 3-cycle.",
    "Midges keep their place relative to the centres (like 3×3 edges), so you only need to bring the two wings to the right midge. Pair edge by edge with the wing 3-cycle.",
  ],
  "learn.p5-edges.step3": [
    "Công thức cạnh giữa 3-cycle đổi vòng ba cạnh giữa, hữu ích khi cần sửa cạnh giữa hoặc BLD. Trong Reduction bạn ít khi cần đến.",
    "The midge 3-cycle cycles three midges. It helps when fixing midges or in BLD; Reduction rarely needs it.",
  ],
  "learn.p5-edges.step4": [
    "Ghép hết 12 cạnh thì khối đã thành một 3×3 hợp lệ. Hai cạnh cuối là chỗ khó nhất, vì có thể cần công thức parity.",
    "When all 12 edges are paired the cube is a valid 3×3. The last two edges are the hardest because they may need the parity algorithm.",
  ],
  "learn.p5-three.title": [
    "Bước 3: giải như 3×3",
    "Step 3: solve it like a 3×3",
  ],
  "learn.p5-three.summary": [
    "Chỉ xoay các tầng ngoài, dùng phương pháp 3×3 bạn đã biết.",
    "Turn only the outer layers and use the 3×3 method you already know.",
  ],
  "learn.p5-three.step1": [
    "Sau khi ghép tâm và cạnh, chỉ xoay các tầng ngoài cùng R, U, F, L, D, B và dùng phương pháp 3×3 bạn đã biết: CFOP hoặc bất kỳ phương pháp nào.",
    "After the centres and edges are done, turn only the outer layers R, U, F, L, D, B and use the 3×3 method you already know: CFOP or any other.",
  ],
  "learn.p5-three.step2": [
    "Chỉ cần tránh xoay các tầng trong. Các nước như M trên 3×3 phải xoay cả ba tầng trong của 5×5 (2R, 3R, 4R) nên khó nhớ; hãy dùng công thức không có nước M.",
    "Just avoid turning the inner layers. Moves like M on the 3×3 would turn all three inner layers of the 5×5 (2R, 3R, 4R), so prefer algorithms without M slice moves.",
  ],
  "learn.p5-three.step3": [
    "Mở lời giải mẫu: giai đoạn cuối của lời giải là Cross, F2L, OLL và PLL của 3×3.",
    "Open the sample solution: the last stages are the 3×3 cross, F2L, OLL and PLL.",
  ],
  "learn.p5-parity.title": [
    "Parity 5×5",
    "5×5 parity",
  ],
  "learn.p5-parity.summary": [
    "Hai cạnh cuối lệch wing.",
    "The last two edges with mismatched wings.",
  ],
  "learn.p5-parity.step1": [
    "5×5 chỉ có một loại parity, giống OLL parity của 4×4: một cạnh đã ghép xong bị lật. Không có PLL parity vì cạnh giữa cố định so với tâm nên hoán vị cạnh luôn khớp với hoán vị góc.",
    "The 5×5 has only one kind of parity, like the 4×4's OLL parity: one paired edge ends up flipped. There is no PLL parity because the midges are fixed relative to the centres, so the edge permutation always matches the corner permutation.",
  ],
  "learn.p5-parity.step2": [
    "Khi ghép cạnh theo cách thông thường, parity này xuất hiện trong khoảng một nửa số lượt giải. Nó lộ ra khi hai wing của một cạnh bị hoán đổi lúc ghép cạnh cuối, hoặc là một cạnh lật ở bước OLL của 3×3.",
    "With the usual edge pairing this parity turns up in roughly half of your solves. It shows when the two wings of one edge are swapped during the last pairings, or as a single flipped edge at the 3×3 OLL step.",
  ],
  "learn.p5-parity.step3": [
    "Công thức parity cạnh 5×5 đổi chỗ hai góc, hai cạnh giữa và sáu wing; sau khi chạy xong, ghép lại các cạnh bị ảnh hưởng. Thử trên khối 3D bên dưới.",
    "The 5×5 edge parity algorithm swaps two corners, two midges and six wings; after running it, re-pair the edges it disturbed. Try it on the 3D cube below.",
  ],
  "learn.p5-parity.step4": [
    "Luyện công thức này cho tay quen. Trong trang Ôn tập, loại 5×5 L2E có các trường hợp hai cạnh cuối để luyện thêm.",
    "Drill it until your hands know it. The Review page's 5×5 L2E lane has last-two-edges cases for more practice.",
  ],
  "learn.p5-advanced.title": [
    "Các hướng nâng cao",
    "Advanced directions",
  ],
  "learn.p5-advanced.summary": [
    "Yau, Hoya và BLD.",
    "Yau, Hoya and BLD.",
  ],
  "learn.p5-advanced.step1": [
    "Reduction làm đủ tâm và cạnh rồi mới giải như 3×3. Yau và Hoya xen kẽ bước tâm với Cross để dùng Cross sớm và tiết kiệm nước.",
    "Reduction builds every centre and edge before solving like a 3×3. Yau and Hoya interleave centres with the cross so the cross comes early and saves moves.",
  ],
  "learn.p5-advanced.step2": [
    "Học Yau trước vì dễ nhớ nhất: hai tâm đối diện, ba cạnh Cross, bốn tâm còn lại, cạnh Cross cuối, rồi ghép tám cạnh.",
    "Learn Yau first because it is the easiest to remember: two opposite centres, three cross edges, the other four centres, the last cross edge, then the remaining eight edges.",
  ],
  "learn.p5-advanced.step3": [
    "Hoya ghép bốn tâm trước, làm bốn cạnh Cross, rồi hai tâm cuối. Thử cả hai trên cùng một scramble để chọn cách hợp tay.",
    "Hoya builds four centres first, the four cross edges, then the last two centres. Try both on the same scramble and keep the one that suits you.",
  ],
  "learn.p5-advanced.step4": [
    "BLD 5×5 dùng các 3-cycle cho wing, góc, cạnh giữa và tâm; bài sau giải thích.",
    "BLD 5×5 uses 3-cycles for wings, corners, midges and centres; a later lesson explains it.",
  ],
  "learn.p5-yau.title": [
    "Phương pháp Yau 5×5",
    "The 5×5 Yau method",
  ],
  "learn.p5-yau.summary": [
    "Làm Cross sớm, ghép tâm xen kẽ, rồi giải 3×3 bằng CFOP.",
    "Build the cross early, interleave the centres, then finish the 3×3 with CFOP.",
  ],
  "learn.p5-yau.step1": [
    "Bước 1: ghép hai tâm đối diện (ví dụ trắng ở dưới, vàng ở trên): cả tâm X và tâm T của hai mặt đó.",
    "Step 1: build two opposite centres (for example white below and yellow above): both the X and T centres of those two faces.",
  ],
  "learn.p5-yau.step2": [
    "Bước 2: ghép ba cạnh Cross đầu tiên ở tầng dưới: cạnh giữa đúng chỗ, đúng hướng và hai wing khớp. Chưa làm cạnh thứ tư.",
    "Step 2: pair the first three cross edges on the bottom layer: midge in place and oriented, and both wings matching. Leave the fourth for later.",
  ],
  "learn.p5-yau.step3": [
    "Bước 3: ghép bốn mặt còn lại mà không phá hai tâm và ba cạnh đã làm, rồi hoàn thành cạnh Cross thứ tư.",
    "Step 3: build the other four faces without breaking the two centres and three edges you have, then finish the fourth cross edge.",
  ],
  "learn.p5-yau.step4": [
    "Bước 4: ghép tám cạnh còn lại bằng wing 3-cycle, giữ nguyên bốn cạnh Cross. Nếu gặp parity, sửa bằng công thức parity như thường.",
    "Step 4: pair the remaining eight edges with wing 3-cycles while keeping the four cross edges. Fix any parity with the parity algorithm as usual.",
  ],
  "learn.p5-yau.step5": [
    "Bước 5: Cross đã có sẵn, chỉ còn F2L, OLL và PLL. Mở lời giải mẫu để xem từng giai đoạn được tách ra thế nào.",
    "Step 5: the cross is done, so only F2L, OLL and PLL remain. Open the sample solution to see how each stage is separated.",
  ],
  "learn.p5-hoya.title": [
    "Phương pháp Hoya 5×5",
    "The 5×5 Hoya method",
  ],
  "learn.p5-hoya.summary": [
    "Ghép bốn mặt trước, làm Cross rồi mới ghép hai mặt cuối.",
    "Build four faces first, make the cross, then the last two faces.",
  ],
  "learn.p5-hoya.step1": [
    "Bước 1: ghép bốn mặt R, L, D và B (tâm X và T của chúng). Hai mặt U và F để lại sau.",
    "Step 1: build the four faces R, L, D and B (their X and T centres). Leave U and F for later.",
  ],
  "learn.p5-hoya.step2": [
    "Bước 2: ghép cả bốn cạnh Cross ở tầng dưới. Vì hai mặt cuối chưa xong nên có nhiều chỗ trống để thao tác.",
    "Step 2: pair all four cross edges on the bottom layer. The last two faces are not done yet, so there is plenty of room to work.",
  ],
  "learn.p5-hoya.step3": [
    "Bước 3: ghép hai mặt U và F bằng các 3-cycle tâm không đụng đến Cross và bốn mặt đã xong.",
    "Step 3: build the U and F faces with centre 3-cycles that leave the cross and the four finished faces alone.",
  ],
  "learn.p5-hoya.step4": [
    "Bước 4: ghép tám cạnh còn lại bằng wing 3-cycle, giữ nguyên Cross, rồi sửa parity nếu có.",
    "Step 4: pair the remaining eight edges with wing 3-cycles while keeping the cross, then fix parity if it shows up.",
  ],
  "learn.p5-hoya.step5": [
    "Bước 5: giải F2L, OLL và PLL như 3×3. Hãy so sánh với Yau trên cùng một scramble.",
    "Step 5: solve F2L, OLL and PLL like a 3×3. Compare it with Yau on the same scramble.",
  ],
  "learn.p5-bld.title": [
    "5×5 BLD",
    "5×5 BLD",
  ],
  "learn.p5-bld.summary": [
    "Ghi nhớ wing, góc, cạnh giữa, tâm X và tâm T rồi giải bằng các 3-cycle.",
    "Memorise wings, corners, midges, X-centres and T-centres, then solve with 3-cycles.",
  ],
  "learn.p5-bld.step1": [
    "Ý tưởng như 4×4: mỗi loại mảnh có một mảnh đệm (buffer) cố định. Dãy các ô mà mảnh ở buffer và các mảnh kế tiếp phải đến là phần cần ghi nhớ.",
    "The idea is the same as the 4×4: each piece type has a fixed buffer. The chain of positions that the buffer piece and the following pieces must go to is what you memorise.",
  ],
  "learn.p5-bld.step2": [
    "5×5 có năm loại mảnh: wing, góc, cạnh giữa, tâm X và tâm T. Wing và tâm X, T đều ở các vị trí riêng, nên mỗi loại có dãy ghi nhớ riêng.",
    "The 5×5 has five piece types: wings, corners, midges, X-centres and T-centres. Each has its own positions, so each has its own memo chain.",
  ],
  "learn.p5-bld.step3": [
    "Mỗi hai ô trong dãy là một 3-cycle: buffer → ô thứ nhất → ô thứ hai, bằng commutator bọc bởi chuỗi chuẩn bị. Cạnh giữa và góc cũng cần sửa lật và xoắn bằng cặp 3-cycle.",
    "Every two positions in the chain make one 3-cycle: buffer → first → second, by a commutator wrapped in a setup. Midges and corners also need their flips and twists fixed with a pair of 3-cycles.",
  ],
  "learn.p5-bld.step4": [
    "Thứ tự: parity trước (nếu cần), rồi wing, cạnh giữa và lật cạnh, góc và xoắn góc, tâm X rồi tâm T. Bốn mảnh tâm cùng màu giống hệt nhau, nên chọn cách gán đích sao cho số lần đổi chẵn.",
    "Order: parity first (if needed), then wings, midges and their flips, corners and their twists, X-centres then T-centres. The centre pieces of one colour look identical, so assign targets so that the number of swaps is even.",
  ],
  "learn.p5-bld.step5": [
    "Khi một chu trình khép lại mà vẫn còn mảnh sai chỗ, chọn một mảnh chưa giải làm điểm ngắt chu trình và tiếp tục. Ngắt chu trình là bình thường.",
    "When a cycle closes but pieces are still wrong, pick any unsolved piece as a cycle break and carry on. Breaking a cycle is normal.",
  ],
  "learn.p5-bld.step6": [
    "Mở lời giải mẫu: mỗi giai đoạn có một dòng Ghi nhớ liệt kê các cặp ô theo thứ tự thực hiện. Tập đọc dòng đó rồi nhắm mắt làm lại từng 3-cycle.",
    "Open the sample solution: every stage has a Memo line listing the pairs of positions in execution order. Practise reading that line, then redo each 3-cycle with your eyes closed.",
  ],
  "learn.p5-review.title": [
    "Luyện L2E",
    "Drill L2E",
  ],
  "learn.p5-review.summary": [
    "Học các trường hợp hai cạnh cuối trong trang Ôn tập.",
    "Learn the last-two-edges cases in the Review page.",
  ],
  "learn.p5-review.step1": [
    "Mở trang Ôn tập, loại 5×5 L2E, để xem các trường hợp hai cạnh cuối cùng với sơ đồ 2D.",
    "Open the Review page, 5×5 L2E lane, to see the last-two-edges cases with 2D diagrams.",
  ],
  "learn.p5-review.step2": [
    "Mỗi trường hợp có công thức riêng; luyện cho tay quen vì hai cạnh cuối là chỗ chậm nhất khi ghép cạnh.",
    "Each case has its own algorithm; drill them until your hands know them, because the last two edges are the slowest part of edge pairing.",
  ],
  "learn.p5-review.step3": [
    "Đặt mục tiêu: nhận ra trường hợp và chạy công thức không dừng giữa chừng.",
    "Set a goal: recognise the case and run the algorithm without stopping.",
  ],
  "learn.p5-speed.title": [
    "Tăng tốc",
    "Building speed",
  ],
  "learn.p5-speed.summary": [
    "Ghi lượt giải 5×5 ở Bấm giờ và theo dõi Ao5.",
    "Log 5×5 solves in the Timer and watch your Ao5.",
  ],
  "learn.p5-speed.step1": [
    "Chọn nội dung thi đấu 5×5 trong Bấm giờ và ghi lại các lượt giải để mốc qua chặng tự cập nhật.",
    "Choose the 5×5 event in the Timer and log your solves so the stage goal updates by itself.",
  ],
  "learn.p5-speed.step2": [
    "Ghép tâm nhanh: xoay khối để tìm mảnh thay vì nhìn từng mảnh, ghép ba mặt đầu bằng trực giác.",
    "Build centres quickly: turn the cube to find pieces instead of studying each one, and build the first three faces by intuition.",
  ],
  "learn.p5-speed.step3": [
    "Ghép cạnh: nhìn trước các cặp tiếp theo khi đang ghép cặp hiện tại, giữ hai cạnh cuối cho công thức L2E.",
    "Pair edges: look ahead to the next pairs while pairing the current one, and save the last two edges for the L2E algorithms.",
  ],
  "learn.p5-speed.step4": [
    "Mục tiêu Ao5 dưới 4 phút. Khi đó thử Yau hoặc Hoya để bớt nước.",
    "Aim for an Ao5 under 4 minutes. Then try Yau or Hoya to save moves.",
  ],
};
