/** Hình vẽ Giáng sinh tự làm; màu lấy từ các lớp season-* trong styles/season.css. */
export function PineTree({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 110" className={className}>
      <rect x="34" y="90" width="12" height="18" rx="2" className="season-fill-wood" />
      <g strokeWidth="7" strokeLinejoin="round">
        <polygon points="40,52 72,95 8,95" className="season-fill-pine" />
        <polygon points="40,32 65,71 15,71" className="season-fill-pine-light" />
        <polygon points="40,15 57,47 23,47" className="season-fill-pine" />
      </g>
      <path d="M25 65 Q42 76 58 62" strokeWidth="2.5" className="season-line season-line-gold" />
      <path d="M17 87 Q40 99 64 84" strokeWidth="2.5" className="season-line season-line-red" />
      <polygon points="40,2 42.6,9 50,9.4 44.2,14 46.2,21 40,17 33.8,21 35.8,14 30,9.4 37.4,9" className="season-fill-gold" />
      <circle cx="34" cy="41" r="3.5" className="season-fill-red season-twinkle" />
      <circle cx="48" cy="58" r="3.5" className="season-fill-gold season-twinkle" style={{ animationDelay: "0.4s" }} />
      <circle cx="29" cy="64" r="3.5" className="season-fill-blue season-twinkle" style={{ animationDelay: "0.8s" }} />
      <circle cx="53" cy="83" r="3.5" className="season-fill-red season-twinkle" style={{ animationDelay: "1.1s" }} />
      <circle cx="27" cy="86" r="3.5" className="season-fill-gold season-twinkle" style={{ animationDelay: "0.2s" }} />
      <circle cx="41" cy="78" r="3.5" className="season-fill-cream season-twinkle" style={{ animationDelay: "1.4s" }} />
    </svg>
  );
}

export function Snowman({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 70 108" className={className}>
      <path d="M19 68 L4 54 M8 58 L3 61" strokeWidth="3" className="season-line season-line-wood" />
      <path d="M51 68 L66 54 M62 58 L67 62" strokeWidth="3" className="season-line season-line-wood" />
      <circle cx="35" cy="82" r="24" className="season-fill-snow" />
      <circle cx="35" cy="42" r="18" className="season-fill-snow" />
      <path d="M19 53 Q35 65 51 53 L52 60 Q35 72 18 60 Z" className="season-fill-red" />
      <rect x="42" y="60" width="9" height="20" rx="3" className="season-fill-red" />
      <rect x="23" y="9" width="24" height="17" rx="3" className="season-fill-coal" />
      <rect x="23" y="19" width="24" height="5" className="season-fill-red" />
      <rect x="16" y="24" width="38" height="6" rx="3" className="season-fill-coal" />
      <circle cx="29" cy="39" r="2.4" className="season-fill-coal" />
      <circle cx="42" cy="39" r="2.4" className="season-fill-coal" />
      <polygon points="35,43 54,46.5 35,49" className="season-fill-carrot" />
      <path d="M28 51 Q35 56 43 51" strokeWidth="2" className="season-line season-line-coal" />
      <circle cx="35" cy="76" r="2.6" className="season-fill-coal" />
      <circle cx="35" cy="86" r="2.6" className="season-fill-coal" />
      <circle cx="35" cy="96" r="2.6" className="season-fill-coal" />
    </svg>
  );
}

export function Santa({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 92 108" className={className}>
      <ellipse cx="69" cy="82" rx="20" ry="22" className="season-fill-sack" />
      <path d="M64 61 L60 52 L70 56 L78 52 L74 61 Z" className="season-fill-sack" />
      <rect x="25" y="84" width="13" height="16" className="season-fill-red-deep" />
      <rect x="44" y="84" width="13" height="16" className="season-fill-red-deep" />
      <rect x="20" y="96" width="19" height="11" rx="5" className="season-fill-coal" />
      <rect x="43" y="96" width="19" height="11" rx="5" className="season-fill-coal" />
      <g className="season-wave">
        <path d="M24 62 Q10 58 10 42" strokeWidth="11" className="season-line season-line-red" />
        <circle cx="10" cy="35" r="6.5" className="season-fill-coal" />
        <rect x="3" y="39" width="14" height="6" rx="3" className="season-fill-snow" />
      </g>
      <path d="M22 58 Q41 46 60 58 L66 91 Q41 100 16 91 Z" className="season-fill-red" />
      <path d="M58 62 Q70 66 68 77" strokeWidth="11" className="season-line season-line-red" />
      <circle cx="68" cy="81" r="5.5" className="season-fill-coal" />
      <path d="M17.5 75 Q41 82 63 75 L64 81 Q41 88 17 81 Z" className="season-fill-coal" />
      <rect x="35" y="76.5" width="12" height="9" rx="1.5" className="season-fill-gold" />
      <rect x="38.5" y="79.5" width="5" height="3" className="season-fill-coal" />
      <path d="M16 87 Q41 96 66 87 L67 93 Q41 102 15 93 Z" className="season-fill-snow" />
      <circle cx="41" cy="38" r="15" className="season-fill-skin" />
      <path d="M26 41 Q24 66 41 68 Q58 66 56 41 Q50 49 41 47 Q32 49 26 41 Z" className="season-fill-snow" />
      <circle cx="41" cy="54" r="2.6" className="season-fill-red-deep" />
      <ellipse cx="36" cy="47" rx="6.5" ry="3.2" className="season-fill-snow" />
      <ellipse cx="46.5" cy="47" rx="6.5" ry="3.2" className="season-fill-snow" />
      <circle cx="41" cy="43" r="3.2" className="season-fill-pink" />
      <circle cx="35.5" cy="37" r="2" className="season-fill-coal" />
      <circle cx="46.5" cy="37" r="2" className="season-fill-coal" />
      <path d="M25 30 Q28 3 52 9 Q65 14 66 33 Q57 23 57 31 Z" className="season-fill-red" />
      <rect x="23" y="26" width="36" height="8" rx="4" className="season-fill-snow" />
      <circle cx="66" cy="34" r="5.5" className="season-fill-snow" />
    </svg>
  );
}

export function Gifts({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 62" className={className}>
      <rect x="3" y="30" width="30" height="30" rx="3" className="season-fill-green" />
      <rect x="15" y="30" width="6" height="30" className="season-fill-gold" />
      <path d="M18 30 Q7 17 11 24 Q12 30 18 30 Q29 17 25 24 Q24 30 18 30 Z" className="season-fill-gold" />
      <rect x="34" y="40" width="23" height="20" rx="3" className="season-fill-blue" />
      <rect x="43" y="40" width="5" height="20" className="season-fill-red" />
      <path d="M45.5 40 Q36 30 40 36 Q40 40 45.5 40 Q55 30 51 36 Q51 40 45.5 40 Z" className="season-fill-red" />
    </svg>
  );
}

/** Ông già Noel đi xe tuần lộc, bay ngang đầu trang. */
export function Sleigh({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 52" className={className}>
      <path d="M46 30 Q80 24 126 26" strokeWidth="1.2" className="season-line season-line-gold" />
      <path d="M6 42 Q24 50 46 42 M6 42 Q0 38 6 34" strokeWidth="2.5" className="season-line season-line-gold" />
      <path d="M8 24 Q10 40 26 40 L42 40 Q48 36 47 26 Q40 32 30 30 L24 22 Z" className="season-fill-red" />
      <ellipse cx="13" cy="22" rx="9" ry="10" className="season-fill-sack" />
      <circle cx="31" cy="23" r="7" className="season-fill-red" />
      <circle cx="33" cy="14" r="5" className="season-fill-skin" />
      <path d="M29 17 Q33 24 38 17 Z" className="season-fill-snow" />
      <path d="M28 12 Q30 3 38 9 Z" className="season-fill-red" />
      {[72, 116].map(x => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M4 34 L0 46 M9 35 L10 46 M20 35 L22 46 M25 33 L32 43" strokeWidth="2.4" className="season-line season-line-wood" />
          <ellipse cx="14" cy="30" rx="13" ry="7" className="season-fill-wood" />
          <path d="M22 28 L28 19" strokeWidth="5" className="season-line season-line-wood" />
          <ellipse cx="30" cy="17" rx="6" ry="4.5" className="season-fill-wood" />
          <path d="M28 13 Q24 6 20 5 M26 9 L28 4 M31 13 Q32 6 37 3 M33 8 L38 9" strokeWidth="1.6" className="season-line season-line-gold" />
          {x === 116 ? <circle cx="36" cy="18" r="2.2" className="season-fill-red" /> : null}
        </g>
      ))}
    </svg>
  );
}
