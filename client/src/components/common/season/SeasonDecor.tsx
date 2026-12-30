import { useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Info } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { upcomingYear, type Season } from "@/lib/season";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { BulbPiece, FlagPiece, FlowerPiece, HeartPiece, LanternPiece, PennantPiece, SpookyPiece, StarPiece, TetLovePiece } from "./garlands";
import { Bats, Ghost, Pumpkin } from "./HalloweenArt";
import { Bouquet, HeartBalloons, LoveLetter, TeddyBear } from "./LoveArt";
import { BookStack, Blackboard } from "./TeacherArt";
import { CarpLantern, Dove, Lotus, Mooncakes, MoonRabbit, NationalFlag, StarLantern } from "./VietnamArt";
import { Balloons, MidnightClock, YearSign } from "./NewYearArt";
import { Gifts, PineTree, Santa, Sleigh, Snowman } from "./NoelArt";
import { Firework, FlowerTree, Goat, HeartLantern, TetTreats } from "./TetArt";
import "@/styles/season.css";

type Theme = {
  /** Một nhịp của dây treo trên đầu trang. */
  garland: (props: { index: number }) => ReactNode;
  /** Thứ rơi nhẹ trên trang. */
  fall: "flake" | "petal" | "petalheart" | "confetti" | "heart" | "blossom" | "star" | "leaf";
  /** Màu dải nền dưới chân khung cảnh. */
  ground: "snow" | "red" | "gold" | "pink" | "green" | "night";
  /** Thứ bay ngang hoặc nổ trên trời. */
  sky?: ReactNode;
  left: (year: number) => ReactNode;
  right: (year: number) => ReactNode;
};

const fireworksSky = (
  <>
    <Firework className="absolute left-[6%] top-24 size-12 sm:size-20" delay="0.2s" tone="red" />
    <Firework className="absolute right-[8%] top-16 size-14 sm:size-24" delay="1.3s" tone="gold" />
    <Firework className="absolute left-[46%] top-10 size-10 sm:size-16" delay="2.4s" tone="pink" />
  </>
);

const THEMES: Record<Season, Theme> = {
  noel: {
    garland: BulbPiece,
    fall: "flake",
    ground: "snow",
    sky: (
      <div className="season-flyover">
        <Sleigh className="block h-auto w-full" />
      </div>
    ),
    left: () => (
      <>
        <PineTree className="h-full w-auto" />
        <Snowman className="h-4/5 w-auto" />
        <PineTree className="hidden h-3/4 w-auto md:block" />
      </>
    ),
    right: () => (
      <>
        <PineTree className="hidden h-3/4 w-auto md:block" />
        <Santa className="h-11/12 w-auto" />
        <Gifts className="h-1/2 w-auto max-[23rem]:hidden" />
      </>
    ),
  },
  newyear: {
    garland: PennantPiece,
    fall: "confetti",
    ground: "gold",
    sky: fireworksSky,
    left: () => (
      <>
        <Balloons className="h-full w-auto" />
        <MidnightClock className="h-2/3 w-auto" />
      </>
    ),
    right: year => (
      <>
        <YearSign year={year} className="h-4/5 w-auto" />
        <Gifts className="h-1/2 w-auto max-sm:hidden" />
      </>
    ),
  },
  tet: {
    garland: LanternPiece,
    fall: "petal",
    ground: "red",
    left: () => (
      <>
        <FlowerTree kind="mai" className="h-full w-auto" />
        <TetTreats className="h-1/2 w-auto max-sm:hidden" />
      </>
    ),
    right: year => (
      <>
        <Firework className="absolute -left-8 top-0 size-8 sm:-left-14 sm:size-12" delay="0s" tone="red" />
        <Firework className="absolute right-0 -top-2 size-7 sm:size-10" delay="1.6s" tone="gold" />
        {/* 2027 là năm Đinh Mùi nên có dê. */}
        {year === 2027 ? <Goat className="h-5/6 w-auto" /> : <TetTreats className="h-1/2 w-auto" />}
        <FlowerTree kind="dao" className="h-full w-auto max-[23rem]:hidden" />
      </>
    ),
  },
  tetvalentine: {
    garland: TetLovePiece,
    fall: "petalheart",
    ground: "red",
    left: () => (
      <>
        <FlowerTree kind="mai" className="h-full w-auto" />
        <HeartLantern className="h-full w-auto" />
        <LoveLetter className="h-2/5 w-auto max-sm:hidden" />
      </>
    ),
    right: year => (
      <>
        <Firework className="absolute -left-8 top-0 size-8 sm:-left-14 sm:size-12" delay="0s" tone="pink" />
        <Firework className="absolute right-0 -top-2 size-7 sm:size-10" delay="1.6s" tone="gold" />
        {year === 2027 ? <Goat heart className="h-5/6 w-auto" /> : <TeddyBear className="h-5/6 w-auto" />}
        <FlowerTree kind="dao" className="h-full w-auto max-[23rem]:hidden" />
      </>
    ),
  },
  valentine: {
    garland: HeartPiece,
    fall: "heart",
    ground: "pink",
    left: () => (
      <>
        <HeartBalloons className="h-full w-auto" />
        <LoveLetter className="h-2/5 w-auto max-sm:hidden" />
      </>
    ),
    right: () => (
      <>
        <TeddyBear className="h-11/12 w-auto" />
        <Bouquet kind="rose" className="h-4/5 w-auto max-sm:hidden" />
      </>
    ),
  },
  womensday: {
    garland: FlowerPiece,
    fall: "blossom",
    ground: "pink",
    left: () => (
      <>
        <Bouquet kind="tulip" className="h-full w-auto" />
        <Gifts className="h-1/2 w-auto max-sm:hidden" />
      </>
    ),
    right: () => (
      <>
        <LoveLetter className="h-2/5 w-auto max-sm:hidden" />
        <Bouquet kind="rose" className="h-full w-auto" />
      </>
    ),
  },
  reunification: {
    garland: FlagPiece,
    fall: "star",
    ground: "red",
    sky: fireworksSky,
    left: () => (
      <>
        <NationalFlag className="h-full w-auto" />
        <Dove className="h-2/5 w-auto self-center max-sm:hidden" />
      </>
    ),
    right: () => (
      <>
        <Dove className="h-2/5 w-auto self-center" />
        <Lotus className="h-1/2 w-auto max-sm:hidden" />
        <NationalFlag className="h-full w-auto" />
      </>
    ),
  },
  labourday: {
    garland: FlowerPiece,
    fall: "confetti",
    ground: "green",
    left: () => (
      <>
        <Bouquet kind="tulip" className="h-full w-auto" />
        <Gifts className="h-1/2 w-auto max-sm:hidden" />
      </>
    ),
    right: () => (
      <>
        <Balloons className="h-full w-auto max-sm:hidden" />
        <Bouquet kind="sunflower" className="h-full w-auto" />
      </>
    ),
  },
  midautumn: {
    garland: StarPiece,
    fall: "star",
    ground: "night",
    left: () => (
      <>
        <StarLantern className="h-full w-auto" />
        <Mooncakes className="h-2/5 w-auto max-sm:hidden" />
      </>
    ),
    right: () => (
      <>
        <MoonRabbit className="h-4/5 w-auto self-start" />
        <CarpLantern className="h-full w-auto max-[23rem]:hidden" />
      </>
    ),
  },
  nationalday: {
    garland: FlagPiece,
    fall: "star",
    ground: "red",
    sky: fireworksSky,
    left: () => (
      <>
        <NationalFlag className="h-full w-auto" />
        <Lotus className="h-1/2 w-auto max-sm:hidden" />
      </>
    ),
    right: () => (
      <>
        <Lotus className="h-1/2 w-auto" />
        <NationalFlag className="h-full w-auto" />
      </>
    ),
  },
  halloween: {
    garland: SpookyPiece,
    fall: "leaf",
    ground: "night",
    sky: (
      <div className="season-flyover">
        <Bats className="block h-auto w-full" />
      </div>
    ),
    left: () => (
      <>
        <Pumpkin hat className="h-4/5 w-auto" />
        <Pumpkin className="h-1/2 w-auto max-sm:hidden" />
      </>
    ),
    right: () => (
      <>
        <Ghost className="h-4/5 w-auto" />
        <Pumpkin className="h-3/5 w-auto max-[23rem]:hidden" />
      </>
    ),
  },
  vnwomensday: {
    garland: FlowerPiece,
    fall: "blossom",
    ground: "pink",
    left: () => (
      <>
        <Bouquet kind="rose" className="h-full w-auto" />
        <LoveLetter className="h-2/5 w-auto max-sm:hidden" />
      </>
    ),
    right: () => (
      <>
        <Gifts className="h-1/2 w-auto max-sm:hidden" />
        <Lotus className="h-1/2 w-auto" />
        <Bouquet kind="tulip" className="h-full w-auto" />
      </>
    ),
  },
  teachersday: {
    garland: FlowerPiece,
    fall: "leaf",
    ground: "green",
    left: () => (
      <>
        <Blackboard className="h-4/5 w-auto" />
      </>
    ),
    right: () => (
      <>
        <BookStack className="h-3/5 w-auto max-[23rem]:hidden" />
        <Bouquet kind="sunflower" className="h-full w-auto" />
      </>
    ),
  },
};

function Garland({ season }: { season: Season }) {
  const Piece = THEMES[season].garland;
  return (
    <div className="season-garland absolute inset-x-0 bottom-0 h-5 desk:h-4" data-focus-hide aria-hidden="true">
      {Array.from({ length: 64 }, (_, index) => (
        <Piece key={index} index={index} />
      ))}
    </div>
  );
}

/** Đồ rơi nhẹ; vị trí tính từ số thứ tự để mỗi lần vẽ như nhau. */
function Falling({ season }: { season: Season }) {
  const phone = useMediaQuery("(max-width: 639px)");
  const count = phone ? 14 : 28;
  const { fall, sky } = THEMES[season];
  return (
    <div className="season-layer" data-focus-hide aria-hidden="true">
      {Array.from({ length: count }, (_, index) => {
        const duration = 11 + ((index * 7) % 9);
        const size = fall === "flake" ? 4 + ((index * 5) % 5) : 7 + ((index * 5) % 5);
        return (
          <span
            key={index}
            className={`season-${fall}`}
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
      {sky}
    </div>
  );
}

/** Khung cảnh cuối trang, nằm trong luồng trang nên không che nút nào. */
function Scene({ season, className }: { season: Season; className?: string }) {
  const { t } = useLanguage();
  const year = upcomingYear(new Date());
  const theme = THEMES[season];
  const [aboutOpen, setAboutOpen] = useState(false);
  const greeting = t(`season.greeting.${season}`, { year });
  const lastWord = greeting.lastIndexOf(" ") + 1;
  return (
    <div className={`season-scene @container relative mx-auto flex w-full max-w-5xl items-end justify-between gap-2 px-3 sm:px-6 ${className ?? ""}`} data-focus-hide>
      <svg viewBox="0 0 400 20" preserveAspectRatio="none" className="season-ground" aria-hidden="true">
        <path d="M0 11 Q50 1 100 9 T200 8 T300 10 T400 7 Q392 20 340 20 H60 Q8 20 0 11 Z" className={`season-ground-${theme.ground}`} />
      </svg>
      {/* Chữ rất lớn trên máy hẹp: bỏ hình hai bên để lời chúc không bị đẩy ra ngoài. */}
      <div className="relative flex h-full min-w-0 items-end gap-1 overflow-x-clip pb-1 @max-[13rem]:hidden max-[22rem]:[&_svg]:min-w-0 max-[22rem]:[&_svg]:shrink" aria-hidden="true">
        {theme.left(year)}
      </div>
      {/* Khung cảnh không nhận chạm, riêng lời chúc thì bấm được để đọc về ngày lễ. */}
      <Button
        variant="ghost"
        size="plain"
        className="pointer-events-auto relative min-w-[min(7rem,100%)] max-w-full self-center text-balance px-2 py-1 text-center font-display text-[min(1rem,5vw)] font-bold! text-ink! sm:text-2xl"
        aria-haspopup="dialog"
        aria-label={`${greeting}. ${t("season.about.open")}`}
        onClick={() => setAboutOpen(true)}
      >
        {/* Chữ cuối đi liền với dấu (i) để dấu không rớt xuống một dòng riêng. */}
        <span className="min-w-0">
          {greeting.slice(0, lastWord)}
          <span className="whitespace-nowrap">
            {greeting.slice(lastWord)} <Info className="inline align-middle text-sm text-muted" aria-hidden="true" />
          </span>
        </span>
      </Button>
      <Sheet open={aboutOpen} onOpenChange={setAboutOpen} title={t(`settings.season.${season}`)}>
        <p className="m-0 px-2 pb-2 text-sm leading-relaxed text-ink">{t(`season.about.${season}`)}</p>
      </Sheet>
      <div className="relative flex h-full min-w-0 items-end gap-1 overflow-x-clip pb-1 @max-[13rem]:hidden" aria-hidden="true">
        {theme.right(year)}
      </div>
    </div>
  );
}

export default function SeasonDecor({ season, slot, className }: { season: Season; slot: "garland" | "falling" | "scene"; className?: string }) {
  if (slot === "garland") return <Garland season={season} />;
  if (slot === "falling") return <Falling season={season} />;
  return <Scene season={season} className={className} />;
}
