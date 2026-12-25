// Chỉ cho ảnh chụp: máy chủ chạy như thể đang là thời điểm FAKE_NOW.
if (process.env.FAKE_NOW) {
  const RealDate = Date;
  const offset = RealDate.parse(process.env.FAKE_NOW) - RealDate.now();
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [RealDate.now() + offset]));
    }
    static now() {
      return RealDate.now() + offset;
    }
  };
}
