import { useEffect, useState } from "react";
import { readCubes, type Cube } from "@/lib/cubes";
import { useCloudStateVersion } from "@/lib/useCloudStateVersion";

/** Các khối đang lưu; đọc lại khi sổ khối đổi hoặc dữ liệu tài khoản về. */
export function useCubes(): [Cube[], () => void] {
  const [cubes, setCubes] = useState(readCubes);
  const version = useCloudStateVersion();
  useEffect(() => {
    if (version > 0) setCubes(readCubes());
  }, [version]);
  return [cubes, () => setCubes(readCubes())];
}
