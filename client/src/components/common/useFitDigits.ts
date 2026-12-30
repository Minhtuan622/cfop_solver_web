import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

/** Chừa khoảng thở hai bên để nét chữ (và phần đệm của phông) không chạm mép. */
const ROOM = 0.96;

/**
 * Thu cỡ số của đồng hồ khi chuỗi dài (quá một phút, mười phút…) không vừa bề ngang.
 * CSS vẫn quyết định cỡ lớn nhất theo khung và chiều cao; hook này chỉ hạ xuống khi tràn.
 * Đo theo chuỗi mẫu của cả mười chữ số rồi lấy bản rộng nhất, vì phông có chữ số kiểu cổ (Editorial) thì số 0
 * rộng hơn số 8. Chỉ đo theo dạng chuỗi nên chỉ đo lại khi độ dài đổi, không đo theo từng phần trăm giây.
 */
export function useFitDigits(
  box: RefObject<HTMLElement | null>,
  line: RefObject<HTMLElement | null>,
  shape: string,
  layout: string,
) {
  const shapeRef = useRef(shape);
  shapeRef.current = shape;
  const fitRef = useRef(() => {
    const container = box.current;
    const text = line.current;
    const digits = text?.querySelector<HTMLElement>(".cfop-digits-text");
    if (!container || !text || !digits) return;
    text.style.removeProperty("font-size");
    let size = Number.parseFloat(getComputedStyle(text).fontSize);
    const probes = Array.from("0123456789", digit => {
      const probe = digits.cloneNode(false) as HTMLElement;
      probe.textContent = shapeRef.current.replace(/8/g, digit);
      probe.setAttribute("data-ghost", shapeRef.current);
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText = "position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap";
      return probe;
    });
    text.append(...probes);
    const style = getComputedStyle(container);
    const available =
      (container.clientWidth - (Number.parseFloat(style.paddingLeft) || 0) - (Number.parseFloat(style.paddingRight) || 0)) * ROOM;
    // App Android nhân thêm cỡ chữ của máy vào mọi font-size, kể cả cỡ vừa đặt, nên phải đo lại một lần nữa.
    for (let pass = 0; pass < 2; pass++) {
      const width = Math.max(...probes.map(probe => probe.offsetWidth));
      if (!(width > 0 && available > 0 && width > available)) break;
      size = Math.floor((size * available) / width);
      text.style.setProperty("font-size", `${size}px`, "important");
    }
    for (const probe of probes) probe.remove();
  });

  useLayoutEffect(() => {
    fitRef.current();
  }, [shape, layout]);

  useEffect(() => {
    const fit = () => fitRef.current();
    const container = box.current;
    let width = container?.clientWidth;
    const resize =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            // Chỉ bề ngang mới cần đo lại; chiều cao đổi do chính cỡ chữ. Safari tính lại đơn vị cqw trễ một
            // nhịp sau khi xoay máy, nên số tự rộng ra quá khung cũng phải đo lại.
            const digits = line.current?.querySelector<HTMLElement>(".cfop-digits-text");
            const overflowing = Boolean(container && digits && digits.offsetWidth > container.clientWidth);
            if (!container || (container.clientWidth === width && !overflowing)) return;
            width = container.clientWidth;
            fit();
          });
    if (container) resize?.observe(container);
    if (line.current) resize?.observe(line.current);
    // Đổi phong cách, phông hay cỡ chữ đều đi qua thẻ <html>.
    const theme = new MutationObserver(fit);
    theme.observe(document.documentElement, { attributes: true });
    window.addEventListener("resize", fit);
    const fonts = document.fonts;
    void fonts?.ready.then(fit);
    fonts?.addEventListener?.("loadingdone", fit);
    // Phông không tải được thì chữ dự phòng có bề rộng khác, cũng phải đo lại.
    fonts?.addEventListener?.("loadingerror", fit);
    return () => {
      resize?.disconnect();
      theme.disconnect();
      window.removeEventListener("resize", fit);
      fonts?.removeEventListener?.("loadingdone", fit);
      fonts?.removeEventListener?.("loadingerror", fit);
    };
  }, [box, line]);
}
