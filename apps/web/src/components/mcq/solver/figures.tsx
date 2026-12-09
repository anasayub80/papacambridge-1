import type { CellPart, FigureSpec, GraphSeries } from "@/data/mcq/model";

/*
 * Figures drawn from data (Phase 1B.3): graphs, circuits, force diagrams and cell diagrams in the
 * theme's text colour (`currentColor`), so they follow light and dark themes without inverting
 * meaning. Each is one `role="img"` with the question's alt text; the parts are hidden from
 * assistive technology. Production crops render as images at their own aspect ratio.
 */

const FONT = 11;

export function Figure({ spec, alt, width }: { spec: FigureSpec; alt: string; width?: number }) {
  switch (spec.kind) {
    case "graph":
      return <Graph spec={spec} alt={alt} />;
    case "circuit":
      return <Circuit spec={spec} alt={alt} />;
    case "forces":
      return <Forces spec={spec} alt={alt} />;
    case "cell":
      return <Cell spec={spec} alt={alt} />;
    case "crop":
      return (
        // A rights-cleared crop of an original page (production); never in the prototype's samples.
        // eslint-disable-next-line @next/next/no-img-element
        <img className="mqf mqf--crop" src={spec.src} width={width ?? spec.width} height={((width ?? spec.width) / spec.width) * spec.height} alt={alt} />
      );
  }
}

function Svg({ w, h, alt, children, className }: { w: number; h: number; alt: string; children: React.ReactNode; className?: string }) {
  return (
    <svg className={`mqf ${className ?? ""}`} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={alt} focusable="false">
      <g aria-hidden="true">{children}</g>
    </svg>
  );
}

/* ---------- Graphs ---------- */

function smoothPath(points: readonly (readonly [number, number])[]): string {
  if (points.length < 3) return points.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
  let d = `M${points[0]![0]},${points[0]![1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

function Graph({ spec, alt }: { spec: Extract<FigureSpec, { kind: "graph" }>; alt: string }) {
  const sketch = Boolean(spec.sketch);
  const W = sketch ? 150 : 320;
  const H = sketch ? 110 : 230;
  const left = sketch ? 14 : 48;
  const bottom = sketch ? 14 : 40;
  const top = sketch ? 8 : 12;
  const right = sketch ? 8 : 14;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const sx = (x: number) => left + (x / spec.x.max) * plotW;
  const sy = (y: number) => top + plotH - (y / spec.y.max) * plotH;
  const ticks = (axis: { max: number; step: number }) => {
    const list: number[] = [];
    for (let v = 0; v <= axis.max + 1e-9; v += axis.step) list.push(Math.round(v * 1000) / 1000);
    return list;
  };
  const path = (series: GraphSeries) => {
    const points = series.points.map(([x, y]) => [sx(x), sy(y)] as const);
    return series.style === "smooth" ? smoothPath(points) : points.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
  };
  return (
    <Svg w={W} h={H} alt={alt} className={sketch ? "mqf--sketch" : undefined}>
      {!sketch
        ? ticks(spec.x).map((v) => <line key={`gx${v}`} x1={sx(v)} x2={sx(v)} y1={top} y2={top + plotH} className="mqf-grid" />)
        : null}
      {!sketch
        ? ticks(spec.y).map((v) => <line key={`gy${v}`} x1={left} x2={left + plotW} y1={sy(v)} y2={sy(v)} className="mqf-grid" />)
        : null}
      <path d={`M${left},${top - 4} L${left},${top + plotH} L${left + plotW + 4},${top + plotH}`} className="mqf-axis" />
      {!sketch
        ? ticks(spec.x).map((v) => (
            <text key={`tx${v}`} x={sx(v)} y={top + plotH + 14} textAnchor="middle" fontSize={FONT - 1}>
              {v}
            </text>
          ))
        : null}
      {!sketch
        ? ticks(spec.y).map((v) => (
            <text key={`ty${v}`} x={left - 6} y={sy(v) + 3.5} textAnchor="end" fontSize={FONT - 1}>
              {v}
            </text>
          ))
        : null}
      {spec.series.map((series, index) => (
        <path key={index} d={path(series)} className="mqf-line" />
      ))}
      {sketch ? (
        <>
          <text x={left + plotW} y={H - 2} textAnchor="end" fontSize={9}>
            {spec.x.label.split(" /")[0]}
          </text>
          <text x={2} y={top + 6} fontSize={9}>
            {spec.y.label.split(" /")[0]}
          </text>
        </>
      ) : (
        <>
          <text x={left + plotW / 2} y={H - 6} textAnchor="middle" fontSize={FONT}>
            {spec.x.label}
          </text>
          <text x={12} y={top + plotH / 2} textAnchor="middle" fontSize={FONT} transform={`rotate(-90 12 ${top + plotH / 2})`}>
            {spec.y.label}
          </text>
        </>
      )}
    </Svg>
  );
}

/* ---------- Circuits ---------- */

function Circuit({ spec, alt }: { spec: Extract<FigureSpec, { kind: "circuit" }>; alt: string }) {
  const W = 300;
  const H = 170;
  const x0 = 40;
  const x1 = 260;
  const yTop = 40;
  const yBottom = 130;
  const n = spec.resistors.length;
  const slot = (x1 - x0) / (n + 1);
  return (
    <Svg w={W} h={H} alt={alt}>
      {/* Wires: top, right, bottom (with the cell), left. */}
      <path d={`M${x0},${yTop} L${x1},${yTop} L${x1},${yBottom} L${(x0 + x1) / 2 + 8},${yBottom}`} className="mqf-wire" />
      <path d={`M${(x0 + x1) / 2 - 8},${yBottom} L${x0},${yBottom} L${x0},${yTop}`} className="mqf-wire" />
      {/* Cell: long thin plate and short thick plate. */}
      <line x1={(x0 + x1) / 2 - 8} x2={(x0 + x1) / 2 - 8} y1={yBottom - 16} y2={yBottom + 16} className="mqf-wire" />
      <line x1={(x0 + x1) / 2 + 8} x2={(x0 + x1) / 2 + 8} y1={yBottom - 9} y2={yBottom + 9} className="mqf-wire mqf-thick" />
      <text x={(x0 + x1) / 2} y={yBottom + 34} textAnchor="middle" fontSize={FONT + 1}>
        {spec.supply}
      </text>
      {spec.resistors.map((label, index) => {
        const cx = x0 + slot * (index + 1);
        return (
          <g key={index}>
            <rect x={cx - 22} y={yTop - 9} width={44} height={18} className="mqf-part" />
            <text x={cx} y={yTop - 16} textAnchor="middle" fontSize={FONT + 1}>
              {label}
            </text>
          </g>
        );
      })}
      {spec.ammeter ? (
        <g>
          <circle cx={x1} cy={(yTop + yBottom) / 2} r={13} className="mqf-part" />
          <text x={x1} y={(yTop + yBottom) / 2 + 4.5} textAnchor="middle" fontSize={FONT + 2} fontWeight={600}>
            A
          </text>
        </g>
      ) : null}
    </Svg>
  );
}

/* ---------- Forces on a block ---------- */

function Forces({ spec, alt }: { spec: Extract<FigureSpec, { kind: "forces" }>; alt: string }) {
  const W = 320;
  const H = 120;
  const box = { x: 125, y: 32, w: 70, h: 56 };
  const max = Math.max(...spec.forces.map(Math.abs), 1);
  const rights = spec.forces.filter((f) => f > 0);
  const lefts = spec.forces.filter((f) => f < 0);
  const arrow = (force: number, index: number, count: number) => {
    const length = 28 + (Math.abs(force) / max) * 72;
    const y = box.y + (box.h / (count + 1)) * (index + 1);
    const toRight = force > 0;
    const startX = toRight ? box.x + box.w : box.x;
    const endX = toRight ? startX + length : startX - length;
    const head = toRight ? -8 : 8;
    return (
      <g key={`${force}-${index}`}>
        <line x1={startX} x2={endX} y1={y} y2={y} className="mqf-wire" />
        <path d={`M${endX},${y} L${endX + head},${y - 5} L${endX + head},${y + 5} Z`} className="mqf-head" />
        <text x={endX + (toRight ? -2 : 2)} y={y - 9} textAnchor={toRight ? "end" : "start"} fontSize={FONT + 1}>
          {Math.abs(force)} N
        </text>
      </g>
    );
  };
  return (
    <Svg w={W} h={H} alt={alt}>
      <line x1={20} x2={300} y1={box.y + box.h} y2={box.y + box.h} className="mqf-ground" />
      <rect x={box.x} y={box.y} width={box.w} height={box.h} className="mqf-part" />
      {rights.map((f, i) => arrow(f, i, rights.length))}
      {lefts.map((f, i) => arrow(f, i, lefts.length))}
    </Svg>
  );
}

/* ---------- Cells ---------- */

const ANCHORS: Record<"plant" | "animal", Partial<Record<CellPart, readonly [number, number]>>> = {
  plant: { wall: [50, 30], membrane: [60, 50], nucleus: [196, 74], cytoplasm: [90, 140], chloroplast: [86, 66], vacuole: [150, 112], mitochondrion: [214, 150] },
  animal: { membrane: [70, 50], nucleus: [150, 92], cytoplasm: [100, 134], mitochondrion: [196, 136] },
};

function Cell({ spec, alt }: { spec: Extract<FigureSpec, { kind: "cell" }>; alt: string }) {
  const W = 320;
  const H = 200;
  const kind = spec.plant ? "plant" : "animal";
  const anchors = ANCHORS[kind];
  const labelX = (index: number) => (index % 2 === 0 ? 290 : 290);
  return (
    <Svg w={W} h={H} alt={alt}>
      {spec.plant ? (
        <>
          <rect x={40} y={20} width={200} height={160} rx={10} className="mqf-part" />
          <rect x={48} y={28} width={184} height={144} rx={6} className="mqf-part mqf-thin" />
          <rect x={110} y={84} width={90} height={62} rx={22} className="mqf-part mqf-thin mqf-fill" />
          {[[86, 66], [72, 120], [100, 160], [210, 50], [212, 120]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx={11} ry={6} className="mqf-part mqf-thin mqf-hatch" />
          ))}
          <circle cx={196} cy={74} r={14} className="mqf-part mqf-fill-strong" />
          <ellipse cx={214} cy={150} rx={9} ry={5} className="mqf-part mqf-thin" />
        </>
      ) : (
        <>
          <ellipse cx={140} cy={100} rx={105} ry={75} className="mqf-part" />
          <circle cx={150} cy={92} r={20} className="mqf-part mqf-fill-strong" />
          <ellipse cx={196} cy={136} rx={11} ry={6} className="mqf-part mqf-thin" />
          <ellipse cx={86} cy={80} rx={10} ry={5} className="mqf-part mqf-thin" />
        </>
      )}
      {spec.labels.map((label, index) => {
        const [ax, ay] = anchors[label.part] ?? [140, 100];
        const ly = 24 + index * 46;
        const lx = labelX(index);
        return (
          <g key={label.letter}>
            <line x1={ax} y1={ay} x2={lx - 12} y2={ly} className="mqf-lead" />
            <text x={lx} y={ly + 4.5} textAnchor="middle" fontSize={FONT + 3} fontWeight={600}>
              {label.letter}
            </text>
          </g>
        );
      })}
    </Svg>
  );
}
