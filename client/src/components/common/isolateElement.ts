/**
 * Khi đồng hồ phủ cả màn hình (quan sát hoặc đang giải), mọi thứ bên ngoài nó đang bị che: gỡ khỏi
 * thứ tự Tab, cảm ứng và trình đọc màn hình bằng `inert`, để phím không chạm vào lệnh vô hình.
 * Trả về hàm khôi phục; chỉ gỡ đúng những `inert` do lần gọi này gắn.
 */
export function isolateElement(target: HTMLElement): () => void {
  const added = new Set<HTMLElement>();
  const observers: MutationObserver[] = [];
  const hide = (node: Node, keep: HTMLElement) => {
    if (!(node instanceof HTMLElement) || node === keep || node.hasAttribute("inert")) return;
    node.setAttribute("inert", "");
    added.add(node);
  };
  for (let keep = target; keep !== document.body && keep.parentElement; keep = keep.parentElement) {
    const parent = keep.parentElement;
    const current = keep;
    parent.childNodes.forEach(child => hide(child, current));
    // Phần tử mới dựng giữa lượt cũng phải bị che. Ở body thì không theo dõi: đó là nơi hộp thoại mở ra.
    if (parent !== document.body) {
      const observer = new MutationObserver(records =>
        records.forEach(record => record.addedNodes.forEach(node => hide(node, current))),
      );
      observer.observe(parent, { childList: true });
      observers.push(observer);
    }
  }
  return () => {
    observers.forEach(observer => observer.disconnect());
    added.forEach(node => node.removeAttribute("inert"));
  };
}
