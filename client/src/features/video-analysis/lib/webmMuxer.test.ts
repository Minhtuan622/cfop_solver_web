import { describe, expect, it } from "vitest";
import { muxWebm, type EncodedVideoFrameData } from "./webmMuxer";

type Element = { id: number; start: number; dataStart: number; end: number };

function readVint(bytes: Uint8Array, offset: number, keepMarker: boolean) {
  const first = bytes[offset];
  let length = 1;
  while (length <= 8 && !(first & (0x80 >> (length - 1)))) length += 1;
  let value = keepMarker ? first : first & (0xff >> length);
  for (let index = 1; index < length; index += 1) value = value * 256 + bytes[offset + index];
  return { value, length };
}

function children(bytes: Uint8Array, start: number, end: number): Element[] {
  const found: Element[] = [];
  for (let offset = start; offset < end; ) {
    const id = readVint(bytes, offset, true);
    const size = readVint(bytes, offset + id.length, false);
    const dataStart = offset + id.length + size.length;
    found.push({ id: id.value, start: offset, dataStart, end: dataStart + size.value });
    offset = dataStart + size.value;
  }
  return found;
}

const uintOf = (bytes: Uint8Array, element: Element) =>
  bytes.subarray(element.dataStart, element.end).reduce((value, byte) => value * 256 + byte, 0);
const child = (bytes: Uint8Array, parent: Element, id: number) => children(bytes, parent.dataStart, parent.end).find(item => item.id === id)!;

function frames(count: number, fps: number, keyEvery: number): EncodedVideoFrameData[] {
  return Array.from({ length: count }, (_, index) => ({
    data: Uint8Array.from([index, index + 1, index + 2]),
    timestampUs: Math.round((index * 1e6) / fps),
    keyFrame: index % keyEvery === 0,
  }));
}

describe("muxWebm", () => {
  const input = frames(10, 30, 4);
  const bytes = muxWebm({ codecId: "V_VP9", width: 320, height: 240, fps: 30 }, input, { durationMs: 333 });
  const [header, segment] = children(bytes, 0, bytes.length);
  const sections = children(bytes, segment.dataStart, segment.end);

  it("writes a WebM header and a segment with info, tracks, cues and clusters", () => {
    expect(header.id).toBe(0x1a45dfa3);
    const docType = child(bytes, header, 0x4282);
    expect(String.fromCharCode(...bytes.subarray(docType.dataStart, docType.end))).toBe("webm");
    expect(segment.end).toBe(bytes.length);
    expect(sections.map(section => section.id)).toEqual([0x1549a966, 0x1654ae6b, 0x1c53bb6b, 0x1f43b675, 0x1f43b675, 0x1f43b675]);
  });

  it("records duration and track size", () => {
    const duration = child(bytes, sections[0], 0x4489);
    expect(new DataView(bytes.buffer, bytes.byteOffset + duration.dataStart, 8).getFloat64(0)).toBe(333);
    const video = child(bytes, child(bytes, sections[1], 0xae), 0xe0);
    expect(uintOf(bytes, child(bytes, video, 0xb0))).toBe(320);
    expect(uintOf(bytes, child(bytes, video, 0xba))).toBe(240);
  });

  it("starts a cluster at every keyframe and points each cue at its cluster", () => {
    const clusters = sections.filter(section => section.id === 0x1f43b675);
    const cuePoints = children(bytes, sections[2].dataStart, sections[2].end);
    expect(cuePoints).toHaveLength(clusters.length);
    cuePoints.forEach((cuePoint, index) => {
      const position = uintOf(bytes, child(bytes, child(bytes, cuePoint, 0xb7), 0xf1));
      expect(segment.dataStart + position).toBe(clusters[index].start);
      expect(uintOf(bytes, child(bytes, cuePoint, 0xb3))).toBe(uintOf(bytes, child(bytes, clusters[index], 0xe7)));
    });
  });

  it("stores every frame as a simple block with its relative time and key flag", () => {
    const blocks = sections
      .filter(section => section.id === 0x1f43b675)
      .flatMap(cluster => {
        const time = uintOf(bytes, child(bytes, cluster, 0xe7));
        return children(bytes, cluster.dataStart, cluster.end)
          .filter(item => item.id === 0xa3)
          .map(block => ({
            timeMs: time + new DataView(bytes.buffer, bytes.byteOffset + block.dataStart + 1, 2).getInt16(0),
            key: (bytes[block.dataStart + 3] & 0x80) !== 0,
            data: Array.from(bytes.subarray(block.dataStart + 4, block.end)),
          }));
      });
    expect(blocks).toEqual(
      input.map(frame => ({ timeMs: Math.round(frame.timestampUs / 1000), key: frame.keyFrame, data: Array.from(frame.data) }))
    );
  });

  it("rejects input a player could not decode", () => {
    const track = { codecId: "V_VP9" as const, width: 2, height: 2, fps: 30 };
    expect(() => muxWebm(track, [], { durationMs: 0 })).toThrow(/keyframe/);
    expect(() => muxWebm(track, frames(3, 30, 4).reverse(), { durationMs: 0 })).toThrow();
  });
});
