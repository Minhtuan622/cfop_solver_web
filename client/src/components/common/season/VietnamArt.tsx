/** 30/4, 2/9 và Trung thu. */
import { starPoints } from "./shapes";

/** Cờ đỏ sao vàng trên cột. */
export function NationalFlag({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 78 108" className={className}>
      <path d="M8 8 V106" strokeWidth="4" className="season-line season-line-wood" />
      <circle cx="8" cy="6" r="4.5" className="season-fill-gold" />
      <g className="season-flutter">
        <rect x="10" y="10" width="60" height="40" className="season-fill-red" />
        <polygon points={starPoints(40, 31, 13)} className="season-fill-star" />
      </g>
    </svg>
  );
}

export function Lotus({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 70 60" className={className}>
      <ellipse cx="35" cy="50" rx="32" ry="8" className="season-fill-green" />
      <path d="M35 46 Q4 44 6 22 Q28 24 35 46 Z M35 46 Q66 44 64 22 Q42 24 35 46 Z" className="season-fill-pink-soft" />
      <path d="M35 46 Q12 36 18 10 Q38 22 35 46 Z M35 46 Q58 36 52 10 Q32 22 35 46 Z" className="season-fill-pink" />
      <path d="M35 46 Q22 24 35 2 Q48 24 35 46 Z" className="season-fill-pink-soft" />
    </svg>
  );
}

export function Dove({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 44" className={className}>
      <path d="M6 30 Q16 20 30 24 Q34 4 52 2 Q48 16 42 24 Q50 22 54 18 Q60 16 62 20 L56 23 Q52 38 34 38 Q22 38 16 34 L2 38 Z" className="season-fill-snow" />
      <circle cx="53" cy="20" r="1.4" className="season-fill-coal" />
      <path d="M61 21 Q56 30 46 32 M54 27 L58 30 M50 30 L52 35" strokeWidth="1.8" className="season-line season-line-leaf" />
    </svg>
  );
}

/** Đèn ông sao. */
export function StarLantern({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 70 110" className={className}>
      <path d="M35 38 L35 108" strokeWidth="3.5" className="season-line season-line-wood" />
      <g className="season-sway">
        <circle cx="35" cy="36" r="26" strokeWidth="2.5" className="season-line season-line-gold" />
        <polygon points={starPoints(35, 36, 33, 14)} className="season-fill-red" />
        <polygon points={starPoints(35, 36, 18, 8)} className="season-fill-gold" />
        <circle cx="35" cy="36" r="4" className="season-fill-red season-twinkle" />
      </g>
      <path d="M35 66 L27 80 M35 66 L43 80" strokeWidth="2" className="season-line season-line-red" />
    </svg>
  );
}

/** Trăng rằm có thỏ ngọc. */
export function MoonRabbit({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className}>
      <circle cx="40" cy="40" r="36" className="season-fill-mai" />
      <circle cx="22" cy="28" r="5" className="season-fill-gold" />
      <circle cx="56" cy="20" r="3.5" className="season-fill-gold" />
      <circle cx="62" cy="48" r="4" className="season-fill-gold" />
      <ellipse cx="38" cy="54" rx="16" ry="12" className="season-fill-snow" />
      <circle cx="49" cy="41" r="9.5" className="season-fill-snow" />
      <ellipse cx="43" cy="24" rx="3.6" ry="11" transform="rotate(-22 43 24)" className="season-fill-snow" />
      <ellipse cx="53" cy="23" rx="3.6" ry="11" transform="rotate(4 53 23)" className="season-fill-snow" />
      <circle cx="23" cy="54" r="5" className="season-fill-snow" />
      <circle cx="52" cy="40" r="1.6" className="season-fill-coal" />
      <circle cx="58" cy="44" r="1.4" className="season-fill-pink" />
    </svg>
  );
}

export function Mooncakes({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 76 48" className={className}>
      {[
        [24, 24, 20],
        [56, 31, 14],
      ].map(([x, y, r]) => (
        <g key={x}>
          {Array.from({ length: 12 }, (_, index) => (
            <circle key={index} cx={x + (r - 3) * Math.cos((index * Math.PI) / 6)} cy={y + (r - 3) * Math.sin((index * Math.PI) / 6)} r={r / 4} className="season-fill-sack" />
          ))}
          <circle cx={x} cy={y} r={r - 3} className="season-fill-sack" />
          <circle cx={x} cy={y} r={r * 0.55} strokeWidth="1.6" className="season-line season-line-cream" />
          <polygon points={starPoints(x, y, r * 0.38)} className="season-fill-cream" />
        </g>
      ))}
    </svg>
  );
}

/** Đèn cá chép. */
export function CarpLantern({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 100" className={className}>
      <path d="M8 4 L44 34" strokeWidth="3" className="season-line season-line-wood" />
      <g className="season-sway">
        <path d="M44 34 V44" strokeWidth="1.4" className="season-line season-line-wire" />
        <path d="M56 58 L76 42 Q70 58 76 76 Z" className="season-fill-gold" />
        <ellipse cx="36" cy="60" rx="26" ry="17" className="season-fill-red" />
        <path d="M34 48 Q42 60 34 72 M44 49 Q52 60 44 71" strokeWidth="2" className="season-line season-line-gold" />
        <circle cx="22" cy="55" r="5" className="season-fill-cream" />
        <circle cx="21" cy="55" r="2.4" className="season-fill-coal" />
        <path d="M11 64 Q17 67 21 64" strokeWidth="2" className="season-line season-line-gold" />
        <path d="M30 77 L26 92 M38 77 L40 94" strokeWidth="2" className="season-line season-line-gold" />
      </g>
    </svg>
  );
}
