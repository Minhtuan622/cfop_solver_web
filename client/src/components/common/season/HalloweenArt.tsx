export function Pumpkin({ hat, className }: { hat?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 80 90" className={className}>
      <path d="M40 34 Q38 24 46 20" strokeWidth="5" className="season-line season-line-leaf" />
      <ellipse cx="22" cy="60" rx="19" ry="26" className="season-fill-carrot" />
      <ellipse cx="58" cy="60" rx="19" ry="26" className="season-fill-carrot" />
      <ellipse cx="40" cy="60" rx="23" ry="28" className="season-fill-carrot" />
      <path d="M40 33 Q28 60 40 87 M40 33 Q52 60 40 87" strokeWidth="1.5" className="season-line season-line-wood" />
      <g className="season-twinkle">
        <polygon points="22,54 34,54 28,43" className="season-fill-mai" />
        <polygon points="46,54 58,54 52,43" className="season-fill-mai" />
        <path d="M20 66 Q40 74 60 66 Q54 82 40 82 Q26 82 20 66 Z" className="season-fill-mai" />
      </g>
      <path d="M32 70 L36 76 L40 71 Z M46 72 L49 77 L53 69 Z" className="season-fill-carrot" />
      {hat ? (
        <g>
          <path d="M22 34 L44 2 L56 34 Z" className="season-fill-coal" />
          <path d="M26 29 H53" strokeWidth="4" className="season-line season-line-gold" />
          <ellipse cx="39" cy="35" rx="28" ry="6" className="season-fill-coal" />
        </g>
      ) : null}
    </svg>
  );
}

export function Ghost({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 84" className={className}>
      <g className="season-float">
        <path d="M8 74 V34 Q8 8 32 8 Q56 8 56 34 V74 L48 66 L40 76 L32 66 L24 76 L16 66 Z" className="season-fill-snow" />
        <ellipse cx="24" cy="34" rx="4" ry="6" className="season-fill-coal" />
        <ellipse cx="40" cy="34" rx="4" ry="6" className="season-fill-coal" />
        <ellipse cx="32" cy="48" rx="5" ry="6" className="season-fill-coal" />
        <circle cx="17" cy="44" r="4" className="season-fill-pink-soft" />
        <circle cx="47" cy="44" r="4" className="season-fill-pink-soft" />
      </g>
    </svg>
  );
}

/** Đàn dơi bay ngang đầu trang. */
export function Bats({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 50" className={className}>
      {[
        [24, 24, 1],
        [66, 12, 0.75],
        [96, 32, 0.9],
      ].map(([x, y, scale]) => (
        <path
          key={x}
          transform={`translate(${x} ${y}) scale(${scale})`}
          d="M0 -5 L3 -9 L4 -4 Q14 -12 24 -6 Q18 -4 18 3 Q12 -1 9 5 Q5 1 0 7 Q-5 1 -9 5 Q-12 -1 -18 3 Q-18 -4 -24 -6 Q-14 -12 -4 -4 L-3 -9 Z"
          className="season-fill-bat"
        />
      ))}
    </svg>
  );
}
