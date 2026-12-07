import type { Dictionary } from "./index";

/** Lộ trình học 6×6 (trang Giải Rubik, tab Lộ trình). Bài học: `learn.p6-*.title|summary|step<N>`, chặng: `learn.stage.666.<n>.*`. */
export const learnSixWords: Dictionary = {
  "learn.track.666": [
    "6×6",
    "6×6",
  ],
  "learn.path.title.666": [
    "Học giải Rubik 6×6 từ con số 0",
    "Learn the 6×6 from zero",
  ],
  "learn.path.subtitle.666": [
    "Ba chặng: làm quen, phương pháp Reduction cho khối chẵn (ghép tâm, ghép hai loại wing, giải như 3×3, parity), rồi Yau, Hoya và giải bịt mắt. Nên giải được 4×4 và 5×5 trước.",
    "Three stages: basics, the Reduction method for an even cube (centres, both wing types, 3×3 stage, parity), then Yau, Hoya and blindfolded solving. Be able to solve the 4×4 and 5×5 first.",
  ],
  "learn.stage.666.0.title": [
    "Làm quen 6×6",
    "Getting started with the 6×6",
  ],
  "learn.stage.666.0.summary": [
    "6×6 không có tâm cố định như 4×4, mỗi cạnh gồm bốn mảnh và mỗi mặt có 16 mảnh. Đọc được ký hiệu lớp trong và lớp rộng.",
    "The 6×6 has no fixed centres like the 4×4, each edge is four pieces and each face has 16. Learn to read inner-layer and wide-move notation.",
  ],
  "learn.stage.666.1.title": [
    "Phương pháp Reduction",
    "Reduction method",
  ],
  "learn.stage.666.1.summary": [
    "Ghép tâm, ghép bốn mảnh của mỗi cạnh, giải như 3×3 rồi xử lý parity. Mục tiêu giải được dưới 25 phút.",
    "Build the centres, join the four pieces of every edge, solve it like a 3×3, then fix parity. Goal: under 25 minutes.",
  ],
  "learn.stage.666.2.title": [
    "Nâng cao",
    "Advanced",
  ],
  "learn.stage.666.2.summary": [
    "Yau, Hoya, giải bịt mắt và tăng tốc. Mục tiêu Ao5 dưới 7 phút.",
    "Yau, Hoya, blindfolded solving and speed. Goal: Ao5 under 7 minutes.",
  ],
  "learn.milestone.sixBasic": [
    "3 lần giải 6×6 liên tiếp dưới 25 phút (ở Bấm giờ)",
    "3 consecutive 6×6 solves under 25 minutes (in the Timer)",
  ],
  "learn.milestone.sixSpeed": [
    "Ao5 6×6 dưới 7 phút (ở Bấm giờ)",
    "6×6 average of 5 under 7 minutes (in the Timer)",
  ],
  "learn.action.solveSix": [
    "Xem lời giải 6×6 mẫu",
    "See a sample 6×6 solution",
  ],
  "learn.action.solveYauSix": [
    "Xem lời giải Yau 6×6 mẫu",
    "See a sample 6×6 Yau solution",
  ],
  "learn.action.solveHoyaSix": [
    "Xem lời giải Hoya 6×6 mẫu",
    "See a sample 6×6 Hoya solution",
  ],
  "learn.action.solveBldSix": [
    "Xem lời giải BLD 6×6 mẫu",
    "See a sample 6×6 BLD solution",
  ],
  "learn.alg.sixCenterCycle": [
    "Đổi vòng ba mảnh tâm cùng loại (một mảnh mỗi mặt), không đổi gì khác",
    "Cycles three centre pieces of the same kind (one per face) and changes nothing else",
  ],
  "learn.alg.sixCenterCycleWide": [
    "Như trên nhưng cho loại mảnh tâm ở vòng ngoài của ô tâm 4×4",
    "Same idea for the centre pieces on the outer ring of the 4×4 centre block",
  ],
  "learn.alg.sixWingOuter": [
    "Đổi vòng ba wing ở tầng ngoài của cạnh, giữ nguyên tâm và các wing khác",
    "Cycles three wings on the outer slot of an edge and keeps the centres and the other wings",
  ],
  "learn.alg.sixWingInner": [
    "Đổi vòng ba wing ở tầng trong của cạnh, giữ nguyên tâm và các wing khác",
    "Cycles three wings on the inner slot of an edge and keeps the centres and the other wings",
  ],
  "learn.alg.sixParity": [
    "Parity OLL 6×6: lật một cạnh đã ghép khi cạnh đó đứng một mình. Tâm và các cạnh ghép khác giữ nguyên",
    "6×6 OLL parity: flips one paired edge when it is on its own. The centres and the other paired edges stay put",
  ],
  "learn.p6-intro.title": [
    "6×6 khác 5×5 chỗ nào",
    "How the 6×6 differs from the 5×5",
  ],
  "learn.p6-intro.summary": [
    "Không còn tâm cố định, mỗi cạnh có bốn mảnh.",
    "No fixed centres again, and each edge has four pieces.",
  ],
  "learn.p6-intro.step1": [
    "6×6 có 8 góc, 24 wing ở tầng ngoài, 24 wing ở tầng trong (bốn wing mỗi cạnh) và 96 mảnh tâm: mỗi mặt có 16 mảnh tâm di động, không có mảnh cố định.",
    "The 6×6 has 8 corners, 24 outer wings, 24 inner wings (four wings per edge) and 96 centre pieces: every face has 16 movable centre pieces and none is fixed.",
  ],
  "learn.p6-intro.step2": [
    "Giống 4×4: không có tâm cố định nên màu mỗi mặt được xác định bởi góc, và 6×6 có hai loại wing, không có cạnh giữa.",
    "Like the 4×4, with no fixed centre the face colours are defined by the corners, and the 6×6 has two wing types and no midge.",
  ],
  "learn.p6-intro.step3": [
    "Giải bằng Reduction: ghép tâm, ghép mỗi cạnh thành bốn mảnh khớp màu, rồi coi khối như 3×3 và xử lý parity.",
    "Solve by Reduction: build the centres, join each edge into four matching pieces, then treat the cube as a 3×3 and fix parity.",
  ],
  "learn.p6-intro.step4": [
    "Mở lời giải mẫu để xem một lời giải 6×6 đầy đủ chia theo giai đoạn. Các bài sau giải thích từng giai đoạn.",
    "Open the sample solution to see a complete 6×6 solve split into stages. The next lessons explain each stage.",
  ],
  "learn.p6-notation.title": [
    "Ký hiệu lớp trong và lớp rộng 6×6",
    "6×6 inner-layer and wide-move notation",
  ],
  "learn.p6-notation.summary": [
    "Rw, 2R, 3R, 3Rw.",
    "Rw, 2R, 3R, 3Rw.",
  ],
  "learn.p6-notation.step1": [
    "R, U, F... vẫn là tầng ngoài cùng của mặt đó, như các khối nhỏ hơn.",
    "R, U, F... are still the outer layer of that face, as on the smaller cubes.",
  ],
  "learn.p6-notation.step2": [
    "Rw xoay hai tầng ngoài cùng của mặt R cùng lúc. 3Rw xoay ba tầng ngoài cùng, tức là một nửa khối tính từ R.",
    "Rw turns the two outer layers of the R side together. 3Rw turns the three outer layers, which is half of the cube from R.",
  ],
  "learn.p6-notation.step3": [
    "2R là tầng thứ hai tính từ R, 3R là tầng thứ ba (một trong hai tầng giữa), 4R là tầng thứ ba tính từ L, 5R là tầng thứ hai tính từ L.",
    "2R is the second layer from R, 3R is the third (one of the two middle layers), 4R is the third from L and 5R is the second from L.",
  ],
  "learn.p6-notation.step4": [
    "Số 2 sau cùng là nửa vòng, dấu ' là ngược chiều: 3R2, Rw', 3Uw2. Thử từng nước ở khối 3D bên dưới.",
    "A trailing 2 is a half turn and ' is anticlockwise: 3R2, Rw', 3Uw2. Try each move on the 3D cube below.",
  ],
  "learn.p6-centers.title": [
    "Bước 1: ghép tâm",
    "Step 1: build the centres",
  ],
  "learn.p6-centers.summary": [
    "Mỗi mặt cần 16 mảnh tâm cùng màu.",
    "Every face needs 16 centre pieces of one colour.",
  ],
  "learn.p6-centers.step1": [
    "Mỗi mặt có 16 mảnh tâm chia thành vài loại theo vị trí (ở góc, gần cạnh, ở giữa ô tâm). Các mảnh cùng loại chỉ đổi chỗ với nhau, nên mỗi loại được ghép riêng.",
    "Each face has 16 centre pieces split into a few kinds by position (corner, near the edge, middle of the block). Pieces of the same kind only swap with each other, so each kind is built on its own.",
  ],
  "learn.p6-centers.step2": [
    "Không có tâm cố định, nên màu mỗi mặt do bạn chọn: ghép một mặt cho đủ 16 mảnh cùng màu, rồi ghép mặt đối diện và các mặt còn lại theo cách màu xếp quanh một góc.",
    "With no fixed centres you choose each face colour: finish one face with 16 pieces of one colour, then the opposite face and the rest, following how the colours sit around a corner.",
  ],
  "learn.p6-centers.step3": [
    "Dùng công thức 3-cycle cho từng loại mảnh: mỗi lần đưa ba mảnh sai về đúng chỗ. Hai công thức bên dưới là hai loại mảnh tâm hay gặp.",
    "Use a 3-cycle for each kind of piece: it moves three wrong pieces into place at a time. The two algorithms below are for two common kinds.",
  ],
  "learn.p6-centers.step4": [
    "Ghép ba mặt đầu bằng trực giác, các mặt còn lại cần 3-cycle. Mở lời giải mẫu để xem giai đoạn Ghép tâm.",
    "Build the first three faces by intuition; the remaining faces need 3-cycles. Open the sample solution to see the centre-building stage.",
  ],
  "learn.p6-edges.title": [
    "Bước 2: ghép cạnh",
    "Step 2: pair the edges",
  ],
  "learn.p6-edges.summary": [
    "Đưa bốn mảnh của mỗi cạnh về cùng màu.",
    "Bring the four pieces of every edge into matching colours.",
  ],
  "learn.p6-edges.step1": [
    "Mỗi cạnh gồm bốn mảnh thẳng hàng: hai wing ngoài và hai wing trong. Mục tiêu là cả bốn mảnh cùng màu cặp, tạo thành một cạnh như 3×3.",
    "Each edge is four pieces in a row: two outer wings and two inner wings. The goal is for all four to match, making one edge like on the 3×3.",
  ],
  "learn.p6-edges.step2": [
    "Khác 5×5, không có cạnh giữa làm mốc, nên bạn chọn một wing làm gốc rồi ghép các wing còn lại vào nó. Ghép từng cạnh bằng wing 3-cycle.",
    "Unlike the 5×5, there is no midge to anchor on, so pick one wing and pair the others to it. Pair edge by edge with the wing 3-cycle.",
  ],
  "learn.p6-edges.step3": [
    "Hai công thức bên dưới dành cho hai loại wing (tầng ngoài và tầng trong của cạnh). Mỗi công thức chỉ đổi vòng ba wing cùng loại.",
    "The two algorithms below are for the two wing types (outer and inner slot). Each one cycles three wings of its own type only.",
  ],
  "learn.p6-edges.step4": [
    "Ghép hết 12 cạnh thì khối đã thành một 3×3. Hai cạnh cuối là chỗ khó nhất, vì có thể cần công thức parity.",
    "When all 12 edges are paired the cube is a 3×3. The last two edges are the hardest because they may need the parity algorithm.",
  ],
  "learn.p6-three.title": [
    "Bước 3: giải như 3×3",
    "Step 3: solve it like a 3×3",
  ],
  "learn.p6-three.summary": [
    "Chỉ xoay các tầng ngoài, dùng phương pháp 3×3 bạn đã biết.",
    "Turn only the outer layers and use the 3×3 method you already know.",
  ],
  "learn.p6-three.step1": [
    "Sau khi ghép tâm và cạnh, chỉ xoay các tầng ngoài cùng R, U, F, L, D, B và dùng phương pháp 3×3 bạn đã biết: CFOP hoặc bất kỳ phương pháp nào.",
    "After the centres and edges are done, turn only the outer layers R, U, F, L, D, B and use the 3×3 method you already know: CFOP or any other.",
  ],
  "learn.p6-three.step2": [
    "Tránh các nước M. Trên 6×6, M phải xoay hai tầng giữa cùng với tầng thứ hai của mỗi bên; hãy chọn công thức không có nước M khi có thể.",
    "Avoid M slice moves. On the 6×6, M would turn the middle layers together with the second layers; prefer algorithms without M when possible.",
  ],
  "learn.p6-three.step3": [
    "Mở lời giải mẫu: giai đoạn cuối của lời giải là Cross, F2L, OLL và PLL của 3×3.",
    "Open the sample solution: the last stages are the 3×3 cross, F2L, OLL and PLL.",
  ],
  "learn.p6-parity.title": [
    "Parity 6×6",
    "6×6 parity",
  ],
  "learn.p6-parity.summary": [
    "Một cạnh bị lật, hai cạnh bị đổi chỗ.",
    "One flipped edge or two swapped edges.",
  ],
  "learn.p6-parity.step1": [
    "Giống 4×4, khối chẵn có parity: sau khi ghép xong, 3×3 thu được có thể có một cạnh lật (parity OLL) hoặc hai cạnh đổi chỗ (parity PLL) mà 3×3 thật không thể có.",
    "Like the 4×4, an even cube has parity: after pairing, the resulting 3×3 may have one flipped edge (OLL parity) or two swapped edges (PLL parity), which a real 3×3 cannot have.",
  ],
  "learn.p6-parity.step2": [
    "Nên nhận biết sớm: khi ghép cạnh, hai wing của hai loại khác nhau có thể đứng nhầm chỗ. Thông thường bạn thấy parity khi giải 3×3 hoặc khi hai cạnh cuối ghép không khớp.",
    "Spot it early: while pairing, wings of the two types may sit in the wrong place. You usually notice it in the 3×3 stage or when the last two edges refuse to pair.",
  ],
  "learn.p6-parity.step3": [
    "Công thức bên dưới là parity OLL cho 6×6 (lật một cạnh): nó giữ nguyên tâm và các cạnh đã ghép. Chạy xong thì giải tiếp như 3×3. Thử trên khối 3D bên dưới.",
    "The algorithm below is the 6×6 OLL parity (it flips one edge): it keeps the centres and the paired edges. Run it, then carry on like a 3×3. Try it on the 3D cube below.",
  ],
  "learn.p6-parity.step4": [
    "Với parity PLL (hai cạnh đổi chỗ), công thức này chưa có sẵn ở đây. Bộ giải của trang này xử lý cả hai loại parity: hãy xem lời giải mẫu để thấy cách nó chọn phần ghép cạnh sao cho tránh parity.",
    "For PLL parity (two swapped edges) there is no algorithm in this lesson. The solver on this site handles both kinds: open the sample solution to see how it chooses the edge pairing so that parity is avoided.",
  ],
  "learn.p6-advanced.title": [
    "Các hướng nâng cao",
    "Advanced directions",
  ],
  "learn.p6-advanced.summary": [
    "Yau, Hoya và giải bịt mắt.",
    "Yau, Hoya and blindfolded solving.",
  ],
  "learn.p6-advanced.step1": [
    "Reduction làm đủ tâm và cạnh rồi mới giải như 3×3. Yau và Hoya xen kẽ bước tâm với Cross để dùng Cross sớm và tiết kiệm nước.",
    "Reduction builds every centre and edge before solving like a 3×3. Yau and Hoya interleave centres with the cross so the cross comes early and saves moves.",
  ],
  "learn.p6-advanced.step2": [
    "Học Yau trước vì dễ nhớ nhất: hai tâm đối diện, ba cạnh Cross, bốn tâm còn lại, cạnh Cross cuối, rồi ghép các cạnh còn lại.",
    "Learn Yau first because it is the easiest to remember: two opposite centres, three cross edges, the other four centres, the last cross edge, then the remaining edges.",
  ],
  "learn.p6-advanced.step3": [
    "Hoya ghép bốn tâm trước, làm bốn cạnh Cross, rồi hai tâm cuối. Thử cả hai trên cùng một scramble để chọn cách hợp tay.",
    "Hoya builds four centres first, the four cross edges, then the last two centres. Try both on the same scramble and keep the one that suits you.",
  ],
  "learn.p6-advanced.step4": [
    "Giải bịt mắt 6×6 dùng các 3-cycle cho wing, góc và tâm; bài sau giải thích.",
    "Blindfolded 6×6 uses 3-cycles for wings, corners and centres; a later lesson explains it.",
  ],
  "learn.p6-yau.title": [
    "Phương pháp Yau 6×6",
    "The 6×6 Yau method",
  ],
  "learn.p6-yau.summary": [
    "Làm Cross sớm, ghép tâm xen kẽ, rồi giải 3×3 bằng CFOP.",
    "Build the cross early, interleave the centres, then finish the 3×3 with CFOP.",
  ],
  "learn.p6-yau.step1": [
    "Bước 1: ghép hai tâm đối diện (ví dụ trắng ở dưới, vàng ở trên): cả 16 mảnh tâm của hai mặt đó.",
    "Step 1: build two opposite centres (for example white below and yellow above): all 16 centre pieces of both faces.",
  ],
  "learn.p6-yau.step2": [
    "Bước 2: ghép ba cạnh Cross đầu tiên ở tầng dưới: đủ bốn mảnh khớp màu và đúng chỗ. Chưa làm cạnh thứ tư.",
    "Step 2: pair the first three cross edges on the bottom layer: all four pieces matching and in place. Leave the fourth for later.",
  ],
  "learn.p6-yau.step3": [
    "Bước 3: ghép bốn mặt còn lại mà không phá hai tâm và ba cạnh đã làm, rồi hoàn thành cạnh Cross thứ tư.",
    "Step 3: build the other four faces without breaking the two centres and three edges you have, then finish the fourth cross edge.",
  ],
  "learn.p6-yau.step4": [
    "Bước 4: ghép các cạnh còn lại bằng wing 3-cycle, giữ nguyên bốn cạnh Cross. Nếu gặp parity, sửa bằng công thức parity như thường.",
    "Step 4: pair the remaining edges with wing 3-cycles while keeping the four cross edges. Fix any parity with the parity algorithm as usual.",
  ],
  "learn.p6-yau.step5": [
    "Bước 5: Cross đã có sẵn, chỉ còn F2L, OLL và PLL. Mở lời giải mẫu để xem từng giai đoạn được tách ra thế nào.",
    "Step 5: the cross is done, so only F2L, OLL and PLL remain. Open the sample solution to see how each stage is separated.",
  ],
  "learn.p6-hoya.title": [
    "Phương pháp Hoya 6×6",
    "The 6×6 Hoya method",
  ],
  "learn.p6-hoya.summary": [
    "Ghép bốn mặt trước, làm Cross rồi mới ghép hai mặt cuối.",
    "Build four faces first, make the cross, then the last two faces.",
  ],
  "learn.p6-hoya.step1": [
    "Bước 1: ghép bốn mặt R, L, D và B. Hai mặt U và F để lại sau.",
    "Step 1: build the four faces R, L, D and B. Leave U and F for later.",
  ],
  "learn.p6-hoya.step2": [
    "Bước 2: ghép cả bốn cạnh Cross ở tầng dưới. Vì hai mặt cuối chưa xong nên có nhiều chỗ trống để thao tác.",
    "Step 2: pair all four cross edges on the bottom layer. The last two faces are not done yet, so there is plenty of room to work.",
  ],
  "learn.p6-hoya.step3": [
    "Bước 3: ghép hai mặt U và F bằng các 3-cycle tâm không đụng đến Cross và bốn mặt đã xong.",
    "Step 3: build the U and F faces with centre 3-cycles that leave the cross and the four finished faces alone.",
  ],
  "learn.p6-hoya.step4": [
    "Bước 4: ghép các cạnh còn lại bằng wing 3-cycle, giữ nguyên Cross, rồi sửa parity nếu có.",
    "Step 4: pair the remaining edges with wing 3-cycles while keeping the cross, then fix parity if it shows up.",
  ],
  "learn.p6-hoya.step5": [
    "Bước 5: giải F2L, OLL và PLL như 3×3. Hãy so sánh với Yau trên cùng một scramble.",
    "Step 5: solve F2L, OLL and PLL like a 3×3. Compare it with Yau on the same scramble.",
  ],
  "learn.p6-bld.title": [
    "6×6 BLD (bịt mắt)",
    "6×6 blindfolded",
  ],
  "learn.p6-bld.summary": [
    "Ghi nhớ wing, góc và tâm rồi giải bằng các 3-cycle.",
    "Memorise wings, corners and centres, then solve with 3-cycles.",
  ],
  "learn.p6-bld.step1": [
    "Ý tưởng như 4×4 và 5×5: mỗi loại mảnh có một mảnh đệm (buffer) cố định. Dãy các ô mà mảnh ở buffer và các mảnh kế tiếp phải đến là phần cần ghi nhớ.",
    "The idea is the same as the 4×4 and 5×5: each piece type has a fixed buffer. The chain of positions that the buffer piece and the following pieces must go to is what you memorise.",
  ],
  "learn.p6-bld.step2": [
    "6×6 có các loại mảnh: góc, wing ngoài, wing trong và bốn loại tâm. Không có cạnh giữa nên không có bước lật cạnh giữa.",
    "The 6×6 has these piece types: corners, outer wings, inner wings and four kinds of centres. There are no midges, so no midge flip step.",
  ],
  "learn.p6-bld.step3": [
    "Mỗi hai ô trong dãy là một 3-cycle: buffer → ô thứ nhất → ô thứ hai, bằng commutator bọc bởi chuỗi chuẩn bị. Góc còn cần sửa xoắn bằng cặp 3-cycle.",
    "Every two positions in the chain make one 3-cycle: buffer → first → second, by a commutator wrapped in a setup. Corners also need their twists fixed with a pair of 3-cycles.",
  ],
  "learn.p6-bld.step4": [
    "Thứ tự: parity trước (nếu cần), rồi wing, góc và xoắn góc, cuối cùng các tâm. Các mảnh tâm cùng màu giống hệt nhau, nên chọn cách gán đích sao cho số lần đổi chẵn.",
    "Order: parity first (if needed), then wings, corners and their twists, finally the centres. Centre pieces of one colour look identical, so assign targets so that the number of swaps is even.",
  ],
  "learn.p6-bld.step5": [
    "Khi một chu trình khép lại mà vẫn còn mảnh sai chỗ, chọn một mảnh chưa giải làm điểm ngắt chu trình và tiếp tục. Ngắt chu trình là bình thường.",
    "When a cycle closes but pieces are still wrong, pick any unsolved piece as a cycle break and carry on. Breaking a cycle is normal.",
  ],
  "learn.p6-bld.step6": [
    "Mở lời giải mẫu: mỗi giai đoạn có một dòng Ghi nhớ liệt kê các cặp ô theo thứ tự thực hiện. Tập đọc dòng đó rồi nhắm mắt làm lại từng 3-cycle.",
    "Open the sample solution: every stage has a Memo line listing the pairs of positions in execution order. Practise reading that line, then redo each 3-cycle blindfolded.",
  ],
  "learn.p6-speed.title": [
    "Tăng tốc",
    "Building speed",
  ],
  "learn.p6-speed.summary": [
    "Ghi lượt giải 6×6 ở Bấm giờ và theo dõi Ao5.",
    "Log 6×6 solves in the Timer and watch your Ao5.",
  ],
  "learn.p6-speed.step1": [
    "Chọn nội dung thi đấu 6×6 trong Bấm giờ và ghi lại các lượt giải để mốc qua chặng tự cập nhật.",
    "Choose the 6×6 event in the Timer and log your solves so the stage goal updates by itself.",
  ],
  "learn.p6-speed.step2": [
    "Ghép tâm nhanh: xoay khối để tìm mảnh thay vì nhìn từng mảnh, ghép ba mặt đầu bằng trực giác.",
    "Build centres quickly: turn the cube to find pieces instead of studying each one, and build the first three faces by intuition.",
  ],
  "learn.p6-speed.step3": [
    "Ghép cạnh: nhìn trước các cặp tiếp theo khi đang ghép cặp hiện tại, giữ hai cạnh cuối cho công thức parity nếu cần.",
    "Pair edges: look ahead to the next pairs while pairing the current one, and keep the last two edges for the parity algorithm if needed.",
  ],
  "learn.p6-speed.step4": [
    "Mục tiêu Ao5 dưới 7 phút. Khi đó thử Yau hoặc Hoya để bớt nước.",
    "Aim for an Ao5 under 7 minutes. Then try Yau or Hoya to save moves.",
  ],
};
