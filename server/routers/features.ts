import { publicProcedure, router } from "../_core/trpc";
import { disabledFeatures } from "../services/siteFeatures";

export const featuresRouter = router({
  /** Tính năng đang tắt, để trang ẩn lối vào. Máy chủ vẫn chặn riêng ở từng lượt gọi. */
  disabled: publicProcedure.query(async () => [...(await disabledFeatures())]),
});
