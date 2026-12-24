/** Trình duyệt nhúng trong app khác (Facebook, Messenger, Instagram, Zalo...). Google từ chối đăng nhập ở đó (disallowed_useragent). */
const EMBEDDED = /FBAN|FBAV|FB_IAB|Instagram|Zalo|MicroMessenger|musical_ly|BytedanceWebview|\bLine\/|; wv\)/i;

export function isInAppBrowser(userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent) {
  return EMBEDDED.test(userAgent);
}
