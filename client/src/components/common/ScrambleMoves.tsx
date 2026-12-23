/**
 * Dòng scramble không bị ngắt giữa một nước. Trình duyệt được phép xuống dòng sau dấu "-", nên "D--" của Megaminx
 * hay "(3,-4)" của Square-1 từng bị tách làm đôi. Chữ chép ra vẫn như cũ; scramble không có "-" giữ nguyên một chuỗi.
 */
export function ScrambleMoves({ scramble }: { scramble: string }) {
  if (!scramble.includes("-")) return <>{scramble}</>;
  return (
    <>
      {scramble.split(/(\s+)/).map((part, index) =>
        part.includes("-") ? (
          <span key={index} className="whitespace-nowrap">
            {part}
          </span>
        ) : (
          part
        )
      )}
    </>
  );
}
