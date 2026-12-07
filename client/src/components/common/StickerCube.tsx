import type { CSSProperties } from "react";

const FACES = {
  top: "WRBWGYRWO",
  front: "GRGWOBYWR",
  right: "BOYGWRWGB",
} as const;

const COLOR: Record<string, string> = {
  W: "var(--sticker-white)",
  Y: "var(--sticker-yellow)",
  R: "var(--sticker-red)",
  O: "var(--sticker-orange)",
  G: "var(--sticker-green)",
  B: "var(--sticker-blue)",
};

/** Khối Rubik trang trí bằng CSS 3D: ba mặt nhìn thấy, sticker bo mềm, không phụ thuộc WebGL. */
export function StickerCube({ size = 160, className }: { size?: number; className?: string }) {
  const half = size / 2;
  const faces: [string, string][] = [
    [FACES.top, `rotateX(90deg) translateZ(${half}px)`],
    [FACES.front, `translateZ(${half}px)`],
    [FACES.right, `rotateY(90deg) translateZ(${half}px)`],
  ];
  return (
    <div
      aria-hidden="true"
      className={className}
      style={{ width: size, height: size, perspective: size * 8, margin: `${size * 0.16}px auto` } as CSSProperties}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          position: "relative",
          transformStyle: "preserve-3d",
          transform: "rotateX(-26deg) rotateY(-38deg)",
        }}
      >
        {faces.map(([stickers, transform]) => (
          <div
            key={transform}
            style={{
              position: "absolute",
              inset: 0,
              display: "grid",
              gridTemplate: "repeat(3, 1fr) / repeat(3, 1fr)",
              gap: size * 0.04,
              padding: size * 0.035,
              borderRadius: size * 0.09,
              background: "var(--cube-body)",
              transform,
            }}
          >
            {[...stickers].map((letter, index) => (
              <i key={index} style={{ borderRadius: size * 0.065, background: COLOR[letter] }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
