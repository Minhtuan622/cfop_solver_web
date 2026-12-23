/** Các nhịp dây treo trên đầu trang, mỗi nhịp rộng 40 đơn vị, xếp liền nhau. */
import { heartPath, starPoints } from "./shapes";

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

/** Tết trùng Valentine: đèn lồng hình tim xen với hoa mai, hoa đào. */
export function TetLovePiece({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 40 20">
      <Wire sag={6} />
      {index % 2 === 0 ? (
        <g className="season-sway" style={{ animationDelay: `${(index % 4) * 0.5}s` }}>
          <rect x="17" y="3" width="6" height="2.5" className="season-fill-gold" />
          <path d={heartPath(20, 11.5, 6.5)} className={index % 4 === 0 ? "season-fill-red" : "season-fill-pink"} />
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

/** Valentine: tim treo lắc nhẹ. */
export function HeartPiece({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 40 20">
      <Wire sag={6} />
      <g className="season-sway" style={{ animationDelay: `${(index % 4) * 0.4}s` }}>
        <path d="M20 4 V7" strokeWidth="0.9" className="season-line season-line-wire" />
        <path d={heartPath(20, 12, 6)} className={index % 2 ? "season-fill-pink" : "season-fill-red"} />
      </g>
    </svg>
  );
}

/** 8/3, 20/10, 20/11: dây hoa. */
export function FlowerPiece({ index }: { index: number }) {
  const petal = ["season-fill-pink", "season-fill-mai", "season-fill-red"][index % 3];
  return (
    <svg viewBox="0 0 40 20">
      <Wire sag={9} />
      <ellipse cx="9" cy="6" rx="4.5" ry="2" transform="rotate(25 9 6)" className="season-fill-green" />
      <ellipse cx="31" cy="6" rx="4.5" ry="2" transform="rotate(-25 31 6)" className="season-fill-green" />
      {[0, 72, 144, 216, 288].map(angle => (
        <circle key={angle} cx="20" cy="6" r="3.4" transform={`rotate(${angle} 20 10)`} className={petal} />
      ))}
      <circle cx="20" cy="10" r="2.6" className="season-fill-cream" />
    </svg>
  );
}

/** 30/4 và 2/9: dây cờ đỏ sao vàng. */
export function FlagPiece() {
  return (
    <svg viewBox="0 0 40 20">
      <Wire sag={5} />
      <rect x="9" y="3.5" width="22" height="14.5" className="season-fill-red" />
      <polygon points={starPoints(20, 11, 5.5)} className="season-fill-star" />
    </svg>
  );
}

/** Trung thu: đèn sao nhỏ. */
export function StarPiece({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 40 20">
      <Wire sag={6} />
      <g className="season-sway" style={{ animationDelay: `${(index % 5) * 0.4}s` }}>
        <path d="M20 4 V6" strokeWidth="0.9" className="season-line season-line-wire" />
        <polygon points={starPoints(20, 12.5, 7.5, 3.4)} className={index % 2 ? "season-fill-gold" : "season-fill-red"} />
      </g>
    </svg>
  );
}

/** Halloween: bí ngô và dơi. */
export function SpookyPiece({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 40 20">
      <Wire sag={6} />
      {index % 2 === 0 ? (
        <g className="season-sway" style={{ animationDelay: `${(index % 4) * 0.5}s` }}>
          <ellipse cx="20" cy="11.5" rx="7.5" ry="6" className="season-fill-carrot" />
          <path d="M20 5.5 V3.5" strokeWidth="1.6" className="season-line season-line-leaf" />
          <path d="M16.5 10 L18.5 8.5 L19 11 Z M23.500 10 L21.500 8.5 L21 11 Z M16 13 Q20 16.500 24 13 Z" className="season-fill-coal" />
        </g>
      ) : (
        <path d="M20 8 L21.500 6 L22 8.500 Q27 4.500 32 8 Q29 9 29 12 Q26 10 24.500 13 Q22.500 11 20 14 Q17.500 11 15.500 13 Q14 10 11 12 Q11 9 8 8 Q13 4.500 18 8.500 L18.500 6 Z" className="season-fill-bat" />
      )}
    </svg>
  );
}
