import type { Dictionary, WordPair } from "./index";

/**
 * Lộ trình học cho các event WCA còn lại: 3×3 OH, BLD (3×3, 4×4, 5×5), MBLD, FMC, Pyraminx, Skewb,
 * Megaminx, FTO, Square-1 và Clock. Bài học: `learn.<id>.title|summary|step<N>`; chặng: `learn.stage.<loại>.<n>.*`.
 * Số `steps` của từng bài trong `curriculumEvents.ts` phải khớp số bước ở đây (test kiểm).
 */
type Lesson = { title: WordPair; summary: WordPair; steps: readonly WordPair[] };

const LESSONS: Record<string, Lesson> = {
  // ───────────── 3×3 một tay ─────────────
  "oh-rules": {
    title: ["Luật 3×3 một tay", "3×3 one-handed rules"],
    summary: ["Chỉ một tay được chạm khối; kết quả tính Average of 5.", "Only one hand may touch the cube; results are an Average of 5."],
    steps: [
      ["3×3 OH thi theo định dạng Average of 5 như 3×3 hai tay (WCA điều 9b1), scramble cùng dạng.", "3×3 OH uses the same Average of 5 format as the two-handed 3×3 (WCA article 9b1) with the same kind of scramble."],
      ["Trong lúc giải chỉ một tay được dùng để xoay khối. Chọn tay thuận để luyện, vì phần lớn công thức OH được chọn theo tay đó.", "Only one hand may turn the cube during the solve. Practise with your dominant hand, because most OH algorithms are picked for it."],
      ["Chi tiết về tay còn lại và chỗ đặt khối nằm ở điều C của Quy định WCA. Hãy đọc bản hiện hành trước khi đi thi.", "Details about the other hand and where the cube may rest are in article C of the WCA Regulations. Read the current version before a competition."],
    ],
  },
  "oh-grip": {
    title: ["Cách cầm và các nước dễ làm", "Grip and comfortable moves"],
    summary: ["R, U, F, D là nước của ngón tay; L, B và lát giữa khó hơn.", "R, U, F and D suit the fingers; L, B and slices are harder."],
    steps: [
      ["Giữ khối bằng lòng bàn tay và ngón cái, các ngón còn lại đẩy hoặc kéo từng mặt. Mỗi người một kiểu cầm; chọn kiểu ít mỏi cổ tay nhất.", "Hold the cube with your palm and thumb and let the other fingers push or pull each face. Everyone grips differently; pick the one that strains your wrist least."],
      ["R, R', U, U', F và D (với tay phải) là các nước nhanh nhất khi chỉ có một tay. Hầu hết công thức OH được ghép từ chúng.", "R, R', U, U', F and D (for a right hand) are the quickest moves with one hand. Most OH algorithms are built from them."],
      ["L, B và các lát M, E, S khó hơn. Tránh bằng cách chọn công thức khác, hoặc xoay cả khối (x, y, z) khi thật sự có lợi, vì mỗi lần xoay cả khối tốn thời gian.", "L, B and the M, E, S slices are harder. Avoid them by choosing another algorithm, or rotate the whole cube (x, y, z) only when it really pays off, since every rotation costs time."],
      ["Tập hai trigger R U R' U' và R' F R F' cho đến khi ngón tay tự chạy: chúng là nền của F2L, OLL và PLL một tay.", "Drill the two triggers R U R' U' and R' F R F' until your fingers run them on their own: they underlie one-handed F2L, OLL and PLL."],
    ],
  },
  "oh-f2l": {
    title: ["Cross và F2L một tay", "One-handed cross and F2L"],
    summary: ["Ưu tiên chuỗi nước chỉ dùng R, U, F, D và ít đổi tay cầm.", "Favour sequences of R, U, F, D with few regrips."],
    steps: [
      ["Cross: làm ở mặt dưới như 3×3, nhưng chọn chuỗi nước ít xoay cả khối. Dùng 15 giây quan sát để lên kế hoạch.", "Cross: build it on the bottom as on the 3×3, but pick sequences with few cube rotations. Plan it during the 15 seconds of inspection."],
      ["F2L: slot bên phải làm bằng R U R' và F' U' F rất thuận tay. Slot bên trái cần nước L hoặc xoay cả khối (y); thử cả hai xem cách nào nhanh hơn với bạn.", "F2L: right-hand slots suit R U R' and F' U' F. Left-hand slots need L moves or a cube rotation (y); try both and keep whichever is faster for you."],
      ["Ít nước hơn chưa chắc nhanh hơn: một lời giải dài hơn vài nước nhưng không phải đổi tay cầm thường nhanh hơn.", "Fewer moves is not always faster: a solution a few moves longer but with no regrip is often quicker."],
    ],
  },
  "oh-ll": {
    title: ["OLL và PLL một tay", "One-handed OLL and PLL"],
    summary: ["Chọn công thức chỉ dùng R, U, F; tra thư viện OH cho các case còn lại.", "Pick algorithms using only R, U, F; look up OH versions for the rest."],
    steps: [
      ["Bắt đầu với OLL hai bước và PLL hai bước của 3×3, rồi thay dần bằng OLL và PLL đầy đủ khi tay đã quen.", "Start with the two-look OLL and PLL of the 3×3 and replace them with full OLL and PLL as your hands get used to it."],
      ["T-perm và Jb-perm chỉ dùng R, U, F nên rất hợp một tay. Sune cũng vậy.", "The T-perm and the Jb-perm use only R, U and F, so they suit one hand well. So does Sune."],
      ["Các PLL dùng nhiều lát M (H-perm, Z-perm) thường có bản riêng cho OH. Thử vài bản rồi giữ bản tay bạn chạy mượt nhất.", "PLLs built on M slices (H-perm, Z-perm) usually have separate OH versions. Try a few and keep the one your hand runs most smoothly."],
      ["Chọn công thức ít đổi tay cầm hơn là công thức ít nước nhất, và dùng cùng một bộ lâu dài để tay nhớ.", "Choose the algorithm with fewer regrips over the one with the fewest moves, and stick with one set long enough for your hand to learn it."],
    ],
  },
  "oh-speed": {
    title: ["Tăng tốc một tay", "Getting faster one-handed"],
    summary: ["Giảm xoay khối, nhìn trước nhiều hơn, ghi lượt ở Bấm giờ.", "Fewer rotations, more look-ahead, log solves in the Timer."],
    steps: [
      ["Quay lại một lượt giải và đếm số lần xoay cả khối. Mỗi lần bỏ được một lần xoay là bớt một khoảng dừng.", "Review a solve and count the whole-cube rotations. Every rotation you remove is one pause less."],
      ["Look-ahead quan trọng hơn khi tay bận: giải chậm lại để mắt đi trước cặp F2L kế tiếp.", "Look-ahead matters more when your hand is busy: slow down so your eyes stay ahead of the next F2L pair."],
      ["Chọn event 3×3 OH trong Bấm giờ để mốc qua chặng tự cập nhật.", "Choose the 3×3 OH event in the Timer so the stage goal updates by itself."],
    ],
  },

  // ───────────── 3×3 BLD ─────────────
  "bf-rules": {
    title: ["BLD là gì và luật thi", "What BLD is and the rules"],
    summary: ["Quan sát, ghi nhớ rồi giải không nhìn; sai một mảnh là DNF.", "Look, memorise, then solve without looking; one wrong piece is a DNF."],
    steps: [
      ["3×3 BLD: bạn quan sát và ghi nhớ khối, đeo bịt mắt rồi giải mà không nhìn. Thời gian tính cả ghi nhớ lẫn giải.", "3×3 BLD: you look at and memorise the cube, put on a blindfold and solve without looking. The time covers both memorisation and solving."],
      ["Thi đấu theo định dạng Best of 5 (WCA 9b3). Average of 5 chỉ được ghi nhận cho kỷ lục ngoài vòng thi.", "Rounds use Best of 5 (WCA 9b3). An Average of 5 is only recognised for records outside the round format."],
      ["Chỉ cần mọi mảnh về đúng chỗ, nên một mảnh sai là DNF. Hãy theo dõi tỉ lệ thành công trước khi chạy theo tốc độ.", "Every piece must end up right, so one wrong piece is a DNF. Track your success rate before chasing speed."],
      ["Điều kiện nên có: giải 3×3 thành thạo (biết OLL và PLL cơ bản). Bạn sẽ dùng lại nhiều hoán vị quen thuộc.", "Recommended first: a comfortable 3×3 solve (basic OLL and PLL). You will reuse many familiar permutations."],
    ],
  },
  "bf-parts": {
    title: ["Mảnh, hoán vị và định hướng", "Pieces, permutation and orientation"],
    summary: ["Chỉ cần nhớ 12 cạnh và 8 góc; mỗi mảnh có chỗ đúng và hướng đúng.", "You only memorise 12 edges and 8 corners; each has a right place and a right orientation."],
    steps: [
      ["Tâm không đổi chỗ nên không cần nhớ. Mỗi cạnh và góc có hai thông tin: đang ở đâu (hoán vị) và đang xoay đúng hay lật/xoắn (định hướng).", "Centres never move, so nothing to memorise there. Every edge and corner has two facts: where it is (permutation) and whether it is flipped or twisted (orientation)."],
      ["Nhìn một mảnh, bạn biết nó phải đến ô nào; mảnh đang ở ô đó lại thuộc về ô khác. Chuỗi này khép lại thành một chu trình (cycle).", "Look at a piece and you know where it belongs; the piece sitting there belongs somewhere else. The chain closes into a cycle."],
      ["Mảnh đệm (buffer) là vị trí cố định dùng để bắt đầu đọc chu trình. Trong Old Pochmann, cạnh dùng buffer UR và góc dùng buffer UBL.", "The buffer is a fixed spot where you start reading a cycle. In Old Pochmann the edge buffer is UR and the corner buffer is UBL."],
      ["Trên khối hợp lệ, số cạnh bị lật luôn chẵn và tổng xoắn góc luôn chia hết cho 3. Dùng điều này để kiểm tra khi ghi nhớ hướng.", "On a legal cube the number of flipped edges is always even and the total corner twist is a multiple of 3. Use this to check your orientation memo."],
    ],
  },
  "bf-speffz": {
    title: ["Chữ Speffz để ghi nhớ", "Speffz letters for memo"],
    summary: ["Mỗi ô của cạnh và góc có một chữ từ A đến X.", "Every sticker of edges and corners gets a letter from A to X."],
    steps: [
      ["Speffz gán chữ A–D cho mặt U, E–H cho L, I–L cho F, M–P cho R, Q–T cho B, U–X cho D, theo chiều kim đồng hồ bắt đầu từ ô trên-trái của mặt.", "Speffz gives A–D to U, E–H to L, I–L to F, M–P to R, Q–T to B and U–X to D, clockwise starting from the top-left sticker of the face."],
      ["Cách cầm khi đọc: mặt U cầm với B ở trên, mặt D cầm với F ở trên, các mặt khác cầm với U ở trên.", "How to hold the cube when reading: U with B on top, D with F on top, every other face with U on top."],
      ["Góc buffer UBL gồm ba chữ A, E, R; cạnh buffer UR gồm hai chữ B và M. Không ghi chữ buffer vào bài ghi nhớ.", "The UBL corner buffer is the letters A, E and R; the UR edge buffer is B and M. Never write a buffer letter into your memo."],
      ["Mỗi hệ chữ có thể thay bằng bảng của riêng bạn; điều quan trọng là dùng một hệ nhất quán từ đầu.", "You may use your own lettering instead, but stay consistent from the start."],
    ],
  },
  "bf-op-edges": {
    title: ["Old Pochmann: cạnh", "Old Pochmann: edges"],
    summary: ["Mỗi chữ là một T-perm có chuẩn bị (setup) và hoàn lại.", "Each letter is a T-perm with a setup and its undo."],
    steps: [
      ["Old Pochmann (OP) chạy mỗi lần một công thức đổi hai mảnh: mảnh ở buffer và mảnh ở một ô chọn trước. Với cạnh, T-perm đổi cạnh UR (buffer) với cạnh UL.", "Old Pochmann (OP) runs one swap at a time: the piece in the buffer and the piece at a chosen spot. For edges the T-perm swaps the UR edge (buffer) with the UL edge."],
      ["Một chữ = setup đưa ô đích về UL, chạy T-perm, rồi hoàn lại setup. Setup phải không làm hỏng các mảnh đã giải.", "One letter = a setup that brings the target to UL, the T-perm, then the setup undone. The setup must not disturb pieces already solved."],
      ["T-perm cũng đổi hai góc, nên mỗi chữ cạnh đổi một cặp góc. Nếu số chữ cạnh là số lẻ, các góc bị lệch và bạn gặp parity (bài sau).", "The T-perm also swaps two corners, so each edge letter swaps one corner pair. With an odd number of edge letters the corners end up off and you face parity (next lessons)."],
      ["Luyện từng chữ trên khối ảo ở Giải Rubik để quen các setup trước khi bịt mắt.", "Practise single letters on the virtual cube in Solve until the setups feel natural, before blindfolding."],
    ],
  },
  "bf-op-corners": {
    title: ["Old Pochmann: góc", "Old Pochmann: corners"],
    summary: ["Mỗi chữ là một Y-perm có setup, buffer là UBL.", "Each letter is a Y-perm with a setup, buffer UBL."],
    steps: [
      ["Với góc, Y-perm đổi góc UBL (buffer) với góc UFR. Đưa ô đích về UFR bằng setup, chạy Y-perm, rồi hoàn lại setup.", "For corners the Y-perm swaps the UBL corner (buffer) with the UFR corner. Bring the target to UFR with a setup, run the Y-perm, then undo the setup."],
      ["Y-perm cũng đổi hai cạnh UB và UL; vì vậy làm cạnh trước rồi góc và dùng parity đúng lúc sẽ trả mọi thứ về đúng chỗ.", "The Y-perm also swaps the UB and UL edges, which is why doing edges first, then corners, with parity handled at the right time, puts everything back."],
      ["Làm xong hoán vị mới sửa hướng: cạnh bị lật và góc bị xoắn có công thức riêng, chỉ làm sau khi mọi mảnh đã đúng chỗ.", "Fix orientation only after permutation: flipped edges and twisted corners have their own algorithms and are done once every piece is in place."],
    ],
  },
  "bf-memo": {
    title: ["Đọc chu trình và xử lý parity", "Reading cycles and handling parity"],
    summary: ["Từ khối bị xáo đến dãy chữ, ngắt chu trình và parity.", "From a scrambled cube to a string of letters, cycle breaks and parity."],
    steps: [
      ["Đọc chu trình: nhìn mảnh ở buffer, tìm ô nó thuộc về, nhảy sang ô đó, xem mảnh ở đó thuộc ô nào, cứ thế đến khi trở về buffer. Mỗi ô đi qua là một chữ cần ghi.", "Read a cycle: look at the piece in the buffer, find where it belongs, jump there, see where the piece sitting there belongs, and so on until you return to the buffer. Every spot passed is one letter to memorise."],
      ["Ngắt chu trình: khi về buffer mà còn mảnh chưa giải, chọn một mảnh chưa giải bất kỳ, ghi chữ của nó và đọc tiếp từ đó. Ngắt chu trình là chuyện bình thường.", "Cycle break: when you are back at the buffer but unsolved pieces remain, pick any unsolved piece, memorise its letter and keep reading from there. Breaking a cycle is normal."],
      ["Mảnh đã đúng chỗ thì bỏ qua; nếu nó sai hướng thì đưa vào danh sách lật hoặc xoắn.", "Skip pieces already in place; if one is wrongly oriented, put it on the flip or twist list."],
      ["Ghép chữ thành cặp và gắn mỗi cặp với một từ hoặc hình ảnh, rồi đặt vào một lộ trình quen thuộc (memory palace).", "Pair the letters and tie each pair to a word or image, then place them along a familiar route (memory palace)."],
      ["Parity: nếu tổng số chữ cạnh là số lẻ, hãy chạy công thức parity (đổi hai góc và hai cạnh) giữa phần cạnh và phần góc.", "Parity: if the total number of edge letters is odd, run a parity algorithm (swaps two corners and two edges) between the edge part and the corner part."],
    ],
  },
  "bf-first": {
    title: ["Lượt giải BLD đầu tiên", "Your first BLD attempt"],
    summary: ["Thứ tự làm việc từ quan sát đến sửa hướng, và cách tập từng phần.", "The order of work from inspection to orientation, and how to practise in parts."],
    steps: [
      ["Thứ tự: quan sát và chọn cách cầm, ghi nhớ cạnh, ghi nhớ góc, ghi nhớ hướng, đeo bịt mắt, giải cạnh, (parity nếu cần), giải góc, sửa hướng.", "Order: inspect and settle your grip, memorise edges, corners and orientation, put on the blindfold, solve edges, (parity if needed), solve corners, fix orientation."],
      ["Tập từng phần: chỉ ghi nhớ và giải cạnh, rồi chỉ góc, trước khi ghép cả hai. Mỗi lần tập, so khối với bài ghi nhớ để biết lỗi nằm ở đâu.", "Practise in parts: memorise and solve only edges, then only corners, before combining. After every attempt, compare the cube with your memo to see where the error was."],
      ["Mở lời giải BLD mẫu để xem bài ghi nhớ và từng 3-cycle của một scramble.", "Open the sample BLD solution to see the memo and every 3-cycle of a scramble."],
    ],
  },
  "bf-3style": {
    title: ["3-style và commutator", "3-style and commutators"],
    summary: ["Mỗi cặp chữ là một 3-cycle, nên số lần chạy gần giảm một nửa so với OP.", "Each pair of letters is a 3-cycle, roughly halving the number of algorithms compared with OP."],
    steps: [
      ["3-style: thay vì đổi từng mảnh, mỗi công thức đổi vòng ba mảnh (buffer, ô thứ nhất, ô thứ hai). Mỗi cặp chữ ghi nhớ là một lần chạy.", "3-style: instead of swapping one piece at a time, each algorithm cycles three pieces (buffer, first target, second target). Every memorised pair of letters is one execution."],
      ["Commutator [A, B] = A B A' B'. Khi A và B chỉ chạm nhau ở đúng một mảnh, kết quả là một 3-cycle sạch, các mảnh khác được trả về chỗ cũ.", "A commutator [A, B] = A B A' B'. When A and B touch each other on exactly one piece the result is a clean 3-cycle and everything else returns."],
      ["Ví dụ: [R U R', D] = R U R' D R U' R' D' đổi vòng ba góc; [M', U2] = M' U2 M U2 đổi vòng ba cạnh. Hãy thử trên khối ảo bên dưới.", "Examples: [R U R', D] = R U R' D R U' R' D' cycles three corners; [M', U2] = M' U2 M U2 cycles three edges. Try them on the virtual cube below."],
      ["Có thể chuyển dần: học 3-style cho cạnh trước, vẫn dùng OP cho góc, rồi đổi nốt. Tab Ôn tập có bộ BLD để luyện các case.", "You can switch gradually: learn 3-style for edges first, keep OP for corners, then switch those too. The Review tab has a BLD set to practise the cases."],
    ],
  },
  "bf-reliable": {
    title: ["Giảm lỗi và tăng tốc", "Fewer mistakes, more speed"],
    summary: ["Đo tỉ lệ thành công, tìm lỗi nằm ở pha nào, rồi mới ép tốc độ.", "Measure your success rate, find which phase the error is in, then push speed."],
    steps: [
      ["Ghi cả lượt DNF. Mục tiêu hợp lý trước khi ép tốc độ là thành công đều trên mười lượt gần nhất.", "Log DNFs too. A sensible goal before pushing speed is steady success over your last ten attempts."],
      ["Chia thời gian thành quan sát, ghi nhớ, thực thi. Khi DNF, so khối với bài ghi nhớ: nhớ sai chữ, đọc sai chu trình hay xoay nhầm?", "Split the time into inspection, memo and execution. After a DNF compare the cube with your memo: wrong letter, misread cycle or a slip in execution?"],
      ["Ghi nhớ chậm mà chắc, rồi mới rút ngắn. Thời gian thực thi sẽ giảm tự nhiên khi chuyển sang 3-style.", "Memorise slowly but surely and shorten later. Execution time drops naturally once you move to 3-style."],
    ],
  },

  // ───────────── 4×4 BLD ─────────────
  "b4-rules": {
    title: ["4×4 BLD: luật và khác biệt", "4×4 BLD: rules and differences"],
    summary: ["Best of 3, không có tâm cố định, thêm wing và tâm cần ghi nhớ.", "Best of 3, no fixed centres, plus wings and centres to memorise."],
    steps: [
      ["4×4 BLD thi theo định dạng Best of 3 (WCA 9b6). Mean of 3 chỉ được ghi nhận cho kỷ lục ngoài vòng thi.", "4×4 BLD uses Best of 3 (WCA 9b6). A Mean of 3 is only recognised for records outside the round format."],
      ["Nên có 3×3 BLD thành công ổn định trước: 4×4 BLD là 3×3 BLD cộng thêm wing và tâm.", "Have a steady 3×3 BLD first: 4×4 BLD is 3×3 BLD plus wings and centres."],
      ["4×4 không có tâm cố định, nên bạn phải ghi nhớ cả hướng của khối (ví dụ trắng trên, xanh lá trước) và giữ đúng hướng đó khi giải.", "The 4×4 has no fixed centres, so you memorise the cube's orientation too (for example white on top, green in front) and keep it while solving."],
    ],
  },
  "b4-pieces": {
    title: ["Các loại mảnh của 4×4 BLD", "Piece types in 4×4 BLD"],
    summary: ["8 góc, 24 wing và 24 tâm, mỗi loại một chuỗi ghi nhớ riêng.", "8 corners, 24 wings and 24 centres, each with its own memo."],
    steps: [
      ["Có 8 góc, 24 wing (mỗi cạnh gồm hai wing) và 24 tâm (bốn mảnh mỗi mặt). Wing và tâm đều có buffer riêng.", "There are 8 corners, 24 wings (each edge is two wings) and 24 centres (four per face). Wings and centres each have their own buffer."],
      ["Bốn tâm cùng màu giống hệt nhau, nên bạn chọn cách gán đích sao cho số lần đổi chỗ ít nhất và chẵn.", "The four centres of one colour are identical, so assign targets that keep the number of swaps small and even."],
      ["Mỗi loại mảnh được đọc thành chu trình riêng, rồi sửa bằng các commutator ở bài sau.", "Each piece type is read as its own cycles and then fixed with the commutators of the next lessons."],
    ],
  },
  "b4-exec": {
    title: ["Thực thi wing, góc và tâm", "Executing wings, corners and centres"],
    summary: ["Dùng 3-cycle cho từng loại mảnh, theo một thứ tự cố định.", "Use 3-cycles for each piece type in a fixed order."],
    steps: [
      ["Mỗi cặp ô trong chuỗi là một 3-cycle: buffer, ô thứ nhất, ô thứ hai. Công thức là commutator đã học ở Reduction, bọc bởi một chuỗi chuẩn bị.", "Every pair of spots in a chain is one 3-cycle: buffer, first, second. The formula is a commutator from Reduction wrapped in a setup."],
      ["Thứ tự gợi ý: parity trước (nếu cần), wing, góc rồi xoắn góc, cuối cùng là tâm.", "A suggested order: parity first (if needed), then wings, corners and corner twists, and centres last."],
      ["Thử các 3-cycle wing và tâm bên dưới trên khối 4×4 ảo trước khi dùng chúng khi bịt mắt.", "Try the wing and centre 3-cycles below on the virtual 4×4 before using them blindfolded."],
    ],
  },
  "b4-parity": {
    title: ["Parity trong 4×4 BLD", "Parity in 4×4 BLD"],
    summary: ["Khi số hoán vị lẻ, một 3-cycle không đủ và cần công thức parity.", "When a permutation is odd, 3-cycles are not enough and a parity algorithm is needed."],
    steps: [
      ["Parity xuất hiện khi số hoán vị góc hoặc wing là số lẻ. Khi đó không thể chỉ dùng 3-cycle.", "Parity shows up when the corner or wing permutation is odd. Then 3-cycles alone cannot finish the cube."],
      ["Công thức parity bên dưới đổi hai góc và hai wing. Hãy sửa parity trước rồi mới ghi nhớ phần còn lại để chu trình tính đúng.", "The parity algorithm below swaps two corners and two wings. Fix parity first, then memorise the rest so the cycles come out right."],
      ["Tập công thức này đến khi tay chạy không do dự; một lần chạy nhầm là DNF.", "Drill it until your hands run it without hesitation; one slip is a DNF."],
    ],
  },
  "b4-practice": {
    title: ["Luyện 4×4 BLD", "Practising 4×4 BLD"],
    summary: ["Tập từng loại mảnh, rồi ghép dần và ghi lượt vào Bấm giờ.", "Practise one piece type at a time, then combine and log solves in the Timer."],
    steps: [
      ["Tập riêng: chỉ wing, chỉ góc, chỉ tâm, mỗi loại cho đến khi sửa đúng. Sau đó ghép hai loại, rồi cả ba.", "Practise separately: wings only, corners only, centres only, until each is correct. Then combine two types, then all three."],
      ["Ghi mọi lượt (cả DNF) ở Bấm giờ với event 4×4 BLD. Mốc đầu tiên là một lượt thành công.", "Log every attempt (DNFs too) in the Timer with the 4×4 BLD event. The first goal is one successful attempt."],
      ["Mở lời giải 4×4 BLD mẫu để xem dòng Ghi nhớ của từng giai đoạn.", "Open the sample 4×4 BLD solution to see the Memo line of every stage."],
    ],
  },

  // ───────────── 5×5 BLD ─────────────
  "b5-rules": {
    title: ["5×5 BLD: luật và khác biệt", "5×5 BLD: rules and differences"],
    summary: ["Best of 3, có tâm cố định, nhưng nhiều loại mảnh hơn.", "Best of 3, fixed centres, but more piece types."],
    steps: [
      ["5×5 BLD thi theo định dạng Best of 3 (WCA 9b6). Mean of 3 chỉ được ghi nhận cho kỷ lục ngoài vòng thi.", "5×5 BLD uses Best of 3 (WCA 9b6). A Mean of 3 is only recognised for records outside the round format."],
      ["Nên có 3×3 BLD và 4×4 BLD ổn định trước vì 5×5 BLD dùng lại gần như mọi kỹ thuật của chúng.", "Have steady 3×3 and 4×4 BLD first, because 5×5 BLD reuses almost all of their techniques."],
      ["Khác 4×4: tâm giữa của mỗi mặt cố định nên màu mặt được biết ngay, không cần ghi nhớ hướng khối.", "Unlike the 4×4 the middle centre of every face is fixed, so face colours are known and you do not memorise the cube's orientation."],
    ],
  },
  "b5-pieces": {
    title: ["Các loại mảnh của 5×5 BLD", "Piece types in 5×5 BLD"],
    summary: ["Góc, wing, cạnh giữa (midge), tâm X và tâm T.", "Corners, wings, midges, X centres and T centres."],
    steps: [
      ["Có năm loại mảnh: góc, wing, cạnh giữa (midge), tâm X và tâm T. Mỗi loại không bao giờ đổi chỗ sang loại khác.", "There are five piece types: corners, wings, midges, X centres and T centres. A piece never changes into another type."],
      ["Mỗi loại có chuỗi ghi nhớ riêng và buffer riêng. Cạnh giữa và góc cũng cần sửa hướng sau khi hoán vị.", "Each type has its own memo chain and buffer. Midges and corners also need their orientation fixed after permutation."],
      ["Các 3-cycle cho tâm X và cạnh giữa nằm ở bên dưới để bạn thử trên khối 5×5 ảo.", "The 3-cycles for X centres and midges are below so you can try them on the virtual 5×5."],
    ],
  },
  "b5-exec": {
    title: ["Thực thi 5×5 BLD", "Executing 5×5 BLD"],
    summary: ["Thứ tự các loại mảnh và cách quản lý một bài ghi nhớ dài.", "The order of piece types and how to manage a long memo."],
    steps: [
      ["Thứ tự gợi ý: parity (nếu cần), wing, cạnh giữa và lật cạnh, góc và xoắn góc, tâm X rồi tâm T.", "A suggested order: parity (if needed), wings, midges and edge flips, corners and twists, then X centres and T centres."],
      ["Bốn tâm cùng màu giống hệt nhau, nên chọn cách gán đích sao cho số lần đổi chẵn.", "The four centres of one colour are identical, so choose targets that keep the number of swaps even."],
      ["Chia bài ghi nhớ thành nhiều đoạn gắn với các điểm khác nhau trên lộ trình trí nhớ, và ghi nhớ từng loại mảnh tách biệt.", "Split the memo into chunks tied to different points of your memory route and memorise each piece type separately."],
    ],
  },
  "b5-practice": {
    title: ["Luyện 5×5 BLD", "Practising 5×5 BLD"],
    summary: ["Tập từng loại mảnh, ghi lượt vào Bấm giờ.", "Practise one piece type at a time and log solves in the Timer."],
    steps: [
      ["Tập từng loại mảnh riêng cho đến khi sửa đúng, rồi ghép dần. Đừng thử cả khối khi các loại riêng lẻ còn sai.", "Practise each piece type on its own until it is correct, then combine them. Do not attempt the whole cube while single types still fail."],
      ["Ghi mọi lượt (cả DNF) ở Bấm giờ với event 5×5 BLD. Mốc đầu tiên là một lượt thành công.", "Log every attempt (DNFs too) in the Timer with the 5×5 BLD event. The first goal is one successful attempt."],
      ["Mở lời giải 5×5 BLD mẫu để xem bài ghi nhớ của từng giai đoạn.", "Open the sample 5×5 BLD solution to see the memo of every stage."],
    ],
  },

  // ───────────── 3×3 MBLD ─────────────
  "mb-rules": {
    title: ["Luật Multi-Blind", "Multi-Blind rules"],
    summary: ["Giải nhiều khối BLD trong một lượt; điểm là số khối đúng trừ số khối sai.", "Solve several cubes BLD in one attempt; score is solved minus unsolved."],
    steps: [
      ["Bạn chọn số khối cần thử (ít nhất hai), ghi nhớ tất cả, rồi bịt mắt giải lần lượt. Thi đấu theo định dạng Best of 1, 2 hoặc 3 (WCA 9b5).", "You choose how many cubes to attempt (at least two), memorise all of them, then solve blindfolded one after another. Rounds are Best of 1, 2 or 3 (WCA 9b5)."],
      ["Điểm = số khối giải đúng trừ số khối sai. Hiệu nhỏ hơn 0, hoặc chỉ đúng một khối, là DNF (WCA 9f12c).", "Score = cubes solved minus cubes unsolved. A difference below 0, or only one cube solved, is a DNF (WCA 9f12c)."],
      ["Điểm bằng nhau thì thời gian ngắn hơn thắng, rồi đến ít khối sai hơn. Thời gian được cắt xuống giây nguyên (WCA 9f2).", "Equal scores are decided by the shorter time, then by fewer unsolved cubes. Times are truncated to whole seconds (WCA 9f2)."],
      ["Giới hạn thời gian phụ thuộc số khối (khoảng mười phút mỗi khối, tối đa một giờ). Đọc điều H của Quy định WCA để biết con số hiện hành.", "The time limit depends on the number of cubes (about ten minutes per cube, up to one hour). Read article H of the WCA Regulations for the current figures."],
    ],
  },
  "mb-prereq": {
    title: ["Cần có gì trước khi tập", "What you need first"],
    summary: ["3×3 BLD thành công ổn định và một cách ghi nhớ nhanh.", "Steady 3×3 BLD and a fast way to memorise."],
    steps: [
      ["Nền tảng là 3×3 BLD thành công đều (xem lộ trình 3×3 BLD). Multi-Blind chỉ là làm việc đó nhiều lần liên tiếp.", "The base is steady 3×3 BLD (see the 3×3 BLD roadmap). Multi-Blind is simply doing that many times in a row."],
      ["Điểm yếu thường không nằm ở lúc giải mà ở bộ nhớ: bạn cần giữ nhiều bài ghi nhớ cùng lúc trong thời gian dài.", "The weak spot is rarely the solving; it is memory: you must hold several memos at once for a long time."],
      ["Bắt đầu với hai khối, chỉ tăng số khối khi hai khối thành công đều.", "Start with two cubes and add more only when two cubes succeed consistently."],
    ],
  },
  "mb-memory": {
    title: ["Ghi nhớ nhiều khối", "Memorising several cubes"],
    summary: ["Lộ trình trí nhớ, hình ảnh cho từng cặp chữ, và thứ tự khối.", "Memory routes, an image for every letter pair, and the cube order."],
    steps: [
      ["Dùng lộ trình trí nhớ (memory palace): mỗi khối chiếm một đoạn riêng, mỗi cặp chữ là một hình ảnh đặt tại một điểm của đoạn đó.", "Use a memory route (memory palace): each cube gets its own stretch, and every letter pair becomes an image placed at one point of it."],
      ["Giữ một thứ tự khối cố định (ví dụ xếp theo hàng) để lúc giải không nhầm khối nào là khối nào.", "Keep a fixed cube order (for example in a row) so you never confuse which cube is which while solving."],
      ["Ghi nhớ từng khối đến hết cả cạnh, góc và hướng rồi mới sang khối tiếp theo, đừng bỏ dở giữa chừng.", "Memorise each cube completely, edges, corners and orientation, before the next; do not leave one half done."],
    ],
  },
  "mb-solve": {
    title: ["Giải nhiều khối", "Solving several cubes"],
    summary: ["Giải lần lượt từng khối, giữ nhịp, và quyết định khi quên một khối.", "Solve cube by cube, keep your pace, and decide what to do when you forget one."],
    steps: [
      ["Giải từng khối theo thứ tự đã ghi nhớ và gọi lại bài ghi nhớ của khối đó ngay trước khi giải nó.", "Solve cubes in the memorised order and recall each memo right before solving that cube."],
      ["Một khối sai trừ một điểm và một khối đúng cộng một điểm. Nếu chắc chắn đã quên một khối, bỏ nó thay vì làm bừa để không làm hỏng các khối khác.", "A wrong cube costs a point and a right one earns a point. If you are sure you have forgotten a cube, drop it rather than guess so it cannot disturb the others."],
      ["Đừng tăng tốc khi đã ghi nhớ xong: một lượt xoay nhầm làm hỏng cả khối.", "Do not rush after memorising: one wrong turn ruins that whole cube."],
    ],
  },
  "mb-strategy": {
    title: ["Chọn số khối và luyện tập", "Choosing the cube count and practising"],
    summary: ["Điểm kỳ vọng dương khi tỉ lệ đúng trên 50%, nhưng DNF nếu hiệu âm.", "Expected score is positive above 50% success, but a negative difference is a DNF."],
    steps: [
      ["Mỗi khối có tỉ lệ đúng p cho điểm kỳ vọng 2p − 1. Chỉ thêm khối khi tỉ lệ đúng đủ cao so với rủi ro DNF.", "Each cube with success rate p has an expected score of 2p − 1. Only add cubes when your success rate is high enough for the risk of a DNF."],
      ["Tăng dần: 2 khối, rồi 3, 4, 5. Ở mỗi mức, đạt thành công đều rồi mới tăng.", "Increase gradually: 2 cubes, then 3, 4, 5. Reach steady success at each level before moving up."],
      ["Ôn lại ngay sau khi giải để rút kinh nghiệm: khối nào sai, sai ở loại mảnh nào, và lúc ghi nhớ hay lúc thực thi.", "Review right after each attempt: which cube was wrong, in which piece type, and whether it was memo or execution."],
      ["Ghi lượt ở Bấm giờ với event 3×3 MBLD để theo dõi tiến độ.", "Log attempts in the Timer with the 3×3 MBLD event to follow your progress."],
    ],
  },

  // ───────────── 3×3 FMC ─────────────
  "fm-rules": {
    title: ["Luật Fewest Moves", "Fewest Moves rules"],
    summary: ["Một giờ để tìm lời giải ngắn nhất trên giấy.", "One hour to find the shortest solution on paper."],
    steps: [
      ["Bạn nhận một scramble và tìm lời giải ngắn nhất, viết ra giấy. Thi đấu theo định dạng Best of 1, Best of 2 hoặc Mean of 3 (WCA 9b4); lời giải ngắn hơn là kết quả tốt hơn.", "You get a scramble and write down the shortest solution you can find. Rounds are Best of 1, Best of 2 or Mean of 3 (WCA 9b4); a shorter solution is a better result."],
      ["Giới hạn thông thường là 60 phút và 80 nước. Hãy đọc điều E của Quy định WCA để biết con số hiện hành.", "The usual limits are 60 minutes and 80 moves. Read article E of the WCA Regulations for the current figures."],
      ["Không có đồng hồ bấm: toàn bộ giờ là thời gian suy nghĩ. Bạn có thể dùng khối thật (không có scramble) và giấy bút để thử.", "There is no stopwatch: the whole hour is thinking time. You may use a physical cube and paper to experiment."],
    ],
  },
  "fm-notation": {
    title: ["Cách đếm nước (OBTM)", "Counting moves (OBTM)"],
    summary: ["Mỗi nước mặt hoặc nước lớp ngoài tính 1, xoay cả khối tính 0.", "Every face or outer-block move counts 1, whole-cube rotations count 0."],
    steps: [
      ["Quy định WCA định nghĩa Outer Block Turn Metric (OBTM): mỗi nước mặt (R, R', R2) và nước lớp ngoài (Rw) tính 1 nước, xoay cả khối (x, y, z) tính 0 (WCA 12a5).", "The WCA Regulations define the Outer Block Turn Metric (OBTM): every face move (R, R', R2) and outer-block move (Rw) counts as 1, whole-cube rotations (x, y, z) count as 0 (WCA 12a5)."],
      ["Các lát giữa (M, E, S) không phải nước lớp ngoài, nên được tính bằng số nước lớp ngoài tương đương, thường là 2.", "The middle slices (M, E, S) are not outer-block moves, so they count as the equivalent outer-block moves, usually 2."],
      ["R2 và R' đều tính 1 nước, nên R R thành R2 và R R' tự triệt tiêu là cách rút ngắn thường gặp nhất.", "R2 and R' both count as 1, so merging R R into R2 and cancelling R R' are the most common ways to shorten a solution."],
    ],
  },
  "fm-eo": {
    title: ["Bước 1: EO (định hướng cạnh)", "Step 1: EO (edge orientation)"],
    summary: ["Làm mọi cạnh đúng hướng theo một trục để rút gọn bài toán.", "Orient every edge relative to one axis to reduce the problem."],
    steps: [
      ["Chọn một trục (ví dụ F/B). Một cạnh là 'tốt' hay 'xấu' tuỳ theo việc nó có cần nước F hoặc B để đưa về đúng hướng hay không; số cạnh xấu luôn chẵn.", "Pick an axis (for example F/B). An edge is 'good' or 'bad' depending on whether it needs an F or B move to be put right; the number of bad edges is always even."],
      ["EO tìm một chuỗi ngắn (thường khoảng 4 đến 6 nước) làm mọi cạnh tốt. Sau EO, các nước U, D, R, L giữ nguyên hướng cạnh.", "EO finds a short sequence (usually about 4 to 6 moves) that makes every edge good. After EO, U, D, R and L moves keep the edge orientation."],
      ["Thử EO trên cả ba trục và cả scramble nghịch đảo (NISS, bài sau) rồi chọn bản cho nhiều khả năng đi tiếp nhất.", "Try EO on all three axes and on the inverse scramble (NISS, a later lesson) and pick the one that leads on best."],
    ],
  },
  "fm-dr": {
    title: ["Bước 2: DR (domino reduction)", "Step 2: DR (domino reduction)"],
    summary: ["Định hướng góc và đưa cạnh giữa về lát giữa, chỉ còn các nước domino.", "Orient the corners and put the middle edges in the middle slice, leaving only domino moves."],
    steps: [
      ["Sau EO, bước DR định hướng cả tám góc theo trục U/D và đưa bốn cạnh của lát E về lát E.", "After EO, the DR step orients all eight corners along the U/D axis and puts the four E-slice edges into the E slice."],
      ["Sau DR, khối thuộc nhóm domino: chỉ cần các nước U, D, R2, L2, F2, B2 để giải xong.", "After DR the cube is in the domino group: the moves U, D, R2, L2, F2, B2 are enough to finish."],
      ["Kết hợp EO và DR là quy trình đáng tin cậy nhất để có một lời giải khá tốt trong một giờ; bạn có thể dùng lại nhiều lần với các hướng khác nhau.", "EO followed by DR is the most reliable way to get a good solution within an hour; you can repeat it from several starting points."],
    ],
  },
  "fm-finish": {
    title: ["Bước 3: hoàn thành từ domino", "Step 3: finishing from domino"],
    summary: ["Dùng nhóm nước hạn chế để giải nốt, rồi rút gọn.", "Use the restricted move set to finish, then shorten."],
    steps: [
      ["Từ domino, bạn giải bằng U, D, R2, L2, F2, B2. Thường chia thành hai phần: đưa khối về trạng thái chỉ còn nửa vòng (HTR) rồi giải nốt.", "From domino you solve with U, D, R2, L2, F2, B2. It is usually done in two parts: reduce to a state needing only half turns (HTR), then finish."],
      ["Ghi lại mọi lời giải thử vào giấy cùng số nước để so sánh; luôn giữ một lời giải hoàn chỉnh trong tay trước khi tìm cách ngắn hơn.", "Write every candidate solution on paper with its length for comparison; always keep one complete solution in hand before looking for a shorter one."],
      ["Dành 10 phút cuối để kiểm tra lại lời giải bằng cách chạy nó trên khối thật: một nước viết nhầm là bỏ cả bài.", "Spend the last 10 minutes checking the solution by running it on a real cube: one mistyped move voids the whole attempt."],
    ],
  },
  "fm-insertions": {
    title: ["Skeleton, insertion, NISS và premove", "Skeletons, insertions, NISS and premoves"],
    summary: ["Tìm lời giải gần xong rồi chèn commutator để làm nó xong và ngắn hơn.", "Find a nearly finished solution, then insert commutators to finish it shorter."],
    steps: [
      ["Skeleton là lời giải còn thiếu vài mảnh (thường ba mảnh sai). Insertion là chèn một commutator (3-cycle) vào một chỗ trong skeleton sao cho các nước cạnh nhau triệt tiêu.", "A skeleton is a solution that leaves a few pieces unsolved (usually three). An insertion places a commutator (a 3-cycle) at some point of the skeleton so neighbouring moves cancel."],
      ["NISS (Normal-Inverse Scramble Switch): bạn có thể làm việc trên scramble hoặc scramble nghịch đảo, vì lời giải của cái này đảo lại là lời giải của cái kia.", "NISS (Normal-Inverse Scramble Switch): you can work on the scramble or on its inverse, because a solution of one, inverted, solves the other."],
      ["Premove là nước đặt trước scramble (và đảo lại ở cuối lời giải) để thử một cách mở đầu khác mà không đổi quy trình.", "A premove is a move placed before the scramble (and undone at the end of the solution) to try a different start without changing the procedure."],
      ["Một lời giải dài 30 nước thường có vài chỗ chèn được; thử mọi vị trí chèn của một commutator thay vì chỉ ở cuối.", "A 30-move solution usually has several places for insertions; try every insertion point of a commutator instead of only the end."],
    ],
  },
  "fm-practice": {
    title: ["Kế hoạch luyện FMC", "An FMC practice plan"],
    summary: ["Luyện từng bước, ghi lại số nước, và giảm dần.", "Practise step by step, record the length and bring it down gradually."],
    steps: [
      ["Bắt đầu không giới hạn thời gian: luyện EO và DR riêng cho đến khi tìm được chúng đều đặn.", "Start without a time limit: practise EO and DR separately until you find them reliably."],
      ["Mỗi tuần làm một đến hai lượt đủ một giờ, ghi số nước và quy trình bạn dùng.", "Do one or two full one-hour attempts a week and note the length and the procedure you used."],
      ["Mục tiêu đầu tiên là có đủ một lời giải hợp lệ trong giờ đầu tiên rồi mới giảm số nước; một lời giải dài nhưng đúng luôn tốt hơn bài bỏ trống.", "The first goal is to hand in a valid solution within the hour and only then cut the length; a long correct solution always beats an empty sheet."],
    ],
  },

  // ───────────── Pyraminx ─────────────
  "py-intro": {
    title: ["Pyraminx gồm những gì", "What the Pyraminx is made of"],
    summary: ["Tip, axial và cạnh: chỉ thực sự cần giải sáu cạnh.", "Tips, axials and edges: only the six edges really need solving."],
    steps: [
      ["Pyraminx có 4 tip (đỉnh nhỏ), 4 axial (mảnh ở đỉnh lớn) và 6 cạnh.", "The Pyraminx has 4 tips (small vertices), 4 axials (the pieces at the big vertices) and 6 edges."],
      ["Tip xoay độc lập và không ảnh hưởng các mảnh khác, nên có thể xoay chúng ở đầu hoặc cuối lượt giải.", "Tips turn independently and do not affect other pieces, so you can turn them at the start or the end of a solve."],
      ["Axial xoay riêng để khớp màu, nên sau khi căn axial chỉ còn 6 cạnh cần giải: 11.520 vị trí, so với 75.582.720 vị trí cả khối.", "Axials turn separately to line up their colours, so once they are aligned only the 6 edges remain: 11,520 positions, against 75,582,720 for the whole puzzle."],
      ["Không tính tip, mọi trạng thái giải được trong tối đa 11 nước (God's number).", "Ignoring tips, every state can be solved in at most 11 moves (God's number)."],
    ],
  },
  "py-notation": {
    title: ["Ký hiệu Pyraminx", "Pyraminx notation"],
    summary: ["U, L, R, B xoay đỉnh cùng lớp dưới nó; chữ thường chỉ xoay tip.", "U, L, R, B turn a vertex with its layer; lowercase turns only the tip."],
    steps: [
      ["Chữ hoa U, L, R, B xoay đỉnh tương ứng cùng lớp thứ hai (tip và axial) 120° theo chiều kim đồng hồ khi nhìn vào đỉnh. Dấu ' là ngược chiều.", "Uppercase U, L, R, B turn the matching vertex together with its second layer (tip and axial) 120° clockwise looking at the vertex. A prime is anticlockwise."],
      ["Chữ thường u, l, r, b chỉ xoay tip. Scramble WCA thường kết thúc bằng các nước tip.", "Lowercase u, l, r, b turn only the tip. WCA scrambles often end with tip moves."],
      ["Chạm vào từng nước bên dưới để xem khối quay.", "Tap each move below to watch the puzzle turn."],
    ],
  },
  "py-start": {
    title: ["Bước 1: căn axial và đặt các cạnh đầu", "Step 1: align axials and place the first edges"],
    summary: ["Khớp màu axial, rồi đặt từng cạnh vào chỗ giữa hai axial tương ứng.", "Match the axial colours, then put each edge between its two axials."],
    steps: [
      ["Xoay từng đỉnh (U, L, R, B) cho axial của nó cùng màu với mặt xung quanh. Việc này chỉ đổi hướng axial, không đổi chỗ cạnh nào.", "Turn each vertex (U, L, R, B) until its axial matches the faces around it. This only reorients the axial and moves no edge into a new place."],
      ["Chọn một đỉnh làm 'đỉnh trên' và đưa lần lượt ba cạnh nối nó với ba axial còn lại về đúng chỗ, bằng cách xoay đỉnh dưới để đưa cạnh lại gần rồi chèn lên bằng R U R' hoặc L' U' L.", "Pick one vertex as the 'top' and bring the three edges linking it to the other axials home in turn, by turning the bottom vertex to bring an edge near and then inserting it with R U R' or L' U' L."],
      ["Mỗi cạnh đặt xong không được phá khi làm cạnh sau; nếu phá, hoàn lại bằng đúng các nước vừa làm rồi thử cách khác.", "Never undo a finished edge for the next one; if you do, undo it with exactly the moves you just made and try another way."],
    ],
  },
  "py-edges": {
    title: ["Bước 2: ba cạnh cuối", "Step 2: the last three edges"],
    summary: ["Hai kiểu công thức: đổi vòng ba cạnh, và đổi vòng kèm lật hai cạnh.", "Two kinds of algorithms: cycling three edges, and cycling with two flips."],
    steps: [
      ["Ba cạnh cuối hoặc đã đúng, hoặc cần đổi vòng, hoặc cần lật. Nhận ra loại nào cần là nửa bài toán.", "The last three edges are either right, or need a cycle, or need flipping. Telling which is half the problem."],
      ["U R U' R' đổi vòng ba cạnh mà không đổi hướng cạnh nào, và R U R' U' làm ngược lại. Cả hai chỉ đổi cạnh, không đổi axial hay tip.", "U R U' R' cycles three edges without changing any orientation, and R U R' U' does the reverse. Both move only edges, not axials or tips."],
      ["R' L R L' đổi vòng ba cạnh và lật hai trong số chúng. Dùng nó khi hai cạnh cuối đang bị lật.", "R' L R L' cycles three edges and flips two of them. Use it when two of the last edges are flipped."],
      ["Mỗi công thức lặp ba lần là trở về trạng thái ban đầu, nên nếu chạy quá tay bạn chỉ cần chạy thêm vài lần để về đúng.", "Each of these algorithms repeated three times returns to the start, so if you overshoot just run it again to get there."],
    ],
  },
  "py-full": {
    title: ["Một lượt giải hoàn chỉnh", "A complete solve"],
    summary: ["Tip, axial, ba cạnh đầu, ba cạnh cuối, rồi tip lần cuối.", "Tips, axials, the first three edges, the last three edges, then tips again."],
    steps: [
      ["Thứ tự: căn axial, đặt các cạnh đầu, xử lý ba cạnh cuối, rồi xoay tip về đúng chỗ. Tip có thể làm ngay từ đầu nếu bạn thích.", "Order: align axials, place the first edges, handle the last three edges, then turn the tips home. You can do the tips at the start if you prefer."],
      ["Mở lời giải Pyraminx mẫu để xem một lượt giải được chia giai đoạn.", "Open the sample Pyraminx solution to see a solve split into stages."],
      ["Ghi lượt ở Bấm giờ với event Pyraminx; mốc đầu tiên là 5 lần liên tiếp dưới 90 giây.", "Log solves in the Timer with the Pyraminx event; the first goal is 5 consecutive solves under 90 seconds."],
    ],
  },
  "py-methods": {
    title: ["Top-First, Keyhole và L4E", "Top-First, Keyhole and L4E"],
    summary: ["Ba hướng nâng cao cho cùng một khối.", "Three advanced approaches to the same puzzle."],
    steps: [
      ["Top-First: giải cả lớp trên trực giác, rồi dùng hai công thức đổi vòng ba cạnh (thuận và ngược chiều) cho phần dưới.", "Top-First: solve the whole top layer intuitively, then use two 3-cycle algorithms (clockwise and anticlockwise) for the bottom."],
      ["Keyhole: đặt một cạnh dưới trước, chèn các cạnh lớp trên qua chỗ trống (keyhole), rồi đóng bằng cạnh dưới cuối cùng. Cần ít công thức hơn L4E.", "Keyhole: place one bottom edge first, insert the top-layer edges through the empty slot (the keyhole), then close with the last bottom edge. It needs fewer algorithms than L4E."],
      ["L4E (Last 4 Edges): sau tip và 'V' (một axial cùng hai cạnh), bốn cạnh còn lại được giải bằng một công thức duy nhất. Có khoảng 30 trường hợp nhưng nhiều trường hợp đối xứng nên cần học chừng 12 công thức.", "L4E (Last 4 Edges): after the tips and a 'V' (one axial with two edges), the other four edges are solved with a single algorithm. There are about 30 cases but many are mirrors, so around 12 algorithms are needed."],
      ["Hãy giỏi phương pháp cơ bản trước; sau đó Top-First là bước chuyển nhẹ nhất, L4E là hướng tốc độ.", "Master the beginner method first; Top-First is then the lightest switch and L4E is the speed route."],
    ],
  },
  "py-review": {
    title: ["Luyện L4E trong Ôn tập", "Drill L4E in Review"],
    summary: ["Ôn các trường hợp tầng cuối và L4E với khối 3D.", "Review last-layer and L4E cases with a 3D puzzle."],
    steps: [
      ["Mở tab Ôn tập, loại Pyraminx, để xem các trường hợp LL và L4E trên khối 3D.", "Open the Review tab, Pyraminx lane, to see the LL and L4E cases on a 3D puzzle."],
      ["Học vài trường hợp mới mỗi ngày và lặp lại khi đến hạn; đừng học dồn.", "Learn a few new cases a day and repeat them when due; do not cram."],
    ],
  },
  "py-speed": {
    title: ["Tăng tốc Pyraminx", "Building Pyraminx speed"],
    summary: ["Nhìn trước, ít khoảng dừng, ghi lượt ở Bấm giờ.", "Look ahead, fewer pauses, log solves in the Timer."],
    steps: [
      ["Dùng thời gian quan sát để lên kế hoạch cho hai cạnh đầu và vị trí 'V'.", "Use inspection to plan the first two edges and the 'V' position."],
      ["Tập nhận ra trường hợp tầng cuối ngay khi còn đang làm bước trước để không bị dừng giữa chừng.", "Practise recognising the last-layer case while still finishing the previous step so you do not stop in between."],
      ["Mục tiêu Ao5 dưới 10 giây ở event Pyraminx trong Bấm giờ.", "Aim for an Ao5 under 10 seconds in the Pyraminx event of the Timer."],
    ],
  },

  // ───────────── Skewb ─────────────
  "sk-intro": {
    title: ["Skewb gồm những gì", "What the Skewb is made of"],
    summary: ["Tám góc, sáu tâm, và mỗi lượt xoay một nửa khối.", "Eight corners, six centres, and every turn rotates half the cube."],
    steps: [
      ["Skewb có 8 góc và 6 tâm. Bốn góc không đổi chỗ so với nhau (chỉ xoắn), còn bốn góc kia và sáu tâm đổi chỗ khi xoay.", "The Skewb has 8 corners and 6 centres. Four corners never move relative to each other (they only twist), while the other four corners and the six centres move."],
      ["Mỗi lượt xoay một nửa khối quanh một góc 120°, nên tâm cũng đổi chỗ chứ không đứng yên như ở 3×3.", "Each move turns half the cube about a corner by 120°, so the centres move too, unlike on the 3×3."],
      ["Có 3.149.280 trạng thái và mọi trạng thái giải được trong tối đa 11 nước.", "There are 3,149,280 states and every state can be solved in at most 11 moves."],
    ],
  },
  "sk-notation": {
    title: ["Ký hiệu Skewb và trigger", "Skewb notation and triggers"],
    summary: ["R, L, U, B là bốn góc có thể xoay; thử các trigger bốn nước.", "R, L, U, B are the four corners you can turn; try the four-move triggers."],
    steps: [
      ["Bốn chữ R, L, U, B là các góc dùng để xoay (chuẩn WCA), mỗi lượt 120° theo chiều kim đồng hồ khi nhìn vào góc đó; dấu ' là ngược chiều.", "The letters R, L, U and B name the corners you turn (WCA standard), each a 120° clockwise turn looking at that corner; a prime is anticlockwise."],
      ["Hầu hết công thức Skewb là các trigger bốn nước như R U' R' U và U R U' R'; mỗi trigger lặp sáu lần thì khối trở về trạng thái cũ.", "Most Skewb algorithms are four-move triggers such as R U' R' U and U R U' R'; repeating a trigger six times returns the puzzle to the start."],
      ["Chạm vào từng nước và trigger bên dưới để xem khối quay.", "Tap each move and trigger below to watch the puzzle turn."],
    ],
  },
  "sk-beginner": {
    title: ["Phương pháp Sarah cho người mới", "Sarah's method for beginners"],
    summary: ["Bốn bước: mặt đầu, các góc còn lại, tâm U, các tâm còn lại.", "Four steps: first face, remaining corners, U centre, remaining centres."],
    steps: [
      ["Bước 1: giải mặt đầu tiên. Góc cuối của mặt đôi khi phải tạm tháo một góc đã xong ra rồi đưa lại.", "Step 1: solve the first face. The last corner of the face sometimes needs you to temporarily remove a solved corner and put it back."],
      ["Bước 2: giải các góc còn lại bằng các trigger bốn nước.", "Step 2: solve the remaining corners with four-move triggers."],
      ["Bước 3: giải tâm U bằng sledgehammer và hedgeslammer (xoay cả khối y2 nếu cần).", "Step 3: solve the U centre with the sledgehammer and the hedgeslammer (a y2 rotation if needed)."],
      ["Bước 4: giải các tâm còn lại bằng cùng các công thức sau khi xoay khối (z hoặc z').", "Step 4: solve the remaining centres with the same algorithms after rotating the cube (z or z')."],
    ],
  },
  "sk-full": {
    title: ["Một lượt giải hoàn chỉnh", "A complete solve"],
    summary: ["Mở lời giải mẫu và ghi lượt ở Bấm giờ.", "Open the sample solution and log solves in the Timer."],
    steps: [
      ["Mở lời giải Skewb mẫu để xem một lượt giải được chia giai đoạn.", "Open the sample Skewb solution to see a solve split into stages."],
      ["Ghi lượt ở Bấm giờ với event Skewb; mốc đầu tiên là 5 lần liên tiếp dưới 90 giây.", "Log solves in the Timer with the Skewb event; the first goal is 5 consecutive solves under 90 seconds."],
    ],
  },
  "sk-intermediate": {
    title: ["Sarah Intermediate", "Sarah's Intermediate"],
    summary: ["Giải mặt đầu, rồi cả mặt đối diện bằng mười trường hợp, rồi các tâm còn lại.", "Solve the first face, then the opposite face with ten cases, then the remaining centres."],
    steps: [
      ["Bước 1: giải mặt đầu tiên như phương pháp cho người mới.", "Step 1: solve the first face as in the beginner method."],
      ["Bước 2: giải mặt đối diện (cả góc lẫn tâm U) trong một bước, với mười trường hợp chia thành ba nhóm; nhóm 2 và 3 đưa về nhóm 1.", "Step 2: solve the opposite face (corners and the U centre) in one step, with ten cases in three categories; categories 2 and 3 reduce to category 1."],
      ["Bước 3: giải các tâm còn lại như phương pháp cho người mới.", "Step 3: solve the remaining centres as in the beginner method."],
    ],
  },
  "sk-advanced": {
    title: ["Sarah Advanced và Ôn tập", "Sarah's Advanced and Review"],
    summary: ["Giải một mặt rồi toàn bộ phần còn lại bằng một công thức.", "Solve a face, then everything else with a single algorithm."],
    steps: [
      ["Advanced chỉ còn hai bước: giải một mặt, rồi giải phần còn lại (góc và tâm) bằng một công thức duy nhất. Tập công thức này gồm hơn một trăm trường hợp nên cần học dần.", "Advanced has only two steps: solve a face, then solve the rest (corners and centres) with one algorithm. The set holds over a hundred cases, so learn it gradually."],
      ["Mở tab Ôn tập, loại Skewb, để xem các trigger Intermediate và công thức Advanced trên khối 3D và ôn theo lịch.", "Open the Review tab, Skewb lane, to see the Intermediate triggers and Advanced algorithms on a 3D puzzle and review them on a schedule."],
      ["Mục tiêu Ao5 dưới 15 giây ở event Skewb trong Bấm giờ.", "Aim for an Ao5 under 15 seconds in the Skewb event of the Timer."],
    ],
  },

  // ───────────── Megaminx ─────────────
  "mx-intro": {
    title: ["Megaminx gồm những gì", "What the Megaminx is made of"],
    summary: ["Mười hai mặt ngũ giác, 20 góc, 30 cạnh, 12 tâm cố định.", "Twelve pentagonal faces, 20 corners, 30 edges and 12 fixed centres."],
    steps: [
      ["Megaminx có 12 mặt ngũ giác, 12 tâm (cố định như tâm 3×3), 30 cạnh và 20 góc.", "The Megaminx has 12 pentagonal faces, 12 centres (fixed like the 3×3's), 30 edges and 20 corners."],
      ["Vì tâm cố định nên màu mỗi mặt biết ngay; bạn chỉ cần xếp cạnh và góc về đúng chỗ.", "Because the centres are fixed every face colour is known; you only place edges and corners."],
      ["Khối có khoảng 10^68 trạng thái; không thể giải bằng công thức cho từng trạng thái, nên phương pháp là giải theo lớp rồi dùng các công thức tầng cuối.", "The puzzle has about 10^68 states, so no algorithm per state is possible; the method is to solve layer by layer and use last-layer algorithms."],
    ],
  },
  "mx-notation": {
    title: ["Ký hiệu Megaminx", "Megaminx notation"],
    summary: ["R++, R--, D++, D-- và U, U' (ký hiệu scramble WCA).", "R++, R--, D++, D-- and U, U' (the WCA scramble notation)."],
    steps: [
      ["Scramble WCA dùng R++, R--, D++, D-- (xoay nhiều lớp 144°, dấu ++ thuận chiều kim đồng hồ, -- ngược chiều) xen với U và U' (xoay mặt trên 72°).", "WCA scrambles use R++, R--, D++, D-- (multi-layer turns of 144°, ++ clockwise, -- anticlockwise) alternating with U and U' (a 72° turn of the top face)."],
      ["Khi giải, bạn dùng nước từng mặt quen thuộc như R, U, F, giống 3×3. Chỉ scramble mới dùng ký hiệu ++ và --.", "When solving you use ordinary face moves such as R, U, F, as on the 3×3. Only scrambles use the ++ and -- notation."],
      ["Trigger R U R' U' lặp sáu lần thì trở về trạng thái cũ trên Megaminx. Thử bên dưới.", "The trigger R U R' U' returns to the start after six repetitions on the Megaminx. Try it below."],
    ],
  },
  "mx-layers": {
    title: ["Giải theo lớp: sáu giai đoạn", "Layer by layer: six phases"],
    summary: ["Star, góc lớp đầu, lớp hai, lớp ba, lớp bốn và tầng cuối.", "Star, first-layer corners, second, third, fourth and last layer."],
    steps: [
      ["Bộ giải của trang này chia lời giải thành Star, First Layer Corners, Second Layer, Third Layer, Fourth Layer và Last Layer. Đây cũng là thứ tự dễ nhất cho người mới.", "This site's solver splits a solution into Star, First Layer Corners, Second Layer, Third Layer, Fourth Layer and Last Layer. It is also the easiest order for beginners."],
      ["Star: đưa năm cạnh quanh một mặt về đúng chỗ, khớp màu các tâm bên cạnh. Sau đó chèn năm góc của mặt đó.", "Star: put the five edges around one face in place, matching the neighbouring centres. Then insert that face's five corners."],
      ["Ba lớp giữa: mỗi mảnh được chèn vào chỗ của nó bằng các trigger như R U R' U' và các biến thể trái-phải, giống F2L của 3×3.", "The middle layers: each piece is inserted with triggers such as R U R' U' and their left and right variants, like F2L on the 3×3."],
      ["Mở lời giải Megaminx mẫu để xem từng giai đoạn được tách ra.", "Open the sample Megaminx solution to see each phase separated."],
    ],
  },
  "mx-last": {
    title: ["Tầng cuối Megaminx", "The Megaminx last layer"],
    summary: ["Định hướng và hoán vị cạnh rồi góc, giống 3×3 nhưng với năm mảnh mỗi loại.", "Orient and permute edges, then corners, like the 3×3 but with five pieces of each kind."],
    steps: [
      ["Tầng cuối có năm cạnh và năm góc. Giải theo hai bước như 2-look: định hướng, rồi hoán vị.", "The last layer has five edges and five corners. Solve it in two looks: orientation, then permutation."],
      ["Nhận ra mỗi trường hợp bằng cách đếm mảnh đã đúng hướng và hình dạng của chúng; mỗi trường hợp có một công thức riêng.", "Recognise each case by counting the pieces already oriented and their pattern; every case has its own algorithm."],
      ["Học dần: chỉ học vài công thức cho mỗi bước ban đầu, và chấp nhận chạy một công thức nhiều lần để đưa khối về trường hợp đã biết.", "Learn gradually: only a few algorithms per step at first, and accept running an algorithm several times to reach a known case."],
    ],
  },
  "mx-advanced": {
    title: ["Nâng cao Megaminx", "Advanced Megaminx"],
    summary: ["Ghép cặp như F2L, nhìn trước, và ghi lượt ở Bấm giờ.", "Pair building like F2L, look-ahead, and logging solves in the Timer."],
    steps: [
      ["Thay vì chèn từng cạnh rồi từng góc, ghép cặp góc-cạnh trước rồi chèn cả cặp, giống F2L trên 3×3.", "Instead of inserting each edge and then each corner, join a corner-edge pair first and insert the pair, like F2L on the 3×3."],
      ["Khối này nhiều mảnh nên nhìn trước quan trọng hơn mọi thứ: tập giải chậm và để mắt đi trước tay một bước.", "With so many pieces look-ahead matters more than anything: solve slowly and keep your eyes a step ahead of your hands."],
      ["Mục tiêu Ao5 dưới 2 phút ở event Megaminx trong Bấm giờ.", "Aim for an Ao5 under 2 minutes in the Megaminx event of the Timer."],
    ],
  },

  // ───────────── FTO ─────────────
  "ft-intro": {
    title: ["FTO gồm những gì", "What the FTO is made of"],
    summary: ["Khối bát diện 8 mặt tam giác: 6 góc, 12 cạnh và 24 tâm.", "An eight-faced octahedron with 6 corners, 12 edges and 24 centre triangles."],
    steps: [
      ["FTO (Face-Turning Octahedron) là khối bát diện có 8 mặt tam giác, mỗi mặt xoay như một mặt của 3×3. Có 6 góc, 12 cạnh và 24 mảnh tam giác ở tâm (X-centre).", "The FTO (Face-Turning Octahedron) is an octahedron with 8 triangular faces, and each face turns like a 3×3 face. It has 6 corners, 12 edges and 24 centre triangles (X-centres)."],
      ["Khối có khoảng 3,14 × 10²² trạng thái nhìn thấy được khác nhau, nhiều hơn 3×3 chừng 700 lần. Dù vậy các mảnh chỉ gồm ba loại.", "There are about 3.14 × 10²² visibly distinct states, roughly 700 times more than the 3×3. Even so, the pieces come in only three kinds."],
      ["Các góc của FTO cư xử giống các cạnh của Pyraminx, nên ai đã giải Pyraminx sẽ thấy quen. Các tâm tam giác thì phải giải thật sự, khác với 3×3 có tâm cố định.", "FTO corners behave like Pyraminx edges, so a Pyraminx solver will feel at home. The centre triangles genuinely have to be solved, unlike the fixed centres of a 3×3."],
      ["FTO là event mới của WCA. Hãy xem Quy định WCA hiện hành (điều 9b) để biết định dạng chính xác. Ở Bấm giờ bạn đã có event FTO để ghi lượt.", "The FTO is a new WCA event. Read the current WCA Regulations (article 9b) for the exact format. The Timer already has an FTO event for your solves."],
    ],
  },
  "ft-notation": {
    title: ["Ký hiệu FTO", "FTO notation"],
    summary: ["Tám mặt: U, F, R, L, B, D, BL, BR; lát giữa viết thêm số 2.", "Eight faces: U, F, R, L, B, D, BL, BR; the middle slice takes a 2 in front."],
    steps: [
      ["Mỗi trong 8 mặt có một tên: U, F, R, L, B, D, BL và BR. Chữ hoa xoay cả mặt đó 120° theo chiều kim đồng hồ khi nhìn vào mặt; dấu ' là ngược chiều.", "Each of the 8 faces has a name: U, F, R, L, B, D, BL and BR. A capital letter turns that face 120° clockwise looking at it; a prime is anticlockwise."],
      ["Lớp giữa song song với một mặt viết là 2 trước tên mặt, ví dụ 2BL. Một số tài liệu viết chữ thường (bl, br) cho cùng nước đó.", "The middle layer parallel to a face is written with a 2 in front of the face name, for example 2BL. Some sources write lowercase (bl, br) for the same move."],
      ["Lớp giữa không đụng vào góc nào: nó chỉ đổi chỗ cạnh và tâm tam giác. Lớp giữa kết hợp với mặt cho ra nước 'wide' (mặt cùng lát giữa).", "The middle layer never touches a corner: it moves only edges and centre triangles. A face with its slice makes a wide move."],
      ["Chạm vào từng nước bên dưới để xem khối quay.", "Tap each move below to watch the puzzle turn."],
    ],
  },
  "ft-method": {
    title: ["Bức tranh tổng thể của một lượt giải", "The big picture of a solve"],
    summary: ["Khối đầu tiên, các tâm xích đạo, rồi sáu 'triple' còn lại.", "A first block, the equator centres, then the remaining triples."],
    steps: [
      ["Phương pháp Bencisco (Ben Streeter, 2020) chia lượt giải thành ba phần, mỗi phần hai bước: khối đầu tiên, các tâm xích đạo, rồi các triple cuối.", "The Bencisco method (Ben Streeter, 2020) splits a solve into three parts of two steps each: a first block, the equator centres, then the last triples."],
      ["Một 'triple' gồm một góc và hai tam giác tâm cùng màu bên cạnh. Có 6 triple, dùng hết 6 góc của khối.", "A 'triple' is a corner together with two neighbouring centre triangles. There are 6 triples, using all 6 corners."],
      ["Một 'tâm xích đạo' là một hình lục giác gồm 3 cạnh và 3 tam giác trên một mặt. Có 4 tâm như vậy, dùng hết 12 cạnh.", "An 'equator centre' is a hexagon of 3 edges and 3 triangles on one face. There are 4 of them, using all 12 edges."],
      ["Người mới nên làm từng phần bằng trực giác, hoàn thành xong phần này mới sang phần sau, rồi mới tìm công thức khi bí. Mục tiêu đầu tiên là giải được, chưa cần nhanh.", "Beginners should do each part intuitively, finish one before starting the next, and look for algorithms only when stuck. The first goal is to finish, not to be fast."],
    ],
  },
  "ft-edges": {
    title: ["Cạnh và tâm xích đạo", "Edges and equator centres"],
    summary: ["Ghép mảnh đúng chỗ bằng trực giác, và một công thức đổi vòng ba cạnh.", "Place pieces intuitively, plus one algorithm that cycles three edges."],
    steps: [
      ["Với các cạnh, đừng phá những phần đã xong khi làm phần tiếp theo. Dùng setup move đưa mảnh cần xử lý ra khỏi chỗ cũ, chèn mảnh vào, rồi hoàn lại setup.", "With the edges, do not undo finished parts when working on the next. Use a setup move to take the piece away, insert the other piece, then undo the setup."],
      ["Mỗi công thức ở dạng setup, nước chính, hoàn lại setup (commutator) đều có chu kỳ ngắn: lặp đủ số lần thì trở về trạng thái cũ. Tận dụng điều đó để kiểm tra công thức.", "Any algorithm of the form setup, main moves, undo setup (a commutator) has a short order: repeating it enough times returns to the start. Use this to check an algorithm."],
      ["Công thức bên dưới đổi vòng đúng ba cạnh và không đụng gì khác: không góc, không tam giác tâm. Lặp ba lần thì khối về chỗ cũ.", "The algorithm below cycles exactly three edges and moves nothing else: no corners and no centre triangles. Repeating it three times returns the puzzle to the start."],
      ["Muốn đổi vòng theo chiều ngược lại, chạy công thức ngược: đảo thứ tự các nước và đổi dấu '.", "To cycle in the opposite direction, run the inverse: reverse the order of the moves and flip each prime."],
    ],
  },
  "ft-triples": {
    title: ["Góc, tam giác tâm và triple", "Corners, centre triangles and triples"],
    summary: ["Hai công thức đổi vòng: ba triple, và ba tam giác tâm.", "Two cycling algorithms: three triples, and three centre triangles."],
    steps: [
      ["Hai mặt kề nhau xoay xen kẽ theo dạng BR' BL BR BL' (một commutator hai mặt, kiểu 'sledgehammer') đổi vòng ba triple: ba góc cùng sáu tam giác tâm, không đụng cạnh nào.", "Two adjacent faces turned in the form BR' BL BR BL' (a two-face commutator, 'sledgehammer' style) cycle three triples: three corners with six centre triangles, touching no edge."],
      ["Công thức thứ hai đổi vòng đúng ba tam giác tâm, không đụng góc hay cạnh. Dùng nó để sửa các tam giác sai chỗ sau khi các triple đã đúng.", "The second algorithm cycles exactly three centre triangles and touches no corner or edge. Use it to fix misplaced triangles once the triples are right."],
      ["Cả hai đều có chu kỳ 3. Nếu bạn chạy thừa một lần, chạy thêm một lần nữa là về đúng chỗ.", "Both have order 3. If you run one once too often, run it once more to get back."],
      ["Chạy ngược nếu cần đổi vòng theo chiều còn lại. Chọn công thức sao cho mảnh hỏng nằm ở vị trí dễ cầm tay nhất, xoay cả khối trước khi chạy nếu cần.", "Run the inverse for the other direction. Pick the algorithm so the broken pieces sit where they are easiest to reach, and rotate the whole puzzle before running it if needed."],
    ],
  },
  "ft-l3t": {
    title: ["L3T: ba triple cuối", "L3T: the last three triples"],
    summary: ["Bộ công thức 3-Look và 2-Look để kết thúc nhanh.", "The 3-Look and 2-Look sets for a fast finish."],
    steps: [
      ["L3T (Last Three Triples) giải ba triple cuối bằng công thức riêng cho từng tình huống.", "L3T (Last Three Triples) solves the last three triples with a dedicated algorithm for each case."],
      ["Ở tab Ôn tập có hai bộ: FTO L3T 3-Look (17 trường hợp, theo thứ tự PF, TL, LT) và FTO 2-Look (44 trường hợp, theo thứ tự PF rồi TCP A/B/C). Bộ 3-Look ít công thức hơn nên học trước.", "The Review tab has two sets: FTO L3T 3-Look (17 cases, in the order PF, TL, LT) and FTO 2-Look (44 cases, PF then TCP A/B/C). The 3-Look set has fewer algorithms, so learn it first."],
      ["Học vài trường hợp mới mỗi ngày, lặp lại khi đến hạn, và nhận ra trường hợp ngay trên khối thật chứ không chỉ trên hình.", "Learn a few new cases a day, repeat them when due, and recognise the case on a real puzzle, not only on the picture."],
    ],
  },
  "ft-methods": {
    title: ["Các phương pháp nâng cao", "Advanced methods"],
    summary: ["Bencisco, Nautilus, CFL và L4T Redux.", "Bencisco, Nautilus, CFL and L4T Redux."],
    steps: [
      ["Bencisco: khối đầu tiên, các tâm xích đạo, rồi các triple cuối, kết thúc ở các triple cuối (thường bằng L3T).", "Bencisco: a first block, the equator centres, then the last triples, finishing in the last triples (often with L3T)."],
      ["Nautilus: giải kiểu F2L rồi kết thúc bằng tầng cuối, có biến thể dùng F2L theo sọc. CFL có cấu trúc gần với CFOP.", "Nautilus: an F2L-style solve followed by a last-layer finish, with a variant that uses a stripe-based F2L. CFL has a structure close to CFOP."],
      ["L4T Redux đưa khối về một giai đoạn giống Pyraminx. Ngoài ra còn Vertigo, Julian và LEOR; chúng hiếm hơn, đáng thử khi bạn đã thạo một phương pháp.", "L4T Redux reduces the puzzle to a Pyraminx-like stage. There are also Vertigo, Julian and LEOR; they are rarer and worth trying once you master one method."],
      ["Chọn một phương pháp rồi theo đến cùng vài tuần trước khi đổi, vì mỗi phương pháp cần nhớ nhiều công thức.", "Pick one method and stay with it for a few weeks before switching, because each method needs many algorithms."],
    ],
  },
  "ft-speed": {
    title: ["Tăng tốc FTO", "Building FTO speed"],
    summary: ["Nhìn trước, ít xoay cả khối, ghi lượt ở Bấm giờ.", "Look ahead, rotate less, log solves in the Timer."],
    steps: [
      ["Dùng thời gian quan sát để lên kế hoạch cho khối đầu tiên. FTO có nhiều mảnh nên nhìn trước quan trọng hơn tốc độ tay.", "Use inspection to plan the first block. The FTO has many pieces, so look-ahead matters more than finger speed."],
      ["Giảm số lần xoay cả khối: mỗi lần xoay tốn thời gian và làm mất dấu mảnh đang theo dõi.", "Cut down whole-puzzle rotations: each one costs time and makes you lose track of the pieces you are following."],
      ["Mục tiêu tham khảo: Ao5 dưới 90 giây ở event FTO trong Bấm giờ.", "A reference goal: an Ao5 under 90 seconds in the FTO event of the Timer."],
    ],
  },

  // ───────────── Square-1 ─────────────
  "sq-intro": {
    title: ["Square-1 gồm những gì", "What the Square-1 is made of"],
    summary: ["Hai lớp trên và dưới, mỗi lớp tám mảnh, cộng một lớp giữa chia đôi.", "Top and bottom layers of eight pieces each, plus a split middle layer."],
    steps: [
      ["Mỗi lớp trên và dưới có 8 mảnh: 4 góc (rộng 60°) và 4 cạnh (rộng 30°). Lớp giữa gồm hai nửa.", "The top and bottom layers hold 8 pieces each: 4 corners (60° wide) and 4 edges (30° wide). The middle layer is two halves."],
      ["Khối có thể đổi hình dạng: sau khi xoay một nửa, góc và cạnh đi từ lớp này sang lớp kia, và khối không còn là hình lập phương.", "The puzzle changes shape: after a half turn, corners and edges move between layers and it stops being a cube."],
      ["Lượt xoay giữa chỉ làm được khi cả hai lớp đều thẳng hàng với đường cắt, và khi đó nó đổi một nửa lớp trên với một nửa lớp dưới.", "The middle turn is possible only when both layers line up with the cut, and it then swaps one half of the top layer with one half of the bottom."],
    ],
  },
  "sq-notation": {
    title: ["Ký hiệu Square-1", "Square-1 notation"],
    summary: ["(x, y) xoay hai lớp, / xoay nửa phải; scramble dài ít nhất 11 nước.", "(x, y) turns the two layers, / turns the right half; scrambles need at least 11 moves."],
    steps: [
      ["(x, y) xoay lớp trên x lần 30° và lớp dưới y lần 30° (số dương theo chiều kim đồng hồ khi nhìn từ mặt đó). Dấu / xoay nửa phải 180° và đổi chỗ các nửa.", "(x, y) turns the top layer x steps of 30° and the bottom layer y steps (positive is clockwise looking at that face). A / turns the right half by 180° and swaps the halves."],
      ["Scramble WCA phải cần ít nhất 11 nước để giải (WCA 4b3d). Sai lệch cho phép khi nộp: 45° ở lớp trên hoặc dưới, 90° ở lát giữa (WCA 10f4).", "A WCA scramble must need at least 11 moves to solve (WCA 4b3d). Allowed misalignment when finishing: 45° on the top or bottom layer, 90° on the middle (WCA 10f4)."],
      ["Mô hình 3D của trang này hiển thị cả ba lớp; hãy xoay thử bằng bộ giải để quen ký hiệu.", "This site's 3D model shows all three layers; use the solver to get used to the notation."],
    ],
  },
  "sq-shape": {
    title: ["Bước 1: Cube Shape", "Step 1: Cube Shape"],
    summary: ["Đưa mỗi lớp về dạng bốn góc xen bốn cạnh, bỏ qua màu.", "Bring each layer to four corners alternating with four edges, ignoring colours."],
    steps: [
      ["Cube Shape là hình dạng ở đó cả hai lớp đều có góc và cạnh xen kẽ, giống một lập phương. Ở bước này bạn chưa quan tâm đến màu mảnh.", "Cube Shape is the shape where both layers alternate corners and edges, like a cube. At this stage you ignore piece colours."],
      ["Các hình dạng trung gian có tên riêng (Kite, Scallop, Shield, Barrel, Mushroom...). Học cách nhận ra chúng để biết cần bao nhiêu lượt xoay để về Cube Shape.", "Intermediate shapes have names (Kite, Scallop, Shield, Barrel, Mushroom...). Learn to recognise them to know how many turns lead to the Cube Shape."],
      ["Mở lời giải Square-1 mẫu: giai đoạn đầu tiên chính là đưa về Cube Shape.", "Open the sample Square-1 solution: its first phase is exactly the move to Cube Shape."],
    ],
  },
  "sq-separate": {
    title: ["Bước 2: tách lớp", "Step 2: separate the layers"],
    summary: ["Đưa mảnh thuộc lớp trên lên trên và mảnh thuộc lớp dưới xuống dưới.", "Put top-colour pieces on top and bottom-colour pieces on the bottom."],
    steps: [
      ["Sau Cube Shape, mỗi lớp có thể chứa lẫn mảnh có màu của lớp kia. Bước này đưa mảnh về đúng lớp, chưa cần đúng chỗ.", "After the Cube Shape each layer may still hold pieces of the other layer's colour. This step moves pieces to the right layer, not yet to the right place."],
      ["Dùng các cặp (x, y) kết hợp với / để chuyển mảnh qua lại; mỗi lần / đưa một nửa lớp này sang lớp kia.", "Use (x, y) turns together with / to move pieces across; each / sends half a layer to the other layer."],
    ],
  },
  "sq-permute": {
    title: ["Bước 3: hoán vị và parity", "Step 3: permutation and parity"],
    summary: ["Xếp góc và cạnh về đúng chỗ, xử lý parity khi cần.", "Place corners and edges, handling parity when needed."],
    steps: [
      ["Khi các mảnh đã đúng lớp, xếp các góc rồi các cạnh về chỗ của chúng bằng các công thức hoán vị.", "Once the pieces are in the right layers, place the corners and then the edges with permutation algorithms."],
      ["Khi tính chẵn lẻ của góc và cạnh lệch nhau cần có công thức parity; nhận ra sớm để khỏi phải làm lại.", "When corner and edge parity disagree a parity algorithm is needed; spot it early to avoid redoing work."],
      ["Mốc cho chặng cơ bản là 3 lần liên tiếp dưới 10 phút ở event Square-1 trong Bấm giờ.", "The basic-stage goal is 3 consecutive solves under 10 minutes in the Square-1 event of the Timer."],
    ],
  },
  "sq-advanced": {
    title: ["Phương pháp nâng cao và Ôn tập", "Advanced methods and Review"],
    summary: ["CS, CSP, EO, CP, EP và OBL: các bộ công thức trong tab Ôn tập.", "CS, CSP, EO, CP, EP and OBL: the algorithm sets in the Review tab."],
    steps: [
      ["Người giỏi thay các bước cơ bản bằng các bộ công thức: Cube Shape (CS và CSP), định hướng cạnh (EO), hoán vị góc (CP), hoán vị cạnh (EP) và OBL.", "Strong solvers replace the basic steps with algorithm sets: Cube Shape (CS and CSP), edge orientation (EO), corner permutation (CP), edge permutation (EP) and OBL."],
      ["Mở tab Ôn tập, loại Square-1, để xem từng bộ trên mô hình 3D và ôn theo lịch.", "Open the Review tab, Square-1 lane, to see every set on the 3D model and review them on a schedule."],
      ["Mục tiêu Ao5 dưới 60 giây ở event Square-1 trong Bấm giờ.", "Aim for an Ao5 under 60 seconds in the Square-1 event of the Timer."],
    ],
  },

  // ───────────── Clock ─────────────
  "ck-intro": {
    title: ["Clock gồm những gì", "What the Clock is made of"],
    summary: ["Mười tám mặt số, bốn chốt và bốn núm xoay.", "Eighteen dials, four pins and four wheels."],
    steps: [
      ["Clock có 18 mặt số (9 ở mỗi mặt). Khối được giải khi cả 18 mặt số cùng chỉ 12 giờ (WCA 10i).", "The Clock has 18 dials (9 per side). It is solved when all eighteen dials point to 12 o'clock (WCA 10i)."],
      ["Bốn chốt xuyên qua hai mặt; chốt đang nhô lên bên nào thì núm góc ở góc đó kéo theo các mặt số của nó khi xoay.", "Four pins pass through both sides; a pin that is up makes the wheel at that corner turn the dials it drives."],
      ["Mọi nước đều là cộng một số giờ vào các mặt số (theo modulo 12), nên thứ tự các nước không quan trọng. Điều này giúp bạn lập kế hoạch bằng tính toán.", "Every move adds a number of hours to some dials (modulo 12), so the order of moves does not matter. This lets you plan with arithmetic."],
    ],
  },
  "ck-notation": {
    title: ["Ký hiệu Clock", "Clock notation"],
    summary: ["Tên chốt, số nấc 0 đến 6 và dấu + hoặc -, cộng y2 để lật mặt.", "Pin names, 0 to 6 steps with + or -, and y2 to flip."],
    steps: [
      ["Mỗi nước gồm tên chốt đang nhô lên, số nấc từ 0 đến 6 và dấu + (thuận chiều) hoặc - (ngược chiều). Ví dụ UR5+ xoay núm với chốt UR nhô lên 5 nấc thuận chiều.", "Each move is the pin or pins that are up, a number of steps from 0 to 6, and a sign + (clockwise) or - (anticlockwise). For example UR5+ turns the wheel with the UR pin up by 5 steps clockwise."],
      ["Các tên chốt: UR, DR, DL, UL cho từng chốt; U, R, D, L cho hai chốt cùng phía; ALL cho cả bốn chốt. y2 lật khối sang mặt sau.", "Pin names: UR, DR, DL, UL for single pins; U, R, D, L for the two pins on one side; ALL for all four. y2 flips the clock to the back."],
      ["Scramble WCA gồm một dãy các nước như vậy rồi y2 và một dãy nữa. Thử bằng bộ giải của trang.", "A WCA scramble is a run of such moves, then y2 and another run. Try it with the site's solver."],
    ],
  },
  "ck-method": {
    title: ["Giải Clock bằng tính toán", "Solving the Clock by arithmetic"],
    summary: ["Mỗi nước là phép cộng, nên có thể giải từng nhóm mặt số theo kế hoạch.", "Every move is an addition, so you can plan by groups of dials."],
    steps: [
      ["Vì các nước giao hoán, bạn có thể giải theo nhóm: chọn một chốt, tìm số nấc đưa mặt số liên quan về 12, rồi chuyển sang nhóm kế.", "Since moves commute you can solve in groups: pick a pin pattern, find the number of steps that returns its dials to 12, then move to the next group."],
      ["Làm một mặt trước, rồi lật khối để làm mặt kia; hai mặt liên kết với nhau qua chốt nên cần chú ý lượt xoay ảnh hưởng đến cả hai.", "Do one side first, then flip to work on the other; the two sides are linked by the pins, so watch how every turn affects both."],
      ["Mở lời giải Clock mẫu để xem chuỗi nước dẫn đến trạng thái giải.", "Open the sample Clock solution to see the moves leading to the solved state."],
      ["Mốc cho chặng cơ bản là 5 lần liên tiếp dưới 2 phút ở event Clock trong Bấm giờ.", "The basic-stage goal is 5 consecutive solves under 2 minutes in the Clock event of the Timer."],
    ],
  },
  "ck-speed": {
    title: ["Tăng tốc Clock", "Building Clock speed"],
    summary: ["Phương pháp gom nhiều mặt số trong một lượt và luyện tay.", "Methods that handle many dials per turn, and hand practice."],
    steps: [
      ["Các phương pháp tốc độ cao giải đồng thời nhiều mặt số ngay từ bước đầu thay vì từng nhóm; học chúng sau khi đã quen cách tính cơ bản.", "High-speed methods solve many dials at once from the first step instead of group by group; learn them after you are comfortable with the basic arithmetic."],
      ["Tập xoay núm bằng ngón cái và ngón trỏ để đổi chốt nhanh, vì đổi chốt chiếm phần lớn thời gian.", "Practise turning wheels with the thumb and index finger and switching pins quickly, since switching pins takes most of the time."],
      ["Mục tiêu Ao5 dưới 20 giây ở event Clock trong Bấm giờ.", "Aim for an Ao5 under 20 seconds in the Clock event of the Timer."],
    ],
  },
};

const STAGES: Record<string, readonly [WordPair, WordPair][]> = {
  "333oh": [
    [["Làm quen 3×3 một tay", "Getting started one-handed"], ["Luật thi, cách cầm khối và các nước hợp với một tay. Nên giải được 3×3 bằng CFOP hoặc phương pháp cơ bản trước.", "The rules, the grip and the moves that suit one hand. Be able to solve the 3×3 with CFOP or the beginner method first."]],
    [["CFOP một tay", "One-handed CFOP"], ["Cross, F2L, OLL và PLL với công thức hợp một tay. Mục tiêu: 5 lần liên tiếp dưới 2 phút.", "Cross, F2L, OLL and PLL with one-hand-friendly algorithms. Goal: 5 consecutive solves under 2 minutes."]],
    [["Tăng tốc một tay", "Speed one-handed"], ["Giảm xoay khối và đổi tay cầm. Mục tiêu: Ao5 dưới 60 giây.", "Cut rotations and regrips. Goal: Ao5 under 60 seconds."]],
  ],
  "333bf": [
    [["Làm quen BLD", "Getting started with BLD"], ["Luật thi, mảnh và hướng, chữ Speffz. Nên giải 3×3 thành thạo trước.", "The rules, pieces and orientation, and Speffz letters. Be comfortable on the 3×3 first."]],
    [["Old Pochmann", "Old Pochmann"], ["Ghi nhớ bằng chữ, giải bằng T-perm và Y-perm, xử lý parity. Mục tiêu: ít nhất 3 lượt thành công trong 10 lượt gần nhất.", "Memorise with letters, solve with the T-perm and Y-perm, handle parity. Goal: at least 3 successes in your last 10 attempts."]],
    [["3-style", "3-style"], ["Commutator, giảm lỗi và tăng tốc. Mục tiêu: một lượt thành công dưới 3 phút.", "Commutators, fewer mistakes and more speed. Goal: one successful attempt under 3 minutes."]],
  ],
  "444bf": [
    [["Làm quen 4×4 BLD", "Getting started with 4×4 BLD"], ["Luật thi và các loại mảnh. Nên có 3×3 BLD thành công ổn định trước.", "The rules and the piece types. Have steady 3×3 BLD first."]],
    [["Thực thi 4×4 BLD", "Executing 4×4 BLD"], ["3-cycle cho wing, góc, tâm và parity. Mục tiêu: một lượt thành công trong 10 lượt gần nhất.", "3-cycles for wings, corners, centres and parity. Goal: one success in your last 10 attempts."]],
    [["Luyện 4×4 BLD", "Practising 4×4 BLD"], ["Ghép các loại mảnh và ghi lượt. Mục tiêu: một lượt thành công dưới 15 phút.", "Combine the piece types and log attempts. Goal: one successful attempt under 15 minutes."]],
  ],
  "555bf": [
    [["Làm quen 5×5 BLD", "Getting started with 5×5 BLD"], ["Luật thi và các loại mảnh. Nên có 3×3 BLD và 4×4 BLD ổn định trước.", "The rules and the piece types. Have steady 3×3 and 4×4 BLD first."]],
    [["Thực thi 5×5 BLD", "Executing 5×5 BLD"], ["Thứ tự các loại mảnh và quản lý bài ghi nhớ dài. Mục tiêu: một lượt thành công trong 10 lượt gần nhất.", "The order of piece types and managing a long memo. Goal: one success in your last 10 attempts."]],
    [["Luyện 5×5 BLD", "Practising 5×5 BLD"], ["Ghép các loại mảnh và ghi lượt. Mục tiêu: một lượt thành công dưới 30 phút.", "Combine the piece types and log attempts. Goal: one successful attempt under 30 minutes."]],
  ],
  "333mbf": [
    [["Làm quen Multi-Blind", "Getting started with Multi-Blind"], ["Luật thi, cách tính điểm và nền tảng cần có.", "The rules, scoring and the base you need."]],
    [["Ghi nhớ và giải nhiều khối", "Memorising and solving several cubes"], ["Lộ trình trí nhớ và cách giải lần lượt từng khối.", "Memory routes and solving cube by cube."]],
    [["Chiến thuật thi đấu", "Competition strategy"], ["Chọn số khối, tăng dần và rút kinh nghiệm sau mỗi lượt.", "Choosing the cube count, building up and learning from every attempt."]],
  ],
  "333fm": [
    [["Làm quen Fewest Moves", "Getting started with Fewest Moves"], ["Luật thi và cách đếm nước.", "The rules and how moves are counted."]],
    [["Quy trình EO, DR và hoàn thành", "The EO, DR and finish procedure"], ["Ba bước đáng tin cậy để có một lời giải khá tốt trong một giờ.", "Three reliable steps to a good solution within an hour."]],
    [["Nâng cao FMC", "Advanced FMC"], ["Skeleton, insertion, NISS, premove và kế hoạch luyện.", "Skeletons, insertions, NISS, premoves and a practice plan."]],
  ],
  pyram: [
    [["Làm quen Pyraminx", "Getting started with the Pyraminx"], ["Tip, axial, cạnh và ký hiệu. Chỉ có sáu cạnh thực sự cần giải.", "Tips, axials, edges and notation. Only six edges really need solving."]],
    [["Phương pháp cơ bản", "Beginner method"], ["Căn axial, đặt cạnh, đổi vòng và lật ba cạnh cuối. Mục tiêu: 5 lần liên tiếp dưới 90 giây.", "Align axials, place edges, cycle and flip the last three. Goal: 5 consecutive solves under 90 seconds."]],
    [["Nâng cao", "Advanced"], ["Top-First, Keyhole, L4E và tăng tốc. Mục tiêu: Ao5 dưới 10 giây.", "Top-First, Keyhole, L4E and speed. Goal: Ao5 under 10 seconds."]],
  ],
  skewb: [
    [["Làm quen Skewb", "Getting started with the Skewb"], ["Các mảnh, ký hiệu và các trigger bốn nước.", "The pieces, notation and the four-move triggers."]],
    [["Phương pháp cơ bản", "Beginner method"], ["Phương pháp Sarah bốn bước. Mục tiêu: 5 lần liên tiếp dưới 90 giây.", "Sarah's four-step method. Goal: 5 consecutive solves under 90 seconds."]],
    [["Nâng cao", "Advanced"], ["Sarah Intermediate và Advanced. Mục tiêu: Ao5 dưới 15 giây.", "Sarah's Intermediate and Advanced. Goal: Ao5 under 15 seconds."]],
  ],
  minx: [
    [["Làm quen Megaminx", "Getting started with the Megaminx"], ["Các mảnh và ký hiệu.", "The pieces and notation."]],
    [["Giải theo lớp", "Layer by layer"], ["Sáu giai đoạn và tầng cuối. Mục tiêu: 3 lần liên tiếp dưới 10 phút.", "Six phases and the last layer. Goal: 3 consecutive solves under 10 minutes."]],
    [["Nâng cao", "Advanced"], ["Ghép cặp và nhìn trước. Mục tiêu: Ao5 dưới 2 phút.", "Pair building and look-ahead. Goal: Ao5 under 2 minutes."]],
  ],
  fto: [
    [["Làm quen FTO", "Getting started with the FTO"], ["Các mảnh và ký hiệu. Nên giải được Pyraminx hoặc 3×3 trước.", "The pieces and notation. Be able to solve the Pyraminx or 3×3 first."]],
    [["Phương pháp cơ bản", "Beginner method"], ["Khối đầu tiên, cạnh, triple và tam giác tâm. Mục tiêu: 3 lần liên tiếp dưới 10 phút.", "A first block, edges, triples and centre triangles. Goal: 3 consecutive solves under 10 minutes."]],
    [["Nâng cao", "Advanced"], ["L3T, các phương pháp và tăng tốc. Mục tiêu: Ao5 dưới 90 giây.", "L3T, methods and speed. Goal: Ao5 under 90 seconds."]],
  ],
  sq1: [
    [["Làm quen Square-1", "Getting started with the Square-1"], ["Các mảnh và ký hiệu.", "The pieces and notation."]],
    [["Phương pháp cơ bản", "Beginner method"], ["Cube Shape, tách lớp, hoán vị và parity. Mục tiêu: 3 lần liên tiếp dưới 10 phút.", "Cube Shape, layer separation, permutation and parity. Goal: 3 consecutive solves under 10 minutes."]],
    [["Nâng cao", "Advanced"], ["Các bộ công thức CS, CSP, EO, CP, EP, OBL. Mục tiêu: Ao5 dưới 60 giây.", "The CS, CSP, EO, CP, EP and OBL sets. Goal: Ao5 under 60 seconds."]],
  ],
  clock: [
    [["Làm quen Clock", "Getting started with the Clock"], ["Các mặt số, chốt và ký hiệu.", "The dials, pins and notation."]],
    [["Phương pháp cơ bản", "Beginner method"], ["Giải bằng tính toán theo nhóm mặt số. Mục tiêu: 5 lần liên tiếp dưới 2 phút.", "Solve by arithmetic, group by group. Goal: 5 consecutive solves under 2 minutes."]],
    [["Tăng tốc", "Speed"], ["Phương pháp tốc độ cao và luyện tay. Mục tiêu: Ao5 dưới 20 giây.", "High-speed methods and hand practice. Goal: Ao5 under 20 seconds."]],
  ],
};

const TRACKS: Record<string, { label: WordPair; title: WordPair; subtitle: WordPair }> = {
  "333oh": { label: ["3×3 OH", "3×3 OH"], title: ["Học giải 3×3 một tay", "Learn one-handed 3×3"], subtitle: ["Ba chặng: luật và cách cầm, CFOP một tay, rồi tăng tốc. Nên giải được 3×3 trước.", "Three stages: rules and grip, one-handed CFOP, then speed. Be able to solve the 3×3 first."] },
  "333bf": { label: ["3×3 BLD", "3×3 BLD"], title: ["Học giải 3×3 BLD", "Learn 3×3 BLD"], subtitle: ["Ba chặng: làm quen, Old Pochmann, rồi 3-style. Nên giải 3×3 thành thạo trước.", "Three stages: basics, Old Pochmann, then 3-style. Be comfortable on the 3×3 first."] },
  "333fm": { label: ["3×3 FMC", "3×3 FMC"], title: ["Học Fewest Moves", "Learn Fewest Moves"], subtitle: ["Ba chặng: luật, quy trình EO và DR, rồi insertion và NISS. Nên giải 3×3 thành thạo trước.", "Three stages: rules, the EO and DR procedure, then insertions and NISS. Be comfortable on the 3×3 first."] },
  "333mbf": { label: ["3×3 MBLD", "3×3 MBLD"], title: ["Học Multi-Blind", "Learn Multi-Blind"], subtitle: ["Ba chặng: luật và nền tảng, ghi nhớ nhiều khối, rồi chiến thuật. Cần 3×3 BLD ổn định trước.", "Three stages: rules and base, memorising several cubes, then strategy. Steady 3×3 BLD is needed first."] },
  "444bf": { label: ["4×4 BLD", "4×4 BLD"], title: ["Học giải 4×4 BLD", "Learn 4×4 BLD"], subtitle: ["Ba chặng: luật và loại mảnh, thực thi, rồi luyện tập. Nên có 3×3 BLD ổn định trước.", "Three stages: rules and piece types, execution, then practice. Have steady 3×3 BLD first."] },
  "555bf": { label: ["5×5 BLD", "5×5 BLD"], title: ["Học giải 5×5 BLD", "Learn 5×5 BLD"], subtitle: ["Ba chặng: luật và loại mảnh, thực thi, rồi luyện tập. Nên có 3×3 và 4×4 BLD ổn định trước.", "Three stages: rules and piece types, execution, then practice. Have steady 3×3 and 4×4 BLD first."] },
  pyram: { label: ["Pyraminx", "Pyraminx"], title: ["Học giải Pyraminx từ con số 0", "Learn the Pyraminx from zero"], subtitle: ["Ba chặng: làm quen, phương pháp cơ bản, rồi Top-First, Keyhole và L4E.", "Three stages: basics, the beginner method, then Top-First, Keyhole and L4E."] },
  skewb: { label: ["Skewb", "Skewb"], title: ["Học giải Skewb từ con số 0", "Learn the Skewb from zero"], subtitle: ["Ba chặng: làm quen, phương pháp Sarah cơ bản, rồi Intermediate và Advanced.", "Three stages: basics, Sarah's beginner method, then Intermediate and Advanced."] },
  minx: { label: ["Megaminx", "Megaminx"], title: ["Học giải Megaminx từ con số 0", "Learn the Megaminx from zero"], subtitle: ["Ba chặng: làm quen, giải theo lớp, rồi ghép cặp và tăng tốc. Nên giải được 3×3 trước.", "Three stages: basics, layer by layer, then pair building and speed. Be able to solve the 3×3 first."] },
  fto: { label: ["FTO", "FTO"], title: ["Học giải FTO từ con số 0", "Learn the FTO from zero"], subtitle: ["Ba chặng: làm quen, phương pháp cơ bản (khối đầu tiên, cạnh, triple), rồi L3T và tăng tốc. Nên giải được 3×3 hoặc Pyraminx trước.", "Three stages: basics, the beginner method (first block, edges, triples), then L3T and speed. Be able to solve the 3×3 or Pyraminx first."] },
  sq1: { label: ["Square-1", "Square-1"], title: ["Học giải Square-1 từ con số 0", "Learn the Square-1 from zero"], subtitle: ["Ba chặng: làm quen, Cube Shape và hoán vị, rồi các bộ công thức nâng cao.", "Three stages: basics, Cube Shape and permutation, then the advanced algorithm sets."] },
  clock: { label: ["Clock", "Clock"], title: ["Học giải Clock từ con số 0", "Learn the Clock from zero"], subtitle: ["Ba chặng: làm quen, giải bằng tính toán, rồi tăng tốc.", "Three stages: basics, solving by arithmetic, then speed."] },
};

const MILESTONES: Record<string, WordPair> = {
  ohBasic: ["5 lần giải 3×3 OH liên tiếp dưới 2 phút (ở Bấm giờ)", "5 consecutive 3×3 OH solves under 2 minutes (in the Timer)"],
  ohSpeed: ["Ao5 3×3 OH dưới 60 giây (ở Bấm giờ)", "3×3 OH average of 5 under 60 seconds (in the Timer)"],
  bfBasic: ["Ít nhất 3 lượt 3×3 BLD thành công trong 10 lượt gần nhất (ở Bấm giờ)", "At least 3 successful 3×3 BLD attempts in your last 10 (in the Timer)"],
  bfSpeed: ["Một lượt 3×3 BLD thành công dưới 3 phút (ở Bấm giờ)", "One successful 3×3 BLD attempt under 3 minutes (in the Timer)"],
  bf4Basic: ["Ít nhất 1 lượt 4×4 BLD thành công trong 10 lượt gần nhất (ở Bấm giờ)", "At least 1 successful 4×4 BLD attempt in your last 10 (in the Timer)"],
  bf4Speed: ["Một lượt 4×4 BLD thành công dưới 15 phút (ở Bấm giờ)", "One successful 4×4 BLD attempt under 15 minutes (in the Timer)"],
  bf5Basic: ["Ít nhất 1 lượt 5×5 BLD thành công trong 10 lượt gần nhất (ở Bấm giờ)", "At least 1 successful 5×5 BLD attempt in your last 10 (in the Timer)"],
  bf5Speed: ["Một lượt 5×5 BLD thành công dưới 30 phút (ở Bấm giờ)", "One successful 5×5 BLD attempt under 30 minutes (in the Timer)"],
  pyBasic: ["5 lần giải Pyraminx liên tiếp dưới 90 giây (ở Bấm giờ)", "5 consecutive Pyraminx solves under 90 seconds (in the Timer)"],
  pySpeed: ["Ao5 Pyraminx dưới 10 giây (ở Bấm giờ)", "Pyraminx average of 5 under 10 seconds (in the Timer)"],
  skBasic: ["5 lần giải Skewb liên tiếp dưới 90 giây (ở Bấm giờ)", "5 consecutive Skewb solves under 90 seconds (in the Timer)"],
  skSpeed: ["Ao5 Skewb dưới 15 giây (ở Bấm giờ)", "Skewb average of 5 under 15 seconds (in the Timer)"],
  mxBasic: ["3 lần giải Megaminx liên tiếp dưới 10 phút (ở Bấm giờ)", "3 consecutive Megaminx solves under 10 minutes (in the Timer)"],
  mxSpeed: ["Ao5 Megaminx dưới 2 phút (ở Bấm giờ)", "Megaminx average of 5 under 2 minutes (in the Timer)"],
  ftBasic: ["3 lần giải FTO liên tiếp dưới 10 phút (ở Bấm giờ)", "3 consecutive FTO solves under 10 minutes (in the Timer)"],
  ftSpeed: ["Ao5 FTO dưới 90 giây (ở Bấm giờ)", "FTO average of 5 under 90 seconds (in the Timer)"],
  sqBasic: ["3 lần giải Square-1 liên tiếp dưới 10 phút (ở Bấm giờ)", "3 consecutive Square-1 solves under 10 minutes (in the Timer)"],
  sqSpeed: ["Ao5 Square-1 dưới 60 giây (ở Bấm giờ)", "Square-1 average of 5 under 60 seconds (in the Timer)"],
  ckBasic: ["5 lần giải Clock liên tiếp dưới 2 phút (ở Bấm giờ)", "5 consecutive Clock solves under 2 minutes (in the Timer)"],
  ckSpeed: ["Ao5 Clock dưới 20 giây (ở Bấm giờ)", "Clock average of 5 under 20 seconds (in the Timer)"],
};

const ACTIONS: Record<string, WordPair> = {
  "learn.action.solvePyram": ["Xem lời giải Pyraminx mẫu", "See a sample Pyraminx solution"],
  "learn.action.solveSkewb": ["Xem lời giải Skewb mẫu", "See a sample Skewb solution"],
  "learn.action.solveMinx": ["Xem lời giải Megaminx mẫu", "See a sample Megaminx solution"],
  "learn.action.solveSq1": ["Xem lời giải Square-1 mẫu", "See a sample Square-1 solution"],
  "learn.action.solveClock": ["Xem lời giải Clock mẫu", "See a sample Clock solution"],
  "learn.action.solveBf": ["Xem lời giải BLD mẫu", "See a sample BLD solution"],
  "learn.action.reviewFto": ["Luyện trong Ôn tập (FTO L3T)", "Practise in Review (FTO L3T)"],
  "learn.action.reviewPyram": ["Luyện trong Ôn tập (Pyraminx)", "Practise in Review (Pyraminx)"],
  "learn.action.reviewSkewb": ["Luyện trong Ôn tập (Skewb)", "Practise in Review (Skewb)"],
  "learn.action.reviewSq1": ["Luyện trong Ôn tập (Square-1)", "Practise in Review (Square-1)"],
  "learn.action.reviewBld": ["Luyện trong Ôn tập (BLD)", "Practise in Review (BLD)"],
  "learn.action.timerEvent": ["Mở Bấm giờ", "Open the Timer"],
};

const ALGS: Record<string, WordPair> = {
  "learn.alg.commutatorCorners": ["Đổi vòng ba góc, không đổi mảnh nào khác", "Cycles three corners and leaves everything else alone"],
  "learn.alg.commutatorEdges": ["Đổi vòng ba cạnh, không đổi mảnh nào khác", "Cycles three edges and leaves everything else alone"],
  "learn.alg.tPerm": ["Đổi cạnh UR với UL và hai góc UFR với UBR; dùng cho cạnh trong Old Pochmann", "Swaps the UR and UL edges and the UFR and UBR corners; used for edges in Old Pochmann"],
  "learn.alg.yPerm2": ["Đổi góc UFR với UBL và hai cạnh UB, UL; dùng cho góc trong Old Pochmann", "Swaps the UFR and UBL corners and the UB and UL edges; used for corners in Old Pochmann"],
  "learn.alg.jbPerm": ["Đổi hai góc và hai cạnh, chỉ dùng R, U, F nên hợp một tay", "Swaps two corners and two edges using only R, U, F, so it suits one hand"],
  "learn.alg.edgeCycle": ["Đổi vòng ba cạnh, giữ hướng cạnh, axial và tip", "Cycles three edges and keeps edge orientation, axials and tips"],
  "learn.alg.edgeCycleFlip": ["Đổi vòng ba cạnh và lật hai cạnh", "Cycles three edges and flips two of them"],
  "learn.alg.pyTipTurn": ["Chỉ xoay tip (chữ thường)", "Turns only the tip (lowercase)"],
  "learn.alg.pyVertexTurn": ["Xoay đỉnh cùng lớp thứ hai", "Turns a vertex with its second layer"],
  "learn.alg.skTrigger": ["Trigger bốn nước; lặp sáu lần để trở về trạng thái cũ", "A four-move trigger; repeating it six times returns to the start"],
  "learn.alg.ftFace": ["Xoay một mặt 120° theo chiều kim đồng hồ", "Turns one face 120° clockwise"],
  "learn.alg.ftSlice": ["Lớp giữa: chỉ đổi cạnh và tâm tam giác, không đụng góc", "The middle slice: moves only edges and centre triangles, never a corner"],
  "learn.alg.ftEdgeCycle": ["Đổi vòng ba cạnh, không đụng góc hay tam giác tâm; chu kỳ 3", "Cycles three edges and touches no corner or centre triangle; order 3"],
  "learn.alg.ftTripleCycle": ["Đổi vòng ba triple (ba góc và sáu tam giác tâm), không đụng cạnh; chu kỳ 3", "Cycles three triples (three corners and six centre triangles) and touches no edge; order 3"],
  "learn.alg.ftTriangleCycle": ["Đổi vòng đúng ba tam giác tâm, không đụng góc hay cạnh; chu kỳ 3", "Cycles exactly three centre triangles and touches no corner or edge; order 3"],
  "learn.alg.mxTrigger": ["Trigger quen thuộc; lặp sáu lần để trở về trạng thái cũ", "The familiar trigger; repeating it six times returns to the start"],
};

const build = (): Dictionary => {
  const out: Dictionary = {};
  for (const [id, lesson] of Object.entries(LESSONS)) {
    out[`learn.${id}.title`] = lesson.title;
    out[`learn.${id}.summary`] = lesson.summary;
    lesson.steps.forEach((step, index) => {
      out[`learn.${id}.step${index + 1}`] = step;
    });
  }
  for (const [track, stages] of Object.entries(STAGES)) {
    stages.forEach(([title, summary], index) => {
      out[`learn.stage.${track}.${index}.title`] = title;
      out[`learn.stage.${track}.${index}.summary`] = summary;
    });
  }
  for (const [track, info] of Object.entries(TRACKS)) {
    out[`learn.track.${track}`] = info.label;
    out[`learn.path.title.${track}`] = info.title;
    out[`learn.path.subtitle.${track}`] = info.subtitle;
  }
  for (const [kind, text] of Object.entries(MILESTONES)) out[`learn.milestone.${kind}`] = text;
  Object.assign(out, ACTIONS, ALGS);
  out["learn.group.label"] = ["Nhóm event", "Event group"];
  out["learn.group.cube"] = ["Khối vuông", "Cubes"];
  out["learn.group.special"] = ["Một tay, BLD và ít nước", "One-handed, BLD and fewest moves"];
  out["learn.group.other"] = ["Puzzle khác", "Other puzzles"];
  return out;
};

export const learnEventWords: Dictionary = build();
export const LEARN_EVENT_LESSON_STEPS: Readonly<Record<string, number>> = Object.fromEntries(
  Object.entries(LESSONS).map(([id, lesson]) => [id, lesson.steps.length])
);
