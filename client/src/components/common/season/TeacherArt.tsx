/** 20/11. */
export function Blackboard({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 92 84" className={className}>
      <path d="M20 58 L10 82 M72 58 L82 82" strokeWidth="4" className="season-line season-line-wood" />
      <rect x="4" y="6" width="84" height="58" rx="5" className="season-fill-wood" />
      <rect x="9" y="11" width="74" height="48" rx="2" className="season-fill-pine" />
      <text x="46" y="35" textAnchor="middle" fontSize="19" fontWeight="800" className="season-fill-cream">
        20/11
      </text>
      <path d="M22 46 Q34 42 46 46 T70 46" strokeWidth="2" className="season-line season-line-cream" />
    </svg>
  );
}

export function BookStack({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 70 70" className={className}>
      <rect x="6" y="52" width="58" height="14" rx="3" className="season-fill-blue" />
      <rect x="10" y="39" width="52" height="13" rx="3" className="season-fill-green" />
      <rect x="8" y="27" width="50" height="12" rx="3" className="season-fill-gold" />
      <path d="M14 59 H52 M18 46 H48 M16 33 H44" strokeWidth="2" className="season-line season-line-cream" />
      <path d="M33 10 Q22 4 20 16 Q20 28 29 27 Q33 25 37 27 Q46 28 46 16 Q44 4 33 10 Z" className="season-fill-red" />
      <path d="M33 10 Q33 5 37 2" strokeWidth="2" className="season-line season-line-wood" />
    </svg>
  );
}
