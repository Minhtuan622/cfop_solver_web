/** Hình vẽ Tết Dương lịch; màu lấy từ các lớp season-* trong styles/season.css. */
export function Balloons({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 76 110" className={className}>
      <path d="M22 46 Q30 70 38 106 M52 40 Q46 72 38 106 M38 66 Q36 86 38 106" strokeWidth="1.4" className="season-line season-line-wire" />
      <g className="season-sway">
        <ellipse cx="21" cy="30" rx="15" ry="18" className="season-fill-red" />
        <polygon points="21,47 17,52 25,52" className="season-fill-red" />
        <ellipse cx="15" cy="23" rx="3.5" ry="6" className="season-shine" />
      </g>
      <g className="season-sway" style={{ animationDelay: "0.6s" }}>
        <ellipse cx="54" cy="24" rx="15" ry="18" className="season-fill-gold" />
        <polygon points="53,41 49,46 57,46" className="season-fill-gold" />
        <ellipse cx="48" cy="17" rx="3.5" ry="6" className="season-shine" />
      </g>
      <g className="season-sway" style={{ animationDelay: "1.2s" }}>
        <ellipse cx="39" cy="52" rx="14" ry="16" className="season-fill-blue" />
        <polygon points="39,67 35,72 43,72" className="season-fill-blue" />
        <ellipse cx="34" cy="46" rx="3" ry="5" className="season-shine" />
      </g>
    </svg>
  );
}

/** Đồng hồ sắp điểm nửa đêm. */
export function MidnightClock({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 70 80" className={className}>
      <path d="M18 70 L12 78 M52 70 L58 78" strokeWidth="5" className="season-line season-line-wood" />
      <circle cx="15" cy="17" r="9" className="season-fill-gold" />
      <circle cx="55" cy="17" r="9" className="season-fill-gold" />
      <circle cx="35" cy="44" r="30" className="season-fill-red" />
      <circle cx="35" cy="44" r="23" className="season-fill-cream" />
      {[0, 90, 180, 270].map(angle => (
        <path key={angle} d="M35 24 V28" strokeWidth="2.5" transform={`rotate(${angle} 35 44)`} className="season-line season-line-coal" />
      ))}
      <path d="M35 44 V27" strokeWidth="3" className="season-line season-line-coal" />
      <path d="M35 44 L29 32" strokeWidth="3" className="season-line season-line-red" />
      <circle cx="35" cy="44" r="3" className="season-fill-coal" />
    </svg>
  );
}

/** Bảng số năm mới có nón tiệc. */
export function YearSign({ year, className }: { year: number; className?: string }) {
  return (
    <svg viewBox="0 0 92 80" className={className}>
      <path d="M22 56 V78 M70 56 V78" strokeWidth="5" className="season-line season-line-wood" />
      <rect x="4" y="30" width="84" height="34" rx="9" className="season-fill-red" />
      <text x="46" y="56" textAnchor="middle" fontSize="26" fontWeight="800" className="season-fill-cream">
        {year}
      </text>
      <polygon points="66,4 54,31 80,31" className="season-fill-blue" />
      <path d="M59 21 L74 19 M56 27 L77 25" strokeWidth="2.5" className="season-line season-line-gold" />
      <circle cx="66" cy="5" r="5" className="season-fill-gold season-twinkle" />
    </svg>
  );
}
