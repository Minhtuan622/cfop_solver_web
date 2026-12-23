/** Valentine, 8/3 và 20/10. */
import { heartPath } from "./shapes";

export function HeartBalloons({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 76 110" className={className}>
      <path d="M22 46 Q28 74 38 106 M54 34 Q48 70 38 106" strokeWidth="1.4" className="season-line season-line-wire" />
      <g className="season-sway">
        <path d={heartPath(22, 30, 18)} className="season-fill-red" />
        <ellipse cx="13" cy="22" rx="3.5" ry="5.5" className="season-shine" />
      </g>
      <g className="season-sway" style={{ animationDelay: "0.9s" }}>
        <path d={heartPath(54, 20, 16)} className="season-fill-pink" />
        <ellipse cx="46" cy="13" rx="3" ry="5" className="season-shine" />
      </g>
      <path d="M38 106 Q28 98 30 108 Z M38 106 Q48 98 46 108 Z" className="season-fill-gold" />
    </svg>
  );
}

export function TeddyBear({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 98" className={className}>
      <ellipse cx="22" cy="90" rx="13" ry="8" className="season-fill-wood" />
      <ellipse cx="58" cy="90" rx="13" ry="8" className="season-fill-wood" />
      <ellipse cx="40" cy="70" rx="24" ry="25" className="season-fill-sack" />
      <circle cx="21" cy="14" r="10" className="season-fill-sack" />
      <circle cx="59" cy="14" r="10" className="season-fill-sack" />
      <circle cx="21" cy="14" r="5" className="season-fill-pink-soft" />
      <circle cx="59" cy="14" r="5" className="season-fill-pink-soft" />
      <circle cx="40" cy="32" r="24" className="season-fill-sack" />
      <ellipse cx="40" cy="40" rx="12" ry="9" className="season-fill-cream" />
      <circle cx="31" cy="28" r="2.8" className="season-fill-coal" />
      <circle cx="49" cy="28" r="2.8" className="season-fill-coal" />
      <ellipse cx="40" cy="36" rx="4" ry="3" className="season-fill-coal" />
      <path d="M40 39 V43 M35 43 Q40 47 45 43" strokeWidth="1.6" className="season-line season-line-coal" />
      <path d={heartPath(40, 72, 14)} className="season-fill-red" />
      <ellipse cx="24" cy="70" rx="8" ry="7" className="season-fill-wood" />
      <ellipse cx="56" cy="70" rx="8" ry="7" className="season-fill-wood" />
    </svg>
  );
}

export function LoveLetter({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 44" className={className}>
      <rect x="3" y="8" width="50" height="34" rx="4" className="season-fill-snow" />
      <path d="M5 11 L28 29 L51 11" strokeWidth="1.8" className="season-line season-line-pink" />
      <path d={heartPath(28, 28, 8)} className="season-fill-red" />
    </svg>
  );
}

const TULIPS: readonly (readonly [number, number])[] = [
  [20, 30],
  [34, 18],
  [50, 24],
  [62, 36],
  [34, 40],
];

/** Bó hoa gói giấy: tulip cho 8/3, hồng cho 20/10, hướng dương cho 20/11. */
export function Bouquet({ kind, className }: { kind: "tulip" | "rose" | "sunflower"; className?: string }) {
  return (
    <svg viewBox="0 0 80 108" className={className}>
      <path d="M20 34 L40 84 M34 24 L40 84 M50 28 L40 84 M62 40 L40 84 M34 46 L40 84" strokeWidth="2.5" className="season-line season-line-leaf" />
      <ellipse cx="17" cy="54" rx="11" ry="5" transform="rotate(40 17 54)" className="season-fill-green" />
      <ellipse cx="63" cy="56" rx="11" ry="5" transform="rotate(-40 63 56)" className="season-fill-green" />
      {TULIPS.map(([x, y], index) => {
        if (kind === "tulip") {
          return (
            <path
              key={x + y}
              d={`M${x - 9} ${y - 9} L${x - 4} ${y - 2} L${x} ${y - 11} L${x + 4} ${y - 2} L${x + 9} ${y - 9} Q${x + 11} ${y + 9} ${x} ${y + 9} Q${x - 11} ${y + 9} ${x - 9} ${y - 9} Z`}
              className={["season-fill-red", "season-fill-pink", "season-fill-gold"][index % 3]}
            />
          );
        }
        if (kind === "rose") {
          return (
            <g key={x + y}>
              <circle cx={x} cy={y} r="9.5" className={index % 2 ? "season-fill-pink" : "season-fill-red"} />
              <path d={`M${x - 5.5} ${y - 1} Q${x} ${y - 8} ${x + 5.5} ${y - 1} M${x - 3.5} ${y + 3} Q${x} ${y - 3} ${x + 3.5} ${y + 3}`} strokeWidth="1.3" className="season-line season-line-cream" />
            </g>
          );
        }
        return (
          <g key={x + y}>
            {Array.from({ length: 10 }, (_, petal) => (
              <ellipse key={petal} cx={x} cy={y - 7} rx="2.6" ry="5.5" transform={`rotate(${petal * 36} ${x} ${y})`} className="season-fill-mai" />
            ))}
            <circle cx={x} cy={y} r="4.5" className="season-fill-wood" />
          </g>
        );
      })}
      <path d="M12 58 L40 108 L68 58 Q54 70 40 64 Q26 70 12 58 Z" className={kind === "sunflower" ? "season-fill-cream" : "season-fill-pink-soft"} />
      <path d="M31 88 H49" strokeWidth="5" className="season-line season-line-red" />
      <path d="M40 88 Q28 80 30 90 Z M40 88 Q52 80 50 90 Z" className="season-fill-red" />
    </svg>
  );
}
