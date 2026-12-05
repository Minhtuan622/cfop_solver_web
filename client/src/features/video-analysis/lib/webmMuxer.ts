/**
 * Ghép các frame đã mã hoá (VP8/VP9 từ WebCodecs `VideoEncoder`) thành file WebM, toàn bộ trong bộ nhớ.
 * Có Duration và Cues (đặt trước Cluster) để thẻ `<video>` biết độ dài và tua được ngay.
 */

export type EncodedVideoFrameData = { data: Uint8Array; timestampUs: number; keyFrame: boolean };

export type WebmVideoTrack = { codecId: "V_VP8" | "V_VP9"; width: number; height: number; fps: number };

const MAX_BLOCK_OFFSET_MS = 32_767;

type Bytes = Uint8Array;

function concat(parts: readonly Bytes[]): Bytes {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function idBytes(id: number): Bytes {
  const bytes: number[] = [];
  for (let value = id; value > 0; value = Math.floor(value / 256)) bytes.unshift(value % 256);
  return Uint8Array.from(bytes);
}

/** Độ dài phần tử dạng VINT: bit đánh dấu ở đầu cho biết số byte. */
function sizeBytes(size: number): Bytes {
  for (let length = 1; length <= 8; length += 1) {
    if (size >= 2 ** (7 * length) - 1) continue;
    const bytes = new Uint8Array(length);
    let value = size;
    for (let index = length - 1; index >= 0; index -= 1) {
      bytes[index] = value % 256;
      value = Math.floor(value / 256);
    }
    bytes[0] |= 0x80 >> (length - 1);
    return bytes;
  }
  throw new Error(`EBML size too large: ${size}`);
}

function uintBytes(value: number, width?: number): Bytes {
  const bytes: number[] = [];
  for (let rest = value; rest > 0 || bytes.length === 0; rest = Math.floor(rest / 256)) bytes.unshift(rest % 256);
  while (width !== undefined && bytes.length < width) bytes.unshift(0);
  return Uint8Array.from(bytes);
}

function element(id: number, payload: Bytes | readonly Bytes[]): Bytes {
  const body = Array.isArray(payload) ? concat(payload) : (payload as Bytes);
  return concat([idBytes(id), sizeBytes(body.length), body]);
}

const uint = (id: number, value: number, width?: number) => element(id, uintBytes(value, width));
const text = (id: number, value: string) => element(id, new TextEncoder().encode(value));

function float64(id: number, value: number): Bytes {
  const body = new Uint8Array(8);
  new DataView(body.buffer).setFloat64(0, value);
  return element(id, body);
}

const ID = {
  ebml: 0x1a45dfa3,
  ebmlVersion: 0x4286,
  ebmlReadVersion: 0x42f7,
  ebmlMaxIdLength: 0x42f2,
  ebmlMaxSizeLength: 0x42f3,
  docType: 0x4282,
  docTypeVersion: 0x4287,
  docTypeReadVersion: 0x4285,
  segment: 0x18538067,
  info: 0x1549a966,
  timestampScale: 0x2ad7b1,
  muxingApp: 0x4d80,
  writingApp: 0x5741,
  duration: 0x4489,
  tracks: 0x1654ae6b,
  trackEntry: 0xae,
  trackNumber: 0xd7,
  trackUid: 0x73c5,
  trackType: 0x83,
  flagLacing: 0x9c,
  defaultDuration: 0x23e383,
  codecId: 0x86,
  video: 0xe0,
  pixelWidth: 0xb0,
  pixelHeight: 0xba,
  cues: 0x1c53bb6b,
  cuePoint: 0xbb,
  cueTime: 0xb3,
  cueTrackPositions: 0xb7,
  cueTrack: 0xf7,
  cueClusterPosition: 0xf1,
  cluster: 0x1f43b675,
  timestamp: 0xe7,
  simpleBlock: 0xa3,
} as const;

function simpleBlock(frame: EncodedVideoFrameData, relativeMs: number): Bytes {
  const header = new Uint8Array(4);
  header[0] = 0x81;
  new DataView(header.buffer).setInt16(1, relativeMs);
  header[3] = frame.keyFrame ? 0x80 : 0;
  return element(ID.simpleBlock, [header, frame.data]);
}

/** Mở Cluster mới ở mỗi keyframe (Cues chỉ trỏ tới cluster bắt đầu bằng keyframe) hoặc khi lệch thời gian vượt giới hạn int16 của SimpleBlock. */
function buildClusters(frames: readonly EncodedVideoFrameData[]) {
  const clusters: { timeMs: number; keyFrame: boolean; bytes: Bytes }[] = [];
  let current: { timeMs: number; keyFrame: boolean; blocks: Bytes[] } | null = null;
  const flush = () => {
    if (current)
      clusters.push({
        timeMs: current.timeMs,
        keyFrame: current.keyFrame,
        bytes: element(ID.cluster, [uint(ID.timestamp, current.timeMs), ...current.blocks]),
      });
  };
  for (const frame of frames) {
    const timeMs = Math.round(frame.timestampUs / 1000);
    if (!current || frame.keyFrame || timeMs - current.timeMs > MAX_BLOCK_OFFSET_MS) {
      flush();
      current = { timeMs, keyFrame: frame.keyFrame, blocks: [] };
    }
    current.blocks.push(simpleBlock(frame, timeMs - current.timeMs));
  }
  flush();
  return clusters;
}

export function muxWebm(
  track: WebmVideoTrack,
  frames: readonly EncodedVideoFrameData[],
  { durationMs, appName = "cfop-solver-studio" }: { durationMs: number; appName?: string }
): Uint8Array {
  if (!frames.length || !frames[0].keyFrame) throw new Error("WebM needs a keyframe first");
  for (let index = 1; index < frames.length; index += 1)
    if (frames[index].timestampUs < frames[index - 1].timestampUs) throw new Error("Frames must be in timestamp order");

  const header = element(ID.ebml, [
    uint(ID.ebmlVersion, 1),
    uint(ID.ebmlReadVersion, 1),
    uint(ID.ebmlMaxIdLength, 4),
    uint(ID.ebmlMaxSizeLength, 8),
    text(ID.docType, "webm"),
    uint(ID.docTypeVersion, 4),
    uint(ID.docTypeReadVersion, 2),
  ]);
  const info = element(ID.info, [
    uint(ID.timestampScale, 1_000_000),
    text(ID.muxingApp, appName),
    text(ID.writingApp, appName),
    float64(ID.duration, durationMs),
  ]);
  const tracks = element(ID.tracks, [
    element(ID.trackEntry, [
      uint(ID.trackNumber, 1),
      uint(ID.trackUid, 1),
      uint(ID.trackType, 1),
      uint(ID.flagLacing, 0),
      uint(ID.defaultDuration, Math.round(1e9 / track.fps)),
      text(ID.codecId, track.codecId),
      element(ID.video, [uint(ID.pixelWidth, track.width), uint(ID.pixelHeight, track.height)]),
    ]),
  ]);
  const clusters = buildClusters(frames);
  // Vị trí cluster ghi cố định 8 byte để kích thước Cues không phụ thuộc vào chính các vị trí đó.
  const cuesFor = (positions: readonly number[]) =>
    element(
      ID.cues,
      clusters.flatMap((cluster, index) =>
        !cluster.keyFrame
          ? []
          : element(ID.cuePoint, [
          uint(ID.cueTime, cluster.timeMs),
          element(ID.cueTrackPositions, [uint(ID.cueTrack, 1), uint(ID.cueClusterPosition, positions[index], 8)]),
            ])
      )
    );
  const cuesLength = cuesFor(clusters.map(() => 0)).length;
  const positions: number[] = [];
  let offset = info.length + tracks.length + cuesLength;
  for (const cluster of clusters) {
    positions.push(offset);
    offset += cluster.bytes.length;
  }
  const segment = element(ID.segment, [info, tracks, cuesFor(positions), ...clusters.map(cluster => cluster.bytes)]);
  return concat([header, segment]);
}
