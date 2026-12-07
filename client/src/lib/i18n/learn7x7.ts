import type { Dictionary } from "./index";

/** Lộ trình học 7×7 (trang Giải Rubik, tab Lộ trình). Bài học: `learn.p7-*.title|summary|step<N>`, chặng: `learn.stage.777.<n>.*`. */
export const learnSevenWords: Dictionary = {
  "learn.track.777": [
    "7×7",
    "7×7",
  ],
  "learn.path.title.777": [
    "Học giải Rubik 7×7 từ con số 0",
    "Learn the 7×7 from zero",
  ],
  "learn.path.subtitle.777": [
    "Ba chặng: làm quen, phương pháp Reduction cho khối lẻ lớn (ghép tâm, ghép cạnh quanh cạnh giữa, giải như 3×3, parity cạnh), rồi Yau, Hoya và giải bịt mắt. Nên giải được 5×5 và 6×6 trước.",
    "Three stages: basics, the Reduction method for a big odd cube (centres, edges around the midge, 3×3 stage, edge parity), then Yau, Hoya and blindfolded solving. Be able to solve the 5×5 and 6×6 first.",
  ],
  "learn.stage.777.0.title": [
    "Làm quen 7×7",
    "Getting started with the 7×7",
  ],
  "learn.stage.777.0.summary": [
    "7×7 có tâm cố định và cạnh giữa như 5×5, mỗi cạnh gồm năm mảnh và mỗi mặt có 25 mảnh tâm. Đọc được ký hiệu lớp trong và lớp rộng.",
    "The 7×7 has fixed centres and midges like the 5×5, each edge is five pieces and each face has 25 centre pieces. Learn to read inner-layer and wide-move notation.",
  ],
  "learn.stage.777.1.title": [
    "Phương pháp Reduction",
    "Reduction method",
  ],
  "learn.stage.777.1.summary": [
    "Ghép tâm, ghép năm mảnh của mỗi cạnh, giải như 3×3 rồi xử lý parity cạnh. Mục tiêu giải được dưới 35 phút.",
    "Build the centres, join the five pieces of every edge, solve it like a 3×3, then fix edge parity. Goal: under 35 minutes.",
  ],
  "learn.stage.777.2.title": [
    "Nâng cao",
    "Advanced",
  ],
  "learn.stage.777.2.summary": [
    "Yau, Hoya, giải bịt mắt và tăng tốc. Mục tiêu Ao5 dưới 10 phút.",
    "Yau, Hoya, blindfolded solving and speed. Goal: Ao5 under 10 minutes.",
  ],
  "learn.milestone.sevenBasic": [
    "3 lần giải 7×7 liên tiếp dưới 35 phút (ở Bấm giờ)",
    "3 consecutive 7×7 solves under 35 minutes (in the Timer)",
  ],
  "learn.milestone.sevenSpeed": [
    "Ao5 7×7 dưới 10 phút (ở Bấm giờ)",
    "7×7 average of 5 under 10 minutes (in the Timer)",
  ],
  "learn.action.solveSeven": [
    "Xem lời giải 7×7 mẫu",
    "See a sample 7×7 solution",
  ],
  "learn.action.solveYauSeven": [
    "Xem lời giải Yau 7×7 mẫu",
    "See a sample 7×7 Yau solution",
  ],
  "learn.action.solveHoyaSeven": [
    "Xem lời giải Hoya 7×7 mẫu",
    "See a sample 7×7 Hoya solution",
  ],
  "learn.action.solveBldSeven": [
    "Xem lời giải BLD 7×7 mẫu",
    "See a sample 7×7 BLD solution",
  ],
  "learn.alg.sevenInner3": [
    "Chỉ xoay tầng thứ ba tính từ mặt đó",
    "Turns only the third layer from that face",
  ],
  "learn.alg.sevenMiddle": [
    "Chỉ xoay tầng chính giữa (tầng thứ tư), giống nước M của 3×3 nhưng theo chiều R",
    "Turns only the middle layer (the fourth), like the 3×3 M slice but in the R direction",
  ],
  "learn.alg.sevenXOuter": [
    "Đổi vòng ba tâm X ngoài (mảnh ở góc của ô tâm 5×5), không đổi gì khác",
    "Cycles three outer X-centres (the corner pieces of the 5×5 centre block) and changes nothing else",
  ],
  "learn.alg.sevenXInner": [
    "Đổi vòng ba tâm X trong (mảnh chéo sát tâm cố định), không đổi gì khác",
    "Cycles three inner X-centres (the pieces diagonal to the fixed centre) and changes nothing else",
  ],
  "learn.alg.sevenOblique": [
    "Đổi vòng ba mảnh tâm xiên (oblique), loại mảnh chỉ có trên 6×6 trở lên. Mảnh cùng màu giống hệt nhau nên có khi chỉ thấy hai ô đổi màu",
    "Cycles three oblique centre pieces, a kind that exists from the 6×6 up. Pieces of one colour look the same, so sometimes only two stickers change",
  ],
  "learn.alg.sevenTCenter": [
    "Đổi vòng ba tâm T ngoài (mảnh giữa cạnh của ô tâm 5×5)",
    "Cycles three outer T-centres (the edge-middle pieces of the 5×5 centre block)",
  ],
  "learn.alg.sevenWingOuter": [
    "Đổi vòng ba wing ngoài (sát góc), giữ nguyên tâm, cạnh giữa và các wing khác",
    "Cycles three outer wings (next to the corners) and keeps the centres, the midges and the other wings",
  ],
  "learn.alg.sevenWingInner": [
    "Đổi vòng ba wing trong (sát cạnh giữa), giữ nguyên tâm, cạnh giữa và các wing khác",
    "Cycles three inner wings (next to the midge) and keeps the centres, the midges and the other wings",
  ],
  "learn.alg.sevenMidgeCycle": [
    "Đổi vòng ba cạnh giữa ở tầng giữa, như M' U2 M U2 trên 3×3",
    "Cycles three midges on the middle layer, like M' U2 M U2 on the 3×3",
  ],
  "learn.alg.sevenParityOuter": [
    "Parity cạnh 7×7: đổi chỗ hai wing ngoài của cùng một cạnh khi hai cạnh cuối không ghép được. Không đụng tới mảnh nào khác",
    "7×7 edge parity: swaps the two outer wings of one edge when the last two edges will not pair. Touches nothing else",
  ],
  "learn.alg.sevenParityInner": [
    "Như trên nhưng cho hai wing trong (lớp 3R, 3L)",
    "Same idea for the two inner wings (the 3R, 3L layers)",
  ],
  "learn.p7-intro.title": [
    "7×7 khác 5×5 chỗ nào",
    "How the 7×7 differs from the 5×5",
  ],
  "learn.p7-intro.summary": [
    "Vẫn có tâm cố định và cạnh giữa, nhưng nhiều loại mảnh hơn.",
    "Fixed centres and midges are back, with more kinds of pieces.",
  ],
  "learn.p7-intro.step1": [
    "7×7 có 8 góc, 12 cạnh giữa, 24 wing ngoài, 24 wing trong (năm mảnh mỗi cạnh), 6 tâm cố định và 144 mảnh tâm di động chia thành sáu loại.",
    "The 7×7 has 8 corners, 12 midges, 24 outer wings, 24 inner wings (five pieces per edge), 6 fixed centres and 144 movable centre pieces split into six kinds.",
  ],
  "learn.p7-intro.step2": [
    "Giống 5×5: tâm cố định quyết định màu mỗi mặt, cạnh giữa làm mốc để ghép cạnh. Giống 6×6: có hai loại wing và các mảnh tâm xiên (oblique).",
    "Like the 5×5, the fixed centres set each face colour and the midges anchor the edges. Like the 6×6, there are two wing types and oblique centre pieces.",
  ],
  "learn.p7-intro.step3": [
    "Giải bằng Reduction: ghép tâm, ghép mỗi cạnh thành năm mảnh khớp màu, rồi coi khối như 3×3 và xử lý parity cạnh.",
    "Solve by Reduction: build the centres, join each edge into five matching pieces, then treat the cube as a 3×3 and fix edge parity.",
  ],
  "learn.p7-intro.step4": [
    "Mở lời giải mẫu để xem một lời giải 7×7 đầy đủ chia theo giai đoạn. Các bài sau giải thích từng giai đoạn.",
    "Open the sample solution to see a complete 7×7 solve split into stages. The next lessons explain each stage.",
  ],
  "learn.p7-notation.title": [
    "Ký hiệu lớp trong và lớp rộng 7×7",
    "7×7 inner-layer and wide-move notation",
  ],
  "learn.p7-notation.summary": [
    "Rw, 3Rw, 3R, 4R.",
    "Rw, 3Rw, 3R, 4R.",
  ],
  "learn.p7-notation.step1": [
    "R, U, F... vẫn là tầng ngoài cùng của mặt đó, như các khối nhỏ hơn.",
    "R, U, F... are still the outer layer of that face, as on the smaller cubes.",
  ],
  "learn.p7-notation.step2": [
    "Rw xoay hai tầng ngoài cùng của mặt R cùng lúc, 3Rw xoay ba tầng ngoài cùng. Scramble WCA của 7×7 dùng tới 3Rw, 3Uw...",
    "Rw turns the two outer layers of the R side together and 3Rw turns the three outer layers. Official 7×7 scrambles go up to 3Rw, 3Uw...",
  ],
  "learn.p7-notation.step3": [
    "2R là tầng thứ hai tính từ R, 3R là tầng thứ ba, 4R là tầng chính giữa. 5R và 6R là tầng thứ ba và thứ hai tính từ L.",
    "2R is the second layer from R, 3R the third and 4R the middle layer. 5R and 6R are the third and second layers from L.",
  ],
  "learn.p7-notation.step4": [
    "Số 2 sau cùng là nửa vòng, dấu ' là ngược chiều: 3R2, Rw', 3Uw2. Thử từng nước ở khối 3D bên dưới.",
    "A trailing 2 is a half turn and ' is anticlockwise: 3R2, Rw', 3Uw2. Try each move on the 3D cube below.",
  ],
  "learn.p7-centers.title": [
    "Bước 1: ghép tâm",
    "Step 1: build the centres",
  ],
  "learn.p7-centers.summary": [
    "Mỗi mặt cần 25 mảnh tâm cùng màu quanh tâm cố định.",
    "Every face needs 25 centre pieces of one colour around the fixed centre.",
  ],
  "learn.p7-centers.step1": [
    "Ô tâm 5×5 của mỗi mặt gồm tâm cố định và sáu loại mảnh: tâm X ngoài, tâm X trong, tâm T ngoài, tâm T trong và hai loại tâm xiên. Mảnh chỉ đổi chỗ với mảnh cùng loại.",
    "Each face's 5×5 centre block holds the fixed centre and six kinds of pieces: outer and inner X-centres, outer and inner T-centres and two kinds of obliques. A piece only swaps with pieces of its own kind.",
  ],
  "learn.p7-centers.step2": [
    "Tâm cố định quyết định màu mặt. Cách thường dùng: ghép từng dải 1×5 rồi ghép các dải vào mặt, làm hai mặt đối diện trước, rồi bốn mặt còn lại.",
    "The fixed centre sets the face colour. The usual approach: build 1×5 bars and slot them into the face, do two opposite faces first, then the other four.",
  ],
  "learn.p7-centers.step3": [
    "Ở những mặt cuối, dùng 3-cycle cho từng loại mảnh. Bốn công thức bên dưới lần lượt cho tâm X ngoài, tâm X trong, tâm xiên và tâm T ngoài.",
    "On the last faces, use a 3-cycle for each kind of piece. The four algorithms below are for outer X-centres, inner X-centres, obliques and outer T-centres.",
  ],
  "learn.p7-centers.step4": [
    "Mở lời giải mẫu để xem giai đoạn Ghép tâm: bộ giải ghép từng loại mảnh bằng 3-cycle, nên không phá mảnh đã xong.",
    "Open the sample solution to see the centre stage: the solver builds each kind of piece with 3-cycles, so finished pieces stay put.",
  ],
  "learn.p7-edges.title": [
    "Bước 2: ghép cạnh",
    "Step 2: pair the edges",
  ],
  "learn.p7-edges.summary": [
    "Đưa bốn wing về khớp màu với cạnh giữa.",
    "Bring the four wings of every edge in line with its midge.",
  ],
  "learn.p7-edges.step1": [
    "Mỗi cạnh gồm năm mảnh thẳng hàng: cạnh giữa ở chính giữa, hai wing trong sát nó và hai wing ngoài sát góc. Cạnh giữa làm mốc như 5×5.",
    "Each edge is five pieces in a row: the midge in the middle, two inner wings next to it and two outer wings next to the corners. The midge is the anchor, as on the 5×5.",
  ],
  "learn.p7-edges.step2": [
    "Ghép wing trong vào cạnh giữa trước để có một khối ba mảnh, rồi ghép hai wing ngoài. Mỗi loại wing có 3-cycle riêng.",
    "Pair the inner wings to the midge first to get a three-piece block, then add the two outer wings. Each wing type has its own 3-cycle.",
  ],
  "learn.p7-edges.step3": [
    "Hai công thức wing bên dưới chỉ đổi vòng ba wing cùng loại. Công thức thứ ba đổi vòng ba cạnh giữa, dùng khi cần đưa cạnh giữa về đúng chỗ (Yau, Hoya, BLD).",
    "The two wing algorithms below cycle three wings of one type only. The third cycles three midges, for when a midge must go to its slot (Yau, Hoya, BLD).",
  ],
  "learn.p7-edges.step4": [
    "Ghép hết 12 cạnh thì khối đã thành một 3×3. Hai cạnh cuối có thể không ghép được: đó là parity cạnh, bài sau giải thích.",
    "When all 12 edges are paired the cube is a 3×3. The last two edges may refuse to pair: that is edge parity, covered in a later lesson.",
  ],
  "learn.p7-three.title": [
    "Bước 3: giải như 3×3",
    "Step 3: solve it like a 3×3",
  ],
  "learn.p7-three.summary": [
    "Chỉ xoay các tầng ngoài, dùng phương pháp 3×3 bạn đã biết.",
    "Turn only the outer layers and use the 3×3 method you already know.",
  ],
  "learn.p7-three.step1": [
    "Sau khi ghép tâm và cạnh, chỉ xoay các tầng ngoài cùng R, U, F, L, D, B và dùng phương pháp 3×3 bạn đã biết: CFOP hoặc bất kỳ phương pháp nào.",
    "After the centres and edges are done, turn only the outer layers R, U, F, L, D, B and use the 3×3 method you already know: CFOP or any other.",
  ],
  "learn.p7-three.step2": [
    "Khối lẻ không có parity OLL hay PLL ở bước này. Nước M của 3×3 tương ứng với cả năm tầng trong 2R đến 6R xoay cùng lúc, nên hãy chọn công thức không có nước M khi có thể.",
    "An odd cube has no OLL or PLL parity at this stage. A 3×3 M move means turning all five inner layers 2R to 6R together, so prefer algorithms without M when possible.",
  ],
  "learn.p7-three.step3": [
    "Mở lời giải mẫu: giai đoạn cuối của lời giải là Cross, F2L, OLL và PLL của 3×3.",
    "Open the sample solution: the last stages are the 3×3 cross, F2L, OLL and PLL.",
  ],
  "learn.p7-parity.title": [
    "Parity cạnh 7×7",
    "7×7 edge parity",
  ],
  "learn.p7-parity.summary": [
    "Hai cạnh cuối có hai wing bị đổi chỗ.",
    "Two wings are swapped on the last two edges.",
  ],
  "learn.p7-parity.step1": [
    "Như 5×5, khi ghép hai cạnh cuối có thể còn đúng hai wing cùng loại đổi chỗ cho nhau. 3-cycle không sửa được trường hợp này vì nó là hoán vị lẻ.",
    "As on the 5×5, the last two edges may end up with exactly two wings of one type swapped. A 3-cycle cannot fix this because it is an odd permutation.",
  ],
  "learn.p7-parity.step2": [
    "Xem hai wing bị đổi là wing ngoài (sát góc) hay wing trong (sát cạnh giữa). Mỗi loại có một công thức, có thể cần cả hai.",
    "Check whether the swapped wings are outer (next to the corners) or inner (next to the midge). Each type has its own algorithm, and you may need both.",
  ],
  "learn.p7-parity.step3": [
    "Hai công thức bên dưới đổi chỗ đúng hai wing của cạnh UF (cùng loại) và không đụng tới mảnh nào khác. Đưa cạnh lỗi về UF rồi chạy công thức. Thử trên khối 3D bên dưới.",
    "The two algorithms below swap exactly two wings of the UF edge (of one type) and touch nothing else. Bring the bad edge to UF and run the algorithm. Try them on the 3D cube below.",
  ],
  "learn.p7-parity.step4": [
    "Bộ giải của trang này phát hiện parity trước khi ghép cạnh và xoay một tầng trong (2R, 3R) để tránh nó. Mở lời giải mẫu để thấy giai đoạn Parity.",
    "The solver on this site detects parity before pairing and turns an inner layer (2R, 3R) to avoid it. Open the sample solution to see the parity stage.",
  ],
  "learn.p7-advanced.title": [
    "Các hướng nâng cao",
    "Advanced directions",
  ],
  "learn.p7-advanced.summary": [
    "Yau, Hoya và giải bịt mắt.",
    "Yau, Hoya and blindfolded solving.",
  ],
  "learn.p7-advanced.step1": [
    "Reduction làm đủ tâm và cạnh rồi mới giải như 3×3. Yau và Hoya xen kẽ bước tâm với Cross để dùng Cross sớm và tiết kiệm nước.",
    "Reduction builds every centre and edge before solving like a 3×3. Yau and Hoya interleave centres with the cross so the cross comes early and saves moves.",
  ],
  "learn.p7-advanced.step2": [
    "Học Yau trước vì dễ nhớ nhất: hai tâm đối diện, ba cạnh Cross, bốn tâm còn lại, cạnh Cross cuối, rồi ghép các cạnh còn lại.",
    "Learn Yau first because it is the easiest to remember: two opposite centres, three cross edges, the other four centres, the last cross edge, then the remaining edges.",
  ],
  "learn.p7-advanced.step3": [
    "Hoya ghép bốn tâm trước, làm bốn cạnh Cross, rồi hai tâm cuối. Thử cả hai trên cùng một scramble để chọn cách hợp tay.",
    "Hoya builds four centres first, the four cross edges, then the last two centres. Try both on the same scramble and keep the one that suits you.",
  ],
  "learn.p7-advanced.step4": [
    "Giải bịt mắt 7×7 dùng 3-cycle cho wing, cạnh giữa, góc và sáu loại tâm; bài sau giải thích.",
    "Blindfolded 7×7 uses 3-cycles for wings, midges, corners and the six kinds of centres; a later lesson explains it.",
  ],
  "learn.p7-yau.title": [
    "Phương pháp Yau 7×7",
    "The 7×7 Yau method",
  ],
  "learn.p7-yau.summary": [
    "Làm Cross sớm, ghép tâm xen kẽ, rồi giải 3×3 bằng CFOP.",
    "Build the cross early, interleave the centres, then finish the 3×3 with CFOP.",
  ],
  "learn.p7-yau.step1": [
    "Bước 1: ghép hai tâm đối diện (ví dụ trắng ở dưới, vàng ở trên): cả 25 mảnh tâm của hai mặt đó.",
    "Step 1: build two opposite centres (for example white below and yellow above): all 25 centre pieces of both faces.",
  ],
  "learn.p7-yau.step2": [
    "Bước 2: ghép ba cạnh Cross đầu tiên ở tầng dưới: đủ năm mảnh khớp màu, đúng chỗ và đúng hướng. Chưa làm cạnh thứ tư.",
    "Step 2: pair the first three cross edges on the bottom layer: all five pieces matching, in place and oriented. Leave the fourth for later.",
  ],
  "learn.p7-yau.step3": [
    "Bước 3: ghép bốn mặt còn lại mà không phá hai tâm và ba cạnh đã làm, rồi hoàn thành cạnh Cross thứ tư.",
    "Step 3: build the other four faces without breaking the two centres and three edges you have, then finish the fourth cross edge.",
  ],
  "learn.p7-yau.step4": [
    "Bước 4: ghép tám cạnh còn lại quanh cạnh giữa bằng wing 3-cycle, giữ nguyên bốn cạnh Cross. Gặp parity cạnh thì dùng công thức parity.",
    "Step 4: pair the remaining eight edges around their midges with wing 3-cycles while keeping the four cross edges. Use the parity algorithm if edge parity shows up.",
  ],
  "learn.p7-yau.step5": [
    "Bước 5: Cross đã có sẵn, chỉ còn F2L, OLL và PLL. Mở lời giải mẫu để xem từng giai đoạn được tách ra thế nào.",
    "Step 5: the cross is done, so only F2L, OLL and PLL remain. Open the sample solution to see how each stage is separated.",
  ],
  "learn.p7-hoya.title": [
    "Phương pháp Hoya 7×7",
    "The 7×7 Hoya method",
  ],
  "learn.p7-hoya.summary": [
    "Ghép bốn mặt trước, làm Cross rồi mới ghép hai mặt cuối.",
    "Build four faces first, make the cross, then the last two faces.",
  ],
  "learn.p7-hoya.step1": [
    "Bước 1: ghép bốn mặt R, L, D và B. Hai mặt U và F để lại sau.",
    "Step 1: build the four faces R, L, D and B. Leave U and F for later.",
  ],
  "learn.p7-hoya.step2": [
    "Bước 2: ghép cả bốn cạnh Cross ở tầng dưới. Vì hai mặt cuối chưa xong nên có nhiều chỗ trống để thao tác.",
    "Step 2: pair all four cross edges on the bottom layer. The last two faces are not done yet, so there is plenty of room to work.",
  ],
  "learn.p7-hoya.step3": [
    "Bước 3: ghép hai mặt U và F bằng các 3-cycle tâm không đụng đến Cross và bốn mặt đã xong.",
    "Step 3: build the U and F faces with centre 3-cycles that leave the cross and the four finished faces alone.",
  ],
  "learn.p7-hoya.step4": [
    "Bước 4: ghép các cạnh còn lại bằng wing 3-cycle, giữ nguyên Cross, rồi sửa parity cạnh nếu có.",
    "Step 4: pair the remaining edges with wing 3-cycles while keeping the cross, then fix edge parity if it shows up.",
  ],
  "learn.p7-hoya.step5": [
    "Bước 5: giải F2L, OLL và PLL như 3×3. Hãy so sánh với Yau trên cùng một scramble.",
    "Step 5: solve F2L, OLL and PLL like a 3×3. Compare it with Yau on the same scramble.",
  ],
  "learn.p7-bld.title": [
    "7×7 BLD (bịt mắt)",
    "7×7 blindfolded",
  ],
  "learn.p7-bld.summary": [
    "Ghi nhớ wing, cạnh giữa, góc và tâm rồi giải bằng các 3-cycle.",
    "Memorise wings, midges, corners and centres, then solve with 3-cycles.",
  ],
  "learn.p7-bld.step1": [
    "Ý tưởng như 5×5: mỗi loại mảnh có một mảnh đệm (buffer) cố định. Dãy các ô mà mảnh ở buffer và các mảnh kế tiếp phải đến là phần cần ghi nhớ.",
    "The idea is the same as the 5×5: each piece type has a fixed buffer. The chain of positions that the buffer piece and the following pieces must go to is what you memorise.",
  ],
  "learn.p7-bld.step2": [
    "7×7 có các loại mảnh: góc, cạnh giữa, wing ngoài, wing trong và sáu loại tâm. Đây là bài giải bịt mắt có nhiều phần ghi nhớ nhất trong WCA.",
    "The 7×7 has these piece types: corners, midges, outer wings, inner wings and six kinds of centres. It has the most memo of any WCA blindfolded event.",
  ],
  "learn.p7-bld.step3": [
    "Mỗi hai ô trong dãy là một 3-cycle: buffer → ô thứ nhất → ô thứ hai, bằng commutator bọc bởi chuỗi chuẩn bị. Góc còn cần sửa xoắn, cạnh giữa còn cần sửa lật.",
    "Every two positions in the chain make one 3-cycle: buffer → first → second, by a commutator wrapped in a setup. Corners also need their twists fixed and midges their flips.",
  ],
  "learn.p7-bld.step4": [
    "Thứ tự: parity trước (nếu cần), rồi wing, cạnh giữa và lật, góc và xoắn, cuối cùng các tâm. Các mảnh tâm cùng màu giống hệt nhau, nên chọn cách gán đích sao cho số lần đổi chẵn.",
    "Order: parity first (if needed), then wings, midges and flips, corners and twists, finally the centres. Centre pieces of one colour look identical, so assign targets so that the number of swaps is even.",
  ],
  "learn.p7-bld.step5": [
    "Khi một chu trình khép lại mà vẫn còn mảnh sai chỗ, chọn một mảnh chưa giải làm điểm ngắt chu trình và tiếp tục. Ngắt chu trình là bình thường.",
    "When a cycle closes but pieces are still wrong, pick any unsolved piece as a cycle break and carry on. Breaking a cycle is normal.",
  ],
  "learn.p7-bld.step6": [
    "Mở lời giải mẫu: mỗi giai đoạn có một dòng Ghi nhớ liệt kê các cặp ô theo thứ tự thực hiện. Tập đọc dòng đó rồi nhắm mắt làm lại từng 3-cycle.",
    "Open the sample solution: every stage has a Memo line listing the pairs of positions in execution order. Practise reading that line, then redo each 3-cycle blindfolded.",
  ],
  "learn.p7-speed.title": [
    "Tăng tốc",
    "Building speed",
  ],
  "learn.p7-speed.summary": [
    "Ghi lượt giải 7×7 ở Bấm giờ và theo dõi Ao5.",
    "Log 7×7 solves in the Timer and watch your Ao5.",
  ],
  "learn.p7-speed.step1": [
    "Chọn nội dung thi đấu 7×7 trong Bấm giờ và ghi lại các lượt giải để mốc qua chặng tự cập nhật.",
    "Choose the 7×7 event in the Timer and log your solves so the stage goal updates by itself.",
  ],
  "learn.p7-speed.step2": [
    "Ghép tâm nhanh: ghép theo dải 1×5, xoay khối để tìm mảnh thay vì nhìn từng mảnh.",
    "Build centres quickly: build 1×5 bars and turn the cube to find pieces instead of studying each one.",
  ],
  "learn.p7-speed.step3": [
    "Ghép cạnh: nhìn trước các cặp tiếp theo khi đang ghép cặp hiện tại, ghép wing trong trước rồi mới tới wing ngoài.",
    "Pair edges: look ahead to the next pairs while pairing the current one, and do the inner wings before the outer ones.",
  ],
  "learn.p7-speed.step4": [
    "Mục tiêu Ao5 dưới 10 phút. Khi đó thử Yau hoặc Hoya để bớt nước.",
    "Aim for an Ao5 under 10 minutes. Then try Yau or Hoya to save moves.",
  ],
};
