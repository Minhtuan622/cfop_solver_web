/** Kiểu cuộn cho `scrollIntoView`/`scrollTo`: máy bật "giảm chuyển động" thì nhảy thẳng, CSS không chặn được cuộn bằng JS. */
export function scrollBehavior(): ScrollBehavior {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}
