/**
 * Glazed tiles, after the pottery of old Fustat. An agent's tile is drawn from its id, so it
 * looks the same everywhere without storing anything. A team's tile is made of its members' tiles.
 */
import { useId } from "react";
import { cn } from "@/shared/lib/utils";

const GLAZE = { teal: "#0b5f65", turquoise: "#35aaa5", tin: "#f4f0e3", aubergine: "#55294a", copper: "#c4763a", sand: "#e9c48f" };

/** Ground, star, motif and centre colours. */
const COLORWAYS: [string, string, string, string][] = [
  [GLAZE.teal, GLAZE.tin, GLAZE.turquoise, GLAZE.copper],
  [GLAZE.aubergine, GLAZE.sand, GLAZE.aubergine, GLAZE.tin],
  [GLAZE.copper, GLAZE.tin, GLAZE.aubergine, GLAZE.sand],
  [GLAZE.turquoise, GLAZE.teal, GLAZE.tin, GLAZE.turquoise],
  [GLAZE.tin, GLAZE.teal, GLAZE.sand, GLAZE.tin],
  [GLAZE.teal, GLAZE.sand, GLAZE.aubergine, GLAZE.tin],
  [GLAZE.aubergine, GLAZE.turquoise, GLAZE.tin, GLAZE.aubergine],
];
const MOTIFS = 5;

/** Points of a star with `n` tips; the default ratio gives the eight-pointed star of two crossed squares. */
export function starPoints(cx: number, cy: number, r: number, rotation = 0, n = 8, ratio = 0.7654) {
  return Array.from({ length: n * 2 }, (_, i) => {
    const radius = i % 2 ? r * ratio : r;
    const angle = rotation + (i * Math.PI) / n;
    return `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`;
  }).join(" ");
}

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  // Final mix, so ids that differ only in their last characters still spread out.
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

function spin(cx: number, cy: number, n: number, draw: () => React.ReactNode) {
  return Array.from({ length: n }, (_, i) => (
    <g key={i} transform={`rotate(${(i * 360) / n} ${cx} ${cy})`}>{draw()}</g>
  ));
}

function Motif({ kind, cx, cy, r, a, b }: { kind: number; cx: number; cy: number; r: number; a: string; b: string }) {
  switch (kind) {
    case 0:
      return <><polygon points={starPoints(cx, cy, r * 0.62, Math.PI / 8)} fill={a} /><circle cx={cx} cy={cy} r={r * 0.2} fill={b} /></>;
    case 1:
      return <>{spin(cx, cy, 8, () => <ellipse cx={cx} cy={cy - r * 0.42} rx={r * 0.115} ry={r * 0.24} fill={a} />)}<circle cx={cx} cy={cy} r={r * 0.13} fill={a} /></>;
    case 2:
      return <><circle cx={cx} cy={cy} r={r * 0.6} fill={a} /><polygon points={starPoints(cx, cy, r * 0.5)} fill={b} /></>;
    case 3:
      return (
        <>
          {spin(cx, cy, 4, () => <path d={`M${cx} ${cy}Q${cx - r * 0.34} ${cy - r * 0.34} ${cx} ${cy - r * 0.68}Q${cx + r * 0.34} ${cy - r * 0.34} ${cx} ${cy}`} fill={a} />)}
          {spin(cx, cy, 4, () => <circle cx={cx + r * 0.36} cy={cy - r * 0.36} r={r * 0.085} fill={a} />)}
        </>
      );
    default:
      return <><polygon points={starPoints(cx, cy, r * 0.64, Math.PI / 8, 8, 0.924)} fill={a} /><polygon points={starPoints(cx, cy, r * 0.42, 0, 4, 0.36)} fill={b} /></>;
  }
}

function Face({ seed, x, y, size }: { seed: string; x: number; y: number; size: number }) {
  const h = hash(seed);
  const [ground, star, a, b] = COLORWAYS[h % COLORWAYS.length];
  const half = size / 2;
  const r = half * 0.93;
  return (
    <>
      <rect x={x} y={y} width={size} height={size} fill={ground} />
      <polygon points={starPoints(x + half, y + half, r)} fill={star} />
      <Motif kind={Math.floor(h / COLORWAYS.length) % MOTIFS} cx={x + half} cy={y + half} r={r} a={a} b={b} />
    </>
  );
}

const TILE = "size-11 shrink-0 rounded-[22%]";

export function AgentTile({ id, className }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn(TILE, className)}>
      <Face seed={id} x={0} y={0} size={48} />
    </svg>
  );
}

/** Four small tiles, one per member; with fewer than four members they repeat across the diagonal. */
export function TeamTile({ id, memberIds, className }: { id: string; memberIds: string[]; className?: string }) {
  // Sorted, because the pages that show a team list its members in different orders.
  const [a, b, c, d] = [...memberIds].sort();
  const seeds = !a ? [`${id}-1`, `${id}-2`, `${id}-2`, `${id}-1`] : [a, b ?? id, c ?? b ?? id, d ?? a];
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn(TILE, className)}>
      {seeds.map((seed, i) => <Face key={i} seed={seed} x={(i % 2) * 24.5} y={(i >> 1) * 24.5} size={23.5} />)}
    </svg>
  );
}

const WALL = { width: 775, height: 850, step: 194 };
const WALL_ORDER = [0, 3, 0, 2, 4, 3, 0, 1, 5, 3, 6];

/** The tiled wall beside the sign-in form. */
export function TileWall({ className }: { className?: string }) {
  const shine = useId();
  const { width, height, step } = WALL;
  const cells: React.ReactNode[] = [];
  for (let j = -1; j * step < height + step; j++) {
    for (let i = -1; i * step < width + step; i++) {
      const cx = i * step + step / 2;
      const cy = j * step + step / 2;
      const r = (step / 2) * 0.965;
      const pick = (((i * 7 + j * 13 + i * j * 5) % 11) + 11) % 11;
      const [ground, star, a, b] = COLORWAYS[WALL_ORDER[pick]];
      const gem = step * 0.17;
      const gx = cx + step / 2;
      const gy = cy + step / 2;
      cells.push(
        <g key={`${i},${j}`}>
          <polygon points={starPoints(cx, cy, r)} fill={star} />
          <Motif kind={(((i * 3 + j * 5) % MOTIFS) + MOTIFS) % MOTIFS} cx={cx} cy={cy} r={r} a={a === star ? ground : a} b={b} />
          <polygon points={starPoints(cx, cy, r)} fill={`url(#${shine})`} />
          <rect x={gx - gem / 2} y={gy - gem / 2} width={gem} height={gem} transform={`rotate(45 ${gx} ${gy})`} fill={pick % 3 ? GLAZE.turquoise : GLAZE.sand} />
        </g>,
      );
    }
  }
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={shine} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".2" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#1d0f1a" stopOpacity=".2" />
        </linearGradient>
      </defs>
      <rect width={width} height={height} fill="#0a474c" />
      {cells}
    </svg>
  );
}
