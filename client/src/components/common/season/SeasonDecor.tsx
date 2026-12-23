import type { CSSProperties } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import type { Season } from "@/lib/season";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { Gifts, PineTree, Santa, Sleigh, Snowman } from "./NoelArt";
import { Firework, FlowerTree, Goat, TetTreats } from "./TetArt";
import "@/styles/season.css";

const BULBS = ["season-fill-red", "season-fill-gold", "season-fill-green", "season-fill-blue"] as const;

/** Một nhịp dây đèn: dây võng và bóng đèn treo giữa. */
function Bulb({ index }: { index: number }) {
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

/** Một nhịp dây Tết: đèn lồng đỏ xen với hoa mai, hoa đào. */
function Lantern({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 40 20">
      <path d="M0 1 Q20 6 40 1" className="season-line season-line-wire" />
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

function Garland({ season }: { season: Season }) {
  const Piece = season === "noel" ? Bulb : Lantern;
  return (
    <div className="season-garland absolute inset-x-0 bottom-0 h-5 desk:h-4" data-focus-hide aria-hidden="true">
      {Array.from({ length: 64 }, (_, index) => (
        <Piece key={index} index={index} />
      ))}
    </div>
  );
}

/** Tuyết (Giáng sinh) hoặc cánh hoa (Tết) rơi nhẹ; vị trí tính từ số thứ tự để mỗi lần vẽ như nhau. */
function Falling({ season }: { season: Season }) {
  const phone = useMediaQuery("(max-width: 639px)");
  const count = phone ? 14 : 28;
  return (
    <div className="season-layer" data-focus-hide aria-hidden="true">
      {Array.from({ length: count }, (_, index) => {
        const duration = 11 + ((index * 7) % 9);
        const size = season === "noel" ? 4 + ((index * 5) % 5) : 7 + ((index * 5) % 5);
        return (
          <span
            key={index}
            className={season === "noel" ? "season-flake" : "season-petal"}
            style={
              {
                left: `${(index * 37 + 7) % 100}%`,
                width: size,
                height: size,
                animationDuration: `${duration}s`,
                animationDelay: `-${((index * 53) % 100) / 100 * duration}s`,
                "--drift": `${((index * 29) % 71) - 35}px`,
              } as CSSProperties
            }
          />
        );
      })}
      {season === "noel" ? (
        <div className="season-flyover">
          <Sleigh className="block h-auto w-full" />
        </div>
      ) : null}
    </div>
  );
}

/** Khung cảnh cuối trang, nằm trong luồng trang nên không che nút nào. */
function Scene({ season, className }: { season: Season; className?: string }) {
  const { t } = useLanguage();
  // Năm âm lịch của cái Tết sắp tới hoặc đang diễn ra; 2027 là năm Đinh Mùi.
  const now = new Date();
  const goatYear = now.getFullYear() + (now.getMonth() >= 6 ? 1 : 0) === 2027;
  return (
    <div className={`season-scene relative mx-auto flex w-full max-w-5xl items-end justify-between gap-2 px-3 sm:px-6 ${className ?? ""}`} data-focus-hide>
      <svg viewBox="0 0 400 20" preserveAspectRatio="none" className="season-ground" aria-hidden="true">
        <path d="M0 11 Q50 1 100 9 T200 8 T300 10 T400 7 Q392 20 340 20 H60 Q8 20 0 11 Z" className={season === "noel" ? "season-ground-noel" : "season-ground-tet"} />
      </svg>
      <div className="relative flex h-full items-end gap-1 pb-1" aria-hidden="true">
        {season === "noel" ? (
          <>
            <PineTree className="h-full w-auto" />
            <Snowman className="h-4/5 w-auto" />
            <PineTree className="hidden h-3/4 w-auto md:block" />
          </>
        ) : (
          <>
            <FlowerTree kind="mai" className="h-full w-auto" />
            <TetTreats className="h-1/2 w-auto max-sm:hidden" />
          </>
        )}
      </div>
      <p className="relative m-0 min-w-0 self-center text-balance text-center font-display text-base font-bold text-ink sm:text-2xl">
        {t(season === "noel" ? "season.greeting.noel" : "season.greeting.tet")}
      </p>
      <div className="relative flex h-full items-end gap-1 pb-1" aria-hidden="true">
        {season === "noel" ? (
          <>
            <PineTree className="hidden h-3/4 w-auto md:block" />
            <Santa className="h-11/12 w-auto" />
            <Gifts className="h-1/2 w-auto max-[23rem]:hidden" />
          </>
        ) : (
          <>
            <Firework className="absolute -left-8 top-0 size-8 sm:-left-14 sm:size-12" delay="0s" tone="red" />
            <Firework className="absolute right-0 -top-2 size-7 sm:size-10" delay="1.6s" tone="gold" />
            {goatYear ? <Goat className="h-5/6 w-auto" /> : <TetTreats className="h-1/2 w-auto" />}
            <FlowerTree kind="dao" className="h-full w-auto max-[23rem]:hidden" />
          </>
        )}
      </div>
    </div>
  );
}

export default function SeasonDecor({ season, slot, className }: { season: Season; slot: "garland" | "falling" | "scene"; className?: string }) {
  if (slot === "garland") return <Garland season={season} />;
  if (slot === "falling") return <Falling season={season} />;
  return <Scene season={season} className={className} />;
}
