import type { Rgb } from "./stickerReader";

type Lab = [number, number, number];

function srgbToLinear(value: number): number {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/** sRGB → CIE Lab (D65). */
export function rgbToLab([r, g, b]: Rgb): Lab {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);
  const x = (0.4124 * lr + 0.3576 * lg + 0.1805 * lb) / 0.95047;
  const y = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  const z = (0.0193 * lr + 0.1192 * lg + 0.9505 * lb) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** Khoảng cách giữa hai màu, giảm trọng số độ sáng vì ánh sáng đổi giữa các mặt. */
function distance(a: Lab, b: Lab): number {
  return Math.hypot(0.5 * (a[0] - b[0]), a[1] - b[1], a[2] - b[2]);
}

export type PaletteSample = { letter: string; rgb: Rgb };

/** Bảng màu học từ các sticker đã biết đáp án; phân loại bằng láng giềng gần nhất trong không gian Lab. */
export class ColorPalette {
  private readonly samples: { letter: string; lab: Lab }[];

  constructor(samples: readonly PaletteSample[]) {
    this.samples = samples.map(sample => ({ letter: sample.letter, lab: rgbToLab(sample.rgb) }));
  }

  get letters(): string[] {
    return [...new Set(this.samples.map(sample => sample.letter))];
  }

  classify(rgb: Rgb): { letter: string; margin: number } {
    const lab = rgbToLab(rgb);
    let best = { letter: "?", distance: Infinity };
    let second = Infinity;
    const nearestByLetter = new Map<string, number>();
    for (const sample of this.samples) {
      const d = distance(lab, sample.lab);
      if (d < (nearestByLetter.get(sample.letter) ?? Infinity)) nearestByLetter.set(sample.letter, d);
    }
    for (const [letter, d] of nearestByLetter) {
      if (d < best.distance) {
        second = best.distance;
        best = { letter, distance: d };
      } else if (d < second) second = d;
    }
    return { letter: best.letter, margin: second === Infinity ? Infinity : second - best.distance };
  }
}
