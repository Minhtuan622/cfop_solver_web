import type { MascotAnimal, MascotSize } from "@/lib/mascot";

/** Màu sticker của khối, giữ nguyên ở mọi giao diện nên không lấy theo token. */
const INK = "#2b2521";
const HORSE = {
  awake: { front: "#ec7d33", top: "#f0c13a", side: "#ae5c25", accent: "#d8473d", muzzle: "#f7d9b5" },
  asleep: { front: "#d9b59a", top: "#ddd0a4", side: "#b9977f", accent: "#c29591", muzzle: "#eee0cf" },
};
const GOAT = {
  awake: { front: "#ece6d8", top: "#fbf9f3", side: "#c9c0ae", accent: "#f0c13a", muzzle: "#f6cfc4", leg: "#cfc6b3" },
  asleep: { front: "#dcd9d2", top: "#ebe9e4", side: "#bdb9b0", accent: "#ddd0a4", muzzle: "#e8d6d1", leg: "#c6c2b9" },
};

const BASE = 196;
const CENTER = 116;
const WIDTH = { 1: 70, 2: 96, 3: 122 } as const;
/** Độ sâu của mặt trên và mặt bên so với cạnh khối. */
const DEPTH = 0.28;

type Point = [number, number];

function Shape({ points, fill, width = 3 }: { points: Point[]; fill: string; width?: number }) {
  return <polygon points={points.map(point => point.join(",")).join(" ")} fill={fill} stroke={INK} strokeWidth={width} strokeLinejoin="round" />;
}

/** Nét cong dày có viền: đuôi và sừng. */
function Stroke({ d, color, width }: { d: string; color: string; width: number }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={INK} strokeWidth={width + 6} />
      <path d={d} stroke={color} strokeWidth={width} />
    </g>
  );
}

function Cube({ x, y, size, cells, front, top, side, width = 3 }: { x: number; y: number; size: number; cells: number; front: string; top: string; side: string; width?: number }) {
  const depth = size * DEPTH;
  const cell = size / cells;
  const step = depth / cells;
  const range = Array.from({ length: cells }, (_, index) => index);
  return (
    <g>
      {range.map(i =>
        range.map(j => (
          <rect key={`f${i}${j}`} x={x + i * cell} y={y + j * cell} width={cell} height={cell} rx={cell * 0.14} fill={front} stroke={INK} strokeWidth={width} />
        ))
      )}
      {range.map(i =>
        range.map(k => {
          const tx = x + i * cell + k * step;
          const ty = y - k * step;
          const sx = x + size + k * step;
          const sy = y + i * cell - k * step;
          return (
            <g key={`t${i}${k}`}>
              <Shape points={[[tx, ty], [tx + cell, ty], [tx + cell + step, ty - step], [tx + step, ty - step]]} fill={top} width={width} />
              <Shape points={[[sx, sy], [sx + step, sy - step], [sx + step, sy + cell - step], [sx, sy + cell]]} fill={side} width={width} />
            </g>
          );
        })
      )}
    </g>
  );
}

function Legs({ x, size, color, hoof, back }: { x: number; size: number; color: string; hoof: string; back?: boolean }) {
  const width = size * 0.17;
  const height = size * 0.31;
  const top = BASE - height - 10 - (back ? size * 0.16 : 0);
  return (
    <g stroke={INK} strokeWidth={3}>
      {(back ? [0.9, 1.12] : [0.16, 0.62]).map(at => (
        <g key={at}>
          <rect x={x + size * at} y={top} width={width} height={height} fill={color} />
          <rect x={x + size * at - 2} y={top + height + 2} width={width + 4} height={size * 0.09} rx={3} fill={hoof} />
        </g>
      ))}
    </g>
  );
}

function Eyes({ cx, cy, size, sleeping }: { cx: number; cy: number; size: number; sleeping: boolean }) {
  const r = size * 0.12;
  return (
    <g>
      {[-0.21, 0.21].map(at => {
        const ex = cx + size * at;
        return (
          <g key={at}>
            <circle cx={ex} cy={cy} r={r} fill="#ffffff" stroke={INK} strokeWidth={3} />
            {sleeping ? (
              <path d={`M ${ex - r * 0.65} ${cy} q ${r * 0.65} ${r * 0.6} ${r * 1.3} 0`} fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
            ) : (
              <>
                <circle cx={ex} cy={cy + r * 0.12} r={r * 0.58} fill={INK} />
                <circle cx={ex + r * 0.22} cy={cy - r * 0.12} r={r * 0.22} fill="#ffffff" />
              </>
            )}
          </g>
        );
      })}
      {[-0.37, 0.37].map(at => (
        <ellipse key={at} cx={cx + size * at} cy={cy + size * 0.17} rx={size * 0.07} ry={size * 0.04} fill="#f08a80" opacity={0.85} />
      ))}
    </g>
  );
}

type Mood = "calm" | "joy" | "sleep";

function Muzzle({ cx, cy, width, height, fill, nose, mood }: { cx: number; cy: number; width: number; height: number; fill: string; nose: string; mood: Mood }) {
  const mouth = cy + height * 0.14;
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={width / 2} ry={height / 2} fill={fill} stroke={INK} strokeWidth={3} />
      {[-0.18, 0.18].map(at => (
        <ellipse key={at} cx={cx + width * at} cy={cy - height * 0.14} rx={width * 0.045} ry={height * 0.1} fill={nose} />
      ))}
      {mood === "joy" ? (
        <path d={`M ${cx - width * 0.18} ${mouth} q ${width * 0.18} ${height * 0.5} ${width * 0.36} 0 z`} fill="#7a2320" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
      ) : mood === "sleep" ? (
        <circle cx={cx} cy={mouth + height * 0.08} r={height * 0.07} fill={INK} />
      ) : (
        <path d={`M ${cx - width * 0.13} ${mouth} q ${width * 0.13} ${height * 0.24} ${width * 0.26} 0`} fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      )}
    </g>
  );
}

type Body = { x: number; y: number; size: number; cells: MascotSize; mood: Mood };

function Horse({ x, y, size, cells, mood }: Body) {
  const color = mood === "sleep" ? HORSE.asleep : HORSE.awake;
  const depth = size * DEPTH;
  const tuft = size * 0.17;
  // Bờm là ba khối con chạy từ sau ra trán, mọc dần theo cỡ.
  const mane: Point[] = [
    [x + size * 0.42 + depth * 0.85 - tuft * 0.2, y - depth * 0.85 - tuft - 2],
    [x + size * 0.42 + depth * 0.43 - tuft * 0.2, y - depth * 0.43 - tuft - 2],
    [x + size * 0.4, y - tuft * 0.55],
  ];
  return (
    <>
      <Stroke d={`M ${x + size * 1.2} ${y + size * 0.45} q ${size * 0.42} ${-size * 0.05} ${size * 0.36} ${size * 0.55}`} color={color.accent} width={size * 0.14} />
      <Legs x={x} size={size} color={color.side} hoof="#5a3b2a" back />
      <Legs x={x} size={size} color={color.front} hoof="#5a3b2a" />
      <Cube x={x} y={y} size={size} cells={cells} front={color.front} top={color.top} side={color.side} />
      {[0.04, 0.72].map(at => {
        const bx = x + size * at + depth * 0.45;
        const by = y - depth * 0.45;
        return (
          <g key={at}>
            <Shape points={[[bx, by], [bx + size * 0.08, by - size * 0.36], [bx + size * 0.24, by]]} fill={color.front} />
            <Shape points={[[bx + size * 0.07, by - size * 0.05], [bx + size * 0.095, by - size * 0.23], [bx + size * 0.17, by - size * 0.05]]} fill={color.muzzle} width={2} />
          </g>
        );
      })}
      {mane.slice(0, cells).map(([mx, my]) => (
        <Cube key={mx} x={mx} y={my} size={tuft} cells={1} front={color.accent} top={color.accent} side={color.accent} width={2.5} />
      ))}
      <Eyes cx={x + size / 2} cy={y + size * 0.33} size={size} sleeping={mood === "sleep"} />
      <Muzzle cx={x + size / 2} cy={y + size * 0.74} width={size * 0.7} height={size * 0.4} fill={color.muzzle} nose="#7a5540" mood={mood} />
    </>
  );
}

function Goat({ x, y, size, cells, mood }: Body) {
  const color = mood === "sleep" ? GOAT.asleep : GOAT.awake;
  const depth = size * DEPTH;
  const horn = { 1: 0.2, 2: 0.32, 3: 0.42 }[cells];
  return (
    <>
      <Stroke d={`M ${x + size * 1.22} ${y + size * 0.5} q ${size * 0.2} ${-size * 0.04} ${size * 0.22} ${-size * 0.2}`} color={color.front} width={size * 0.11} />
      <Legs x={x} size={size} color="#b3aa98" hoof="#4a4038" back />
      <Legs x={x} size={size} color={color.leg} hoof="#4a4038" />
      <Cube x={x} y={y} size={size} cells={cells} front={color.front} top={color.top} side={color.side} />
      {([[0.26, -1], [0.66, 1]] as const).map(([at, way]) => (
        <Stroke
          key={at}
          d={`M ${x + size * at + depth * 0.45} ${y - depth * 0.45} q ${way * size * 0.02} ${-size * horn} ${way * size * horn * 0.85} ${-size * horn * 0.55}`}
          color={color.accent}
          width={size * 0.085}
        />
      ))}
      {([[x + 2, -1], [x + size - 2, 1]] as const).map(([at, way]) => {
        const ex = at + way * size * 0.14;
        const ey = y + size * 0.2;
        return (
          <g key={way} transform={`rotate(${way * 24} ${ex} ${ey})`}>
            <ellipse cx={ex} cy={ey} rx={size * 0.18} ry={size * 0.08} fill={color.front} stroke={INK} strokeWidth={3} />
            <ellipse cx={ex + way * size * 0.01} cy={ey} rx={size * 0.1} ry={size * 0.035} fill={color.muzzle} />
          </g>
        );
      })}
      <Eyes cx={x + size / 2} cy={y + size * 0.34} size={size} sleeping={mood === "sleep"} />
      <Shape points={[[x + size * 0.4, y + size * 0.86], [x + size * 0.6, y + size * 0.86], [x + size * 0.5, y + size * (cells === 1 ? 1.02 : 1.12)]]} fill={color.top} />
      <Muzzle cx={x + size / 2} cy={y + size * 0.7} width={size * 0.52} height={size * 0.36} fill={color.muzzle} nose="#8a5a52" mood={mood} />
    </>
  );
}

export function MascotArt({ animal, size: cells, sleeping, className }: { animal: MascotAnimal; size: MascotSize; sleeping: boolean; className?: string }) {
  const size = WIDTH[cells];
  const x = CENTER - size / 2 - size * 0.12;
  const y = BASE - size - size * 0.3 - 10;
  const mood: Mood = sleeping ? "sleep" : cells === 3 ? "joy" : "calm";
  const Animal = animal === "horse" ? Horse : Goat;
  return (
    <svg viewBox="-8 -34 250 238" className={className} aria-hidden="true" data-mascot={`${animal}-${cells}${sleeping ? "-sleep" : ""}`}>
      <Animal x={x} y={y} size={size} cells={cells} mood={mood} />
      {sleeping ? (
        <g fill="#6b7a99" fontWeight="bold">
          {[0, 1, 2].map(i => (
            <text key={i} x={x + size * 1.22 + i * 18} y={y + 18 - i * 18} fontSize={18 + i * 6}>
              z
            </text>
          ))}
        </g>
      ) : null}
    </svg>
  );
}
