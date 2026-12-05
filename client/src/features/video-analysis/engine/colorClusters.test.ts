import { describe, expect, it } from "vitest";
import { adjacencyCounts, clusterColors, oppositePairs, uniformFaceClusters } from "./colorClusters";

describe("colorClusters", () => {
  it("gom màu thật về đúng cụm chuẩn gần nhất", () => {
    const clusters = clusterColors([[250, 250, 250], [20, 80, 200], [200, 40, 30]]);
    expect(clusters.assign([245, 245, 240]).cluster).toBe(0);
    expect(clusters.assign([25, 75, 190]).cluster).toBe(4);
  });
  it("tìm cặp đối diện là các màu không bao giờ kề nhau", () => {
    const solved = [...Array(9).fill(0), ...Array(9).fill(2), ...Array(9).fill(4)];
    // Khối đã giải: chỉ có các cặp (0,2) (0,4) (2,4) chung khối con; 1,3,5 là đối diện của 0,2,4.
    const opposite = oppositePairs(adjacencyCounts([solved]));
    expect(opposite[0]).not.toBe(2);
    expect(opposite[0]).not.toBe(4);
    expect(opposite[2]).not.toBe(4);
  });
  it("nhận ra ba mặt U/R/F đồng màu", () => {
    expect(uniformFaceClusters([...Array(9).fill(0), ...Array(9).fill(2), ...Array(9).fill(4)])).toEqual([0, 2, 4]);
    expect(uniformFaceClusters([...Array(9).fill(0), ...Array(9).fill(2), ...Array(9).fill(0)])).toBeNull();
  });
});
