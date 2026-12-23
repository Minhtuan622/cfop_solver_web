/** Hình vẽ Tết tự làm; màu lấy từ các lớp season-* trong styles/season.css. */
import { heartPath } from "./shapes";

function Blossom({ x, y, r, petal }: { x: number; y: number; r: number; petal: string }) {
  return (
    <g>
      {[0, 72, 144, 216, 288].map(angle => (
        <circle
          key={angle}
          cx={x + Math.sin((angle * Math.PI) / 180) * r}
          cy={y - Math.cos((angle * Math.PI) / 180) * r}
          r={r * 0.72}
          className={petal}
        />
      ))}
      <circle cx={x} cy={y} r={r * 0.5} className="season-fill-carrot" />
    </g>
  );
}

const BRANCHES = "M44 88 Q42 62 46 46 Q50 30 42 12 M45 60 Q30 52 18 36 M46 48 Q62 42 72 24 M43 74 Q56 68 70 58 M28 47 Q18 52 12 60";
const BLOOMS: readonly (readonly [number, number, number])[] = [
  [42, 12, 6],
  [18, 36, 6],
  [72, 24, 6],
  [70, 58, 5.5],
  [12, 60, 5],
  [46, 34, 5],
  [32, 50, 4.5],
  [60, 42, 4.5],
  [54, 70, 4],
  [30, 22, 4],
  [60, 16, 3.5],
];

/** Chậu mai vàng hoặc đào phai. */
export function FlowerTree({ kind, className }: { kind: "mai" | "dao"; className?: string }) {
  const petal = kind === "mai" ? "season-fill-mai" : "season-fill-pink";
  return (
    <svg viewBox="0 0 90 110" className={className}>
      <path d={BRANCHES} strokeWidth="3.5" className="season-line season-line-wood" />
      {BLOOMS.map(([x, y, r]) => (
        <Blossom key={`${x}-${y}`} x={x} y={y} r={r} petal={petal} />
      ))}
      <circle cx="24" cy="30" r="2.5" className="season-fill-green" />
      <circle cx="62" cy="28" r="2.5" className="season-fill-green" />
      <circle cx="50" cy="20" r="2.5" className="season-fill-green" />
      <path d="M26 86 H64 L59 108 H31 Z" className="season-fill-red" />
      <rect x="23" y="83" width="44" height="7" rx="3" className="season-fill-gold" />
      <path d="M45 93 L50 98 L45 103 L40 98 Z" className="season-fill-gold" />
    </svg>
  );
}

/** Dê vàng cầm lì xì, linh vật năm Đinh Mùi 2027. Tết trùng Valentine thì ôm trái tim. */
export function Goat({ className, heart }: { className?: string; heart?: boolean }) {
  return (
    <svg viewBox="0 0 80 108" className={className}>
      <rect x="25" y="86" width="10" height="20" rx="4" className="season-fill-cream" />
      <rect x="45" y="86" width="10" height="20" rx="4" className="season-fill-cream" />
      <rect x="24" y="101" width="12" height="6" rx="2" className="season-fill-wood" />
      <rect x="44" y="101" width="12" height="6" rx="2" className="season-fill-wood" />
      <ellipse cx="40" cy="73" rx="21" ry="22" className="season-fill-red" />
      <path d="M40 58 L40 94" strokeWidth="2" className="season-line season-line-gold" />
      <path d="M28 22 Q14 6 8 22 Q8 30 16 28" strokeWidth="6" className="season-line season-line-wood" />
      <path d="M52 22 Q66 6 72 22 Q72 30 64 28" strokeWidth="6" className="season-line season-line-wood" />
      <ellipse cx="16" cy="40" rx="10" ry="5" transform="rotate(25 16 40)" className="season-fill-cream" />
      <ellipse cx="64" cy="40" rx="10" ry="5" transform="rotate(-25 64 40)" className="season-fill-cream" />
      <ellipse cx="40" cy="39" rx="20" ry="21" className="season-fill-cream" />
      <ellipse cx="40" cy="49" rx="12" ry="9" className="season-fill-pink-soft" />
      <circle cx="31" cy="35" r="2.6" className="season-fill-coal" />
      <circle cx="49" cy="35" r="2.6" className="season-fill-coal" />
      <circle cx="36" cy="47" r="1.6" className="season-fill-coal" />
      <circle cx="44" cy="47" r="1.6" className="season-fill-coal" />
      <path d="M34 52 Q40 57 46 52" strokeWidth="1.8" className="season-line season-line-coal" />
      <circle cx="26" cy="44" r="3.5" className="season-fill-pink" />
      <circle cx="54" cy="44" r="3.5" className="season-fill-pink" />
      {heart ? (
        <path d={heartPath(40, 78, 13)} className="season-fill-pink" />
      ) : (
        <>
          <rect x="31" y="67" width="18" height="24" rx="2" className="season-fill-red-deep" />
          <circle cx="40" cy="79" r="5" className="season-fill-gold" />
        </>
      )}
      <ellipse cx="30" cy="77" rx="6" ry="5" className="season-fill-cream" />
      <ellipse cx="50" cy="77" rx="6" ry="5" className="season-fill-cream" />
    </svg>
  );
}

/** Đèn lồng đỏ hình trái tim, có tua. */
export function HeartLantern({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 100" className={className}>
      <g className="season-sway">
        <path d="M30 0 V16" strokeWidth="1.4" className="season-line season-line-wire" />
        <rect x="22" y="14" width="16" height="7" rx="2" className="season-fill-gold" />
        <path d={heartPath(30, 45, 26)} className="season-fill-red" />
        <path d="M30 34 V68 M30 34 Q12 30 14 48 M30 34 Q48 30 46 48" strokeWidth="1.6" className="season-line season-line-gold" />
        <rect x="24" y="69" width="12" height="6" rx="2" className="season-fill-gold" />
        <path d="M27 75 L25 96 M30 75 V98 M33 75 L35 96" strokeWidth="2" className="season-line season-line-gold" />
      </g>
    </svg>
  );
}

/** Bánh chưng và hai phong lì xì. */
export function TetTreats({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 62" className={className}>
      <g transform="rotate(-10 46 32)">
        <rect x="36" y="14" width="20" height="32" rx="3" className="season-fill-red" />
        <path d="M36 18 L46 25 L56 18" strokeWidth="1.5" className="season-line season-line-gold" />
        <circle cx="46" cy="33" r="5" className="season-fill-gold" />
      </g>
      <rect x="4" y="30" width="40" height="30" rx="4" className="season-fill-green" />
      <path d="M15 30 V60 M33 30 V60 M4 40 H44 M4 51 H44" strokeWidth="1.8" className="season-line season-line-cream" />
    </svg>
  );
}

/** Một chùm pháo hoa. */
export function Firework({ className, delay, tone }: { className?: string; delay: string; tone: "red" | "gold" | "pink" }) {
  return (
    <svg viewBox="0 0 40 40" className={className}>
      <g className="season-burst" style={{ animationDelay: delay }}>
        {[0, 45, 90, 135, 180, 225, 270, 315].map(angle => (
          <path key={angle} d="M20 11 V3" strokeWidth="2.4" transform={`rotate(${angle} 20 20)`} className={`season-line season-line-${tone}`} />
        ))}
        <circle cx="20" cy="20" r="2.5" className="season-fill-mai" />
      </g>
    </svg>
  );
}
