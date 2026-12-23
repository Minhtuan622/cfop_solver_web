/** Các nhịp dây treo trên đầu trang, mỗi nhịp rộng 40 đơn vị, xếp liền nhau. */
const BULBS = ["season-fill-red", "season-fill-gold", "season-fill-green", "season-fill-blue"] as const;
const PENNANTS = ["season-fill-red", "season-fill-gold", "season-fill-blue", "season-fill-green", "season-fill-pink"] as const;

const Wire = ({ sag }: { sag: number }) => <path d={`M0 1 Q20 ${sag} 40 1`} className="season-line season-line-wire" />;

/** Giáng sinh: dây võng và bóng đèn nhấp nháy. */
export function BulbPiece({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 40 20">
      <path d="M0 2 Q20 11 40 2" className="season-line season-line-wire" />
      <rect x="17.5" y="5.5" width="5" height="3.5" rx="1" className="season-fill-coal" />
      <ellipse
        cx="20"
        cy="13.5"
        rx="3.8"
        ry="5"
        className={`${BULBS[index % BULBS.length]} season-twinkle`}
        style={{ animationDelay: `${(index % 5) * 0.35}s` }}
      />
    </svg>
  );
}

/** Tết: đèn lồng đỏ xen với hoa mai, hoa đào. */
export function LanternPiece({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 40 20">
      <Wire sag={6} />
      {index % 2 === 0 ? (
        <g className="season-sway" style={{ animationDelay: `${(index % 4) * 0.5}s` }}>
          <rect x="17" y="3" width="6" height="2.5" className="season-fill-gold" />
          <ellipse cx="20" cy="10.5" rx="7.5" ry="5.8" className="season-fill-red" />
          <path d="M20 5 V16 M16 6.5 Q13.5 10.5 16 14.5 M24 6.5 Q26.5 10.5 24 14.5" strokeWidth="0.8" className="season-line season-line-gold" />
          <rect x="17" y="15.5" width="6" height="2" className="season-fill-gold" />
          <path d="M20 17.5 V20" strokeWidth="1.2" className="season-line season-line-gold" />
        </g>
      ) : (
        <g>
          {[0, 72, 144, 216, 288].map(angle => (
            <circle key={angle} cx="20" cy="4.8" r="2.4" transform={`rotate(${angle} 20 8)`} className={index % 4 === 1 ? "season-fill-mai" : "season-fill-pink"} />
          ))}
          <circle cx="20" cy="8" r="1.5" className="season-fill-carrot" />
        </g>
      )}
    </svg>
  );
}

/** Năm mới: dây cờ tam giác nhiều màu. */
export function PennantPiece({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 40 20">
      <Wire sag={7} />
      <polygon points="4,3 18,4.5 11,17" className={PENNANTS[(index * 2) % PENNANTS.length]} />
      <polygon points="22,4.5 36,3 29,17" className={PENNANTS[(index * 2 + 1) % PENNANTS.length]} />
    </svg>
  );
}
