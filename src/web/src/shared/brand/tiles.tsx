/**
 * Glazed tiles, after the pottery of old Fustat. People pick a preset tile for an agent; a team
 * can have one too, and is otherwise shown with its members' tiles.
 */
import { useId } from "react";
import {
  BarChart3, Calendar, CodeXml, FileText, Globe, Lightbulb, type LucideIcon, Mail, MessagesSquare, PenLine, Search, ShieldCheck, Users,
} from "lucide-react";
import { cn } from "@/shared/lib/utils";
import presets from "./icon-presets.json";

const GLAZE = {
  teal: "#0b5f65", turquoise: "#35aaa5", tin: "#f4f0e3", aubergine: "#55294a", copper: "#c4763a", sand: "#e9c48f",
  cobalt: "#2f5c93", olive: "#6f7b3a",
};

interface Colorway {
  name: string;
  ground: string;
  star: string;
  /** The motif's main and centre colours. */
  a: string;
  b: string;
  /** Lines of a symbol drawn on the star. */
  ink: string;
}

const COLORWAYS: Record<string, Colorway> = {
  teal: { name: "Teal", ground: GLAZE.teal, star: GLAZE.tin, a: GLAZE.turquoise, b: GLAZE.copper, ink: GLAZE.teal },
  aubergine: { name: "Aubergine", ground: GLAZE.aubergine, star: GLAZE.sand, a: GLAZE.aubergine, b: GLAZE.tin, ink: GLAZE.aubergine },
  copper: { name: "Copper", ground: GLAZE.copper, star: GLAZE.tin, a: GLAZE.aubergine, b: GLAZE.sand, ink: GLAZE.aubergine },
  turquoise: { name: "Turquoise", ground: GLAZE.turquoise, star: GLAZE.teal, a: GLAZE.tin, b: GLAZE.turquoise, ink: GLAZE.tin },
  cream: { name: "Cream", ground: GLAZE.tin, star: GLAZE.teal, a: GLAZE.sand, b: GLAZE.tin, ink: GLAZE.sand },
  cobalt: { name: "Cobalt", ground: GLAZE.cobalt, star: GLAZE.tin, a: GLAZE.cobalt, b: GLAZE.sand, ink: GLAZE.cobalt },
  sand: { name: "Sand", ground: GLAZE.sand, star: GLAZE.aubergine, a: GLAZE.tin, b: GLAZE.copper, ink: GLAZE.tin },
  olive: { name: "Olive", ground: GLAZE.olive, star: GLAZE.tin, a: GLAZE.olive, b: GLAZE.copper, ink: "#4c5526" },
};

const PATTERNS = ["star", "daisy", "compass", "petals", "spark"];
const SYMBOLS: Record<string, LucideIcon> = {
  search: Search, pen: PenLine, chart: BarChart3, chat: MessagesSquare, file: FileText, code: CodeXml, globe: Globe,
  calendar: Calendar, shield: ShieldCheck, mail: Mail, people: Users, bulb: Lightbulb,
};

/** The tiles people can pick, as "<colour>-<motif>". The service checks against the same list. */
export const ICON_PRESETS = presets;

export function iconName(icon: string) {
  const [colour, motif] = icon.split("-");
  return `${COLORWAYS[colour]?.name ?? colour} ${motif}`;
}

/** The colour used least so far, as the service does for an agent nobody picked a tile for. */
export function suggestIcon(used: string[]) {
  const colour = (icon: string) => icon.split("-")[0];
  const times = (test: (icon: string) => boolean) => used.filter(test).length;
  return [...presets.patterns].sort(
    (x, y) => times((i) => colour(i) === colour(x)) - times((i) => colour(i) === colour(y)) || times((i) => i === x) - times((i) => i === y),
  )[0];
}

/** Points of a star with `n` tips; the default ratio gives the eight-pointed star of two crossed squares. */
export function starPoints(cx: number, cy: number, r: number, rotation = 0, n = 8, ratio = 0.7654) {
  return Array.from({ length: n * 2 }, (_, i) => {
    const radius = i % 2 ? r * ratio : r;
    const angle = rotation + (i * Math.PI) / n;
    return `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`;
  }).join(" ");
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

function Face({ icon, x, y, size }: { icon: string; x: number; y: number; size: number }) {
  const [colour, motif] = icon.split("-");
  const { ground, star, a, b, ink } = COLORWAYS[colour] ?? COLORWAYS.teal;
  const Glyph = SYMBOLS[motif];
  const half = size / 2;
  const r = half * 0.93;
  const glyph = size * 0.46;
  return (
    <>
      <rect x={x} y={y} width={size} height={size} fill={ground} />
      <polygon points={starPoints(x + half, y + half, r)} fill={star} />
      {Glyph ? (
        <Glyph x={x + half - glyph / 2} y={y + half - glyph / 2} width={glyph} height={glyph} color={ink} strokeWidth={2.2} />
      ) : (
        <Motif kind={Math.max(0, PATTERNS.indexOf(motif))} cx={x + half} cy={y + half} r={r} a={a} b={b} />
      )}
    </>
  );
}

const TILE = "size-11 shrink-0 rounded-[22%]";

export function AgentTile({ icon, className }: { icon: string; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn(TILE, className)}>
      <Face icon={icon} x={0} y={0} size={48} />
    </svg>
  );
}

/** A team's picked tile, or else four small ones made of its members' tiles. */
export function TeamTile({ icon, memberIcons, className }: { icon?: string | null; memberIcons: string[]; className?: string }) {
  if (icon) return <AgentTile icon={icon} className={className} />;
  const [a = "teal-star", b = "sand-daisy", c = b, d = a] = memberIcons;
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn(TILE, className)}>
      {[a, b, c, d].map((member, i) => <Face key={i} icon={member} x={(i % 2) * 24.5} y={(i >> 1) * 24.5} size={23.5} />)}
    </svg>
  );
}

const WALL = { width: 775, height: 850, step: 194 };
const WALL_ORDER = ["teal", "turquoise", "teal", "copper", "cream", "turquoise", "teal", "aubergine", "sand", "turquoise", "cobalt"];

/** The tiled wall beside the sign-in form and in the Home banner, where the ground is left out. */
export function TileWall({ className, width = WALL.width, height = WALL.height, step = WALL.step, ground: wallGround = "#0a474c" }: {
  className?: string; width?: number; height?: number; step?: number; ground?: string | null;
}) {
  const shine = useId();
  const cells: React.ReactNode[] = [];
  for (let j = -1; j * step < height + step; j++) {
    for (let i = -1; i * step < width + step; i++) {
      const cx = i * step + step / 2;
      const cy = j * step + step / 2;
      const r = (step / 2) * 0.965;
      const pick = (((i * 7 + j * 13 + i * j * 5) % 11) + 11) % 11;
      const { ground, star, a, b } = COLORWAYS[WALL_ORDER[pick]];
      const gem = step * 0.17;
      const gx = cx + step / 2;
      const gy = cy + step / 2;
      cells.push(
        <g key={`${i},${j}`}>
          <polygon points={starPoints(cx, cy, r)} fill={star} />
          <Motif kind={(((i * 3 + j * 5) % PATTERNS.length) + PATTERNS.length) % PATTERNS.length} cx={cx} cy={cy} r={r} a={a === star ? ground : a} b={b} />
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
      {wallGround && <rect width={width} height={height} fill={wallGround} />}
      {cells}
    </svg>
  );
}
