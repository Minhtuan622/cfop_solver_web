/** Chạy trong trang: đo cắt, che, tràn của bố cục đang hiện. Tự chứa, không dùng biến ngoài. */
export type Issue = { kind: string; el: string; text: string; detail: string; box: [number, number, number, number] };
export type Probe = { issues: Issue[]; h1: string[]; title: string; docOverflow: number; controls: number; checked: number };

export function probe(options: { hits: boolean; coarse: boolean }): Probe {
  const issues: Issue[] = [];
  (window as unknown as { __qa: Element[] }).__qa = [];
  const W = window.innerWidth, H = window.innerHeight;
  const seen = new Set<string>();
  const describe = (el: Element) => {
    const parts: string[] = [];
    for (let node: Element | null = el, i = 0; node && i < 3 && node !== document.body; node = node.parentElement, i += 1) {
      const cls = (node.getAttribute("class") ?? "").split(/\s+/).filter(Boolean).slice(0, 5).join(".");
      const data = [...node.attributes].filter(a => /^data-(?!state|radix|loc|focus-id)/.test(a.name)).map(a => `[${a.name}]`).slice(0, 2).join("");
      parts.unshift(node.tagName.toLowerCase() + (node.id && !/[:«»]|\d{2}/.test(node.id) ? `#${node.id}` : "") + data + (cls ? `.${cls}` : ""));
    }
    return parts.join(" > ").slice(0, 330);
  };
  const label = (el: Element) => (el.getAttribute("aria-label") || (el as HTMLElement).innerText || el.textContent || (el as HTMLInputElement).placeholder || "").replace(/\s+/g, " ").trim().slice(0, 60);
  const push = (kind: string, el: Element, detail: string, r?: DOMRect) => {
    const box = r ?? el.getBoundingClientRect();
    const key = `${kind}|${describe(el)}`;
    if (seen.has(key)) return;
    seen.add(key);
    (window as unknown as { __qa: Element[] }).__qa.push(el);
    issues.push({ kind, el: describe(el), text: label(el), detail, box: [box.x, box.y, box.width, box.height].map(v => Math.round(v * 10) / 10) as Issue["box"] });
  };
  const styles = new Map<Element, CSSStyleDeclaration>();
  const css = (el: Element) => { let s = styles.get(el); if (!s) { s = getComputedStyle(el); styles.set(el, s); } return s; };
  const topModal = [...document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')].filter(d => d.getBoundingClientRect().width > 0 && css(d).visibility !== "hidden").at(-1) ?? null;
  const shown = (el: Element): boolean => {
    if (el.closest('[aria-hidden="true"], [inert], [data-sonner-toaster]')) return false;
    if (topModal && !topModal.contains(el)) return false;
    if (!(el as HTMLElement).checkVisibility?.({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  };
  const srOnly = (el: Element) => { for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) { const r = n.getBoundingClientRect(); if ((r.width <= 1.5 || r.height <= 1.5) && css(n).overflow !== "visible") return true; if (css(n).clipPath === "inset(50%)") return true; } return false; };
  const scrolls = (v: string) => v === "auto" || v === "scroll";
  const clips = (v: string) => v === "hidden" || v === "clip";
  /** Tổ tiên nào cắt mất phần tử mà người dùng không cuộn tới được. */
  const cutBy = (el: Element, r: { left: number; right: number; top: number; bottom: number }) => {
    let left = r.left, right = r.right, top = r.top, bottom = r.bottom;
    let node: Element | null = el.parentElement, position = css(el).position;
    let xOk = false, yOk = false;
    // Link nằm trong dòng rút gọn "…": phần vượt mép là chủ đích, dòng đó đã đếm ở nhóm ellipsis.
    for (let n: Element | null = el.parentElement, i = 0; n && i < 3; n = n.parentElement, i += 1) if (css(n).textOverflow === "ellipsis") return null;
    while (node && node !== document.documentElement) {
      const s = css(node);
      const skip = position === "fixed" || (position === "absolute" && s.position === "static" && s.transform === "none" && s.containerType === "normal");
      if (position === "fixed" && (s.transform !== "none" || s.filter !== "none")) position = "absolute";
      if (!skip) {
        const b = node.getBoundingClientRect();
        const xs = scrolls(s.overflowX) && node.scrollWidth > node.clientWidth + 1, ys = scrolls(s.overflowY) && node.scrollHeight > node.clientHeight + 1;
        if (xs) { xOk = true; left = Math.max(left, b.left); right = Math.min(right, b.right); }
        if (ys) { yOk = true; top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom); }
        const sx = node === document.body, sy = sx;
        if (!xOk && !sx && (clips(s.overflowX) || scrolls(s.overflowX))) { const over = Math.max(b.left - left, right - b.right); if (over > 2 && right > left) return { node, axis: "x", over }; }
        if (!yOk && !sy && (clips(s.overflowY) || scrolls(s.overflowY))) { const over = Math.max(b.top - top, bottom - b.bottom); if (over > 2 && bottom > top) return { node, axis: "y", over }; }
        if (s.position !== "static") position = s.position; else if (position === "absolute") position = "static";
      }
      node = node.parentElement;
    }
    if (!xOk && (left < -2 || right > W + 2)) return { node: document.documentElement, axis: "x", over: Math.max(-left, right - W) };
    return null;
  };

  const root = document.documentElement;
  const docOverflow = Math.max(root.scrollWidth, document.body.scrollWidth) - W;
  if (docOverflow > 1) push("doc-overflow", root, `tài liệu rộng hơn khung ${docOverflow}px`);

  // 1. Chữ bị cắt / vượt mép.
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    if (!text.nodeValue?.trim()) continue;
    const el = text.parentElement!;
    if (["SCRIPT", "STYLE", "NOSCRIPT", "TITLE", "OPTION"].includes(el.tagName) || !shown(el) || srOnly(el)) continue;
    range.selectNodeContents(text);
    const r = range.getBoundingClientRect();
    if (r.width < 1) continue;
    // Rút gọn có chủ đích: ellipsis hay giới hạn số dòng.
    let short: Element | null = null;
    for (let n: Element | null = el, i = 0; n && i < 4; n = n.parentElement, i += 1) { const s = css(n); if (s.textOverflow === "ellipsis" || (s.webkitLineClamp && s.webkitLineClamp !== "none")) { short = n; break; } }
    if (short) {
      if (short.scrollWidth > short.clientWidth + 1 || short.scrollHeight > short.clientHeight + 2) {
        const value = (short.textContent ?? "").trim();
        const kind = /^[\d.:,+%\s#–-]+$|^(DNF|DNS)$/.test(value) ? "ellipsis-number" : short.closest("button,[role=button],[role=tab],label,h1,th") ? "ellipsis-label" : "ellipsis";
        push(kind, short, `${short.scrollWidth}/${short.clientWidth}`);
      }
      continue;
    }
    const cut = cutBy(el, r);
    if (cut) push(cut.axis === "x" ? "text-cut-x" : "text-cut-y", el, `vượt ${cut.over.toFixed(1)}px khỏi ${cut.node === root ? "khung nhìn" : describe(cut.node)}`, r);
    // Chữ to hơn hộp chứa của chính nó (đè sang phần tử bên cạnh).
    const own = el.getBoundingClientRect();
    if (css(el).display !== "inline" && r.right > own.right + 3 && !scrolls(css(el).overflowX)) push("text-spill", el, `chữ rộng hơn hộp ${(r.right - own.right).toFixed(1)}px`, r);
  }

  // 2. Vùng con cuộn ngang: phải có chủ đích (có tên, tới được bằng bàn phím).
  for (const el of document.querySelectorAll<HTMLElement>("body *")) {
    if (el.scrollWidth <= el.clientWidth + 2 || el.clientWidth === 0) continue;
    const s = css(el);
    if (!shown(el)) continue;
    if (scrolls(s.overflowX)) {
      const focusable = el.tabIndex >= 0 || el.querySelector('a[href],button:not([disabled]),input,select,textarea,[tabindex="0"]') !== null;
      push(focusable ? "xscroll" : "xscroll-nokey", el, `${el.scrollWidth}/${el.clientWidth}`);
    }
  }
  for (const el of document.querySelectorAll<HTMLElement>("body *")) {
    if (el.scrollHeight <= el.clientHeight + 4 || el.clientHeight === 0 || !shown(el)) continue;
    const s = css(el);
    if (scrolls(s.overflowY) && el.clientHeight < 44) push("yscroll-tiny", el, `cao ${el.clientHeight}, nội dung ${el.scrollHeight}`);
  }

  // 3. Điều khiển: cắt mép và điểm nhận sự kiện thật.
  const SELECTOR = 'button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=radio],[role=checkbox],[role=switch],[role=combobox],[role=menuitem],[role=slider],[role=option]';
  const controls = [...document.querySelectorAll<HTMLElement>(SELECTOR)].filter(el => shown(el) && !srOnly(el) && css(el).pointerEvents !== "none" && el.tagName !== "svg" && !(el instanceof SVGElement));
  let checked = 0;
  const saved: [Element, number, number][] = [];
  const winX = window.scrollX, winY = window.scrollY;
  const bringIn = (el: HTMLElement) => {
    // Chỉ cuộn những vùng người dùng cuộn được; vùng overflow:hidden thì để nguyên.
    for (let n = el.parentElement; n && n !== document.body && n !== root; n = n.parentElement) {
      const s = css(n);
      const r = el.getBoundingClientRect(), b = n.getBoundingClientRect();
      if (scrolls(s.overflowY) && n.scrollHeight > n.clientHeight + 1) { if (!saved.some(x => x[0] === n)) saved.push([n, n.scrollLeft, n.scrollTop]); n.scrollTo({ behavior: "instant" as ScrollBehavior, top: n.scrollTop + r.top + r.height / 2 - (b.top + b.height / 2) }); }
      if (scrolls(s.overflowX) && n.scrollWidth > n.clientWidth + 1) { if (!saved.some(x => x[0] === n)) saved.push([n, n.scrollLeft, n.scrollTop]); n.scrollTo({ behavior: "instant" as ScrollBehavior, left: n.scrollLeft + r.left + r.width / 2 - (b.left + b.width / 2) }); }
    }
    const s = css(root), sb = css(document.body);
    if (!clips(s.overflowY) && !clips(sb.overflowY)) { const r = el.getBoundingClientRect(); window.scrollTo({ left: winX, top: window.scrollY + r.top + r.height / 2 - H / 2, behavior: "instant" as ScrollBehavior }); }
  };
  if (options.hits) for (const el of controls) {
    checked += 1;
    bringIn(el);
    const rects = [...el.getClientRects()].filter(r => r.width > 1 && r.height > 1);
    const r = (css(el).display === "inline" ? rects[0] : el.getBoundingClientRect()) as DOMRect | undefined;
    if (!r) continue;
    const cut = cutBy(el, r);
    if (cut) push(cut.axis === "x" ? "control-cut-x" : "control-cut-y", el, `vượt ${cut.over.toFixed(1)}px khỏi ${cut.node === root ? "khung nhìn" : describe(cut.node)}`, r);
    const mine = (x: number, y: number) => {
      const hit = document.elementFromPoint(x, y);
      if (!hit) return { ok: false, hit: "ngoài màn" };
      const labels = (el as HTMLInputElement).labels;
      const ok = el.contains(hit) || (labels ? [...labels].some(l => l.contains(hit)) : false) || hit.closest("[data-sonner-toaster]") !== null || (hit instanceof HTMLElement && hit.contains(el) && el.tagName === "INPUT" && hit.tagName === "LABEL");
      return { ok, hit: describe(hit) };
    };
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    const center = mine(cx, cy);
    if (!center.ok) {
      // Bộ chọn dạng khối SVG/ảnh hoặc ô nhập ẩn thị giác: nhãn thay nó nhận chạm.
      if (css(el).opacity === "0") continue;
      // Cột dính (sticky) cao hơn màn: cuộn hết trang mới thấy phần cuối. Tách riêng khỏi lỗi che thật.
      const boxes: Element[] = [root]; for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) if (scrolls(css(n).overflowY) && n.scrollHeight > n.clientHeight + 1) boxes.push(n);
      let reached = "";
      for (const [end, name] of [[1e7, "cuối"], [0, "đầu"]] as const) {
        for (const n of boxes) { if (!saved.some(x => x[0] === n)) saved.push([n, n.scrollLeft, n.scrollTop]); n.scrollTo({ top: end, behavior: "instant" as ScrollBehavior }); }
        const q = el.getBoundingClientRect(); if (mine(q.x + q.width / 2, q.y + q.height / 2).ok) { reached = name; break; }
      }
      // Link trong dòng rút gọn "…": tâm của cả câu nằm ở phần đã rút, phần còn hiện vẫn bấm được.
      let cutLine = false; for (let n: Element | null = el.parentElement, i = 0; n && i < 3; n = n.parentElement, i += 1) if (css(n).textOverflow === "ellipsis") cutLine = true;
      if (cutLine) { bringIn(el); const q = el.getBoundingClientRect(); if (mine(q.left + 6, q.top + q.height / 2).ok) continue; }
      if (reached) { push("reach-end", el, `chỉ bấm được khi cuộn tới ${reached} trang; ở giữa: ${center.hit}`, r); continue; }
      push(topModal ? "dialog-covered" : "covered", el, `tâm (${Math.round(cx)},${Math.round(cy)}) trúng ${center.hit}`, r);
      continue;
    }
    const ix = Math.min(6, r.width / 4), iy = Math.min(6, r.height / 4);
    const edges = [[r.left + ix, cy], [r.right - ix, cy], [cx, r.top + iy], [cx, r.bottom - iy]].map(([x, y]) => ({ x: x!, y: y!, ...mine(x!, y!) })).filter(p => !p.ok);
    if (edges.length) push("edge-covered", el, edges.map(p => `(${Math.round(p.x)},${Math.round(p.y)}) ${p.hit}`).join(" ; "), r);
    if (options.coarse && r.width < 24 && r.height < 24 && css(el).display !== "inline") push("target-24", el, `${r.width.toFixed(0)}×${r.height.toFixed(0)}`, r);
  }
  for (const [n, x, y] of saved) n.scrollTo({ left: x, top: y, behavior: "instant" as ScrollBehavior });
  window.scrollTo({ left: winX, top: winY, behavior: "instant" as ScrollBehavior });

  const h1 = [...document.querySelectorAll("h1")].filter(h => !h.closest('[aria-hidden="true"],[inert]') && (h as HTMLElement).checkVisibility?.({ visibilityProperty: true })).map(h => (h.textContent ?? "").trim());
  return { issues, h1, title: document.title, docOverflow, controls: controls.length, checked };
}
