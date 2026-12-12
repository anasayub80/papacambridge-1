import type { CellPart, FigureSpec, GraphSeries, TreeBranch } from "@/data/mcq/model";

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
    case "right-triangle":
      return <RightTriangle spec={spec} alt={alt} />;
    case "tree":
      return <Tree spec={spec} alt={alt} />;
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
  const labelled = spec.series.some((series) => series.label);
  const W = sketch ? 150 : 320;
  const H = sketch ? 110 : spec.tall ? 340 : 230;
  const left = sketch ? 14 : 48;
  const bottom = sketch ? 14 : 40;
  const top = sketch ? 8 : 12;
  const right = sketch ? 8 : labelled ? 18 : 14;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const xMin = spec.x.min ?? 0;
  const yMin = spec.y.min ?? 0;
  const sx = (x: number) => left + ((x - xMin) / (spec.x.max - xMin)) * plotW;
  const sy = (y: number) => top + plotH - ((y - yMin) / (spec.y.max - yMin)) * plotH;
  const ticks = (axis: { min?: number; max: number; step: number }) => {
    const list: number[] = [];
    for (let v = axis.min ?? 0; v <= axis.max + 1e-9; v += axis.step) list.push(Math.round(v * 1000) / 1000);
    return list;
  };
  const labels = (axis: { min?: number; max: number; step: number; labelStep?: number }) =>
    ticks({ min: axis.min, max: axis.max, step: axis.labelStep ?? axis.step });
  // Axes cross at 0 when the range includes negative values (squared paper); otherwise an L at the edges.
  const crossed = xMin < 0 || yMin < 0;
  const x0 = sx(Math.max(0, xMin));
  const y0 = sy(Math.max(0, yMin));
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
      {crossed ? (
        <>
          <path d={`M${left},${y0} L${left + plotW + 4},${y0}`} className="mqf-axis" />
          <path d={`M${x0},${top + plotH} L${x0},${top - 4}`} className="mqf-axis" />
        </>
      ) : (
        <path d={`M${left},${top - 4} L${left},${top + plotH} L${left + plotW + 4},${top + plotH}`} className="mqf-axis" />
      )}
      {!sketch
        ? labels(spec.x).map((v) =>
            crossed && v === 0 ? null : (
              <text key={`tx${v}`} x={sx(v)} y={(crossed ? y0 : top + plotH) + 14} textAnchor="middle" fontSize={FONT - 1} className={crossed ? "mqf-halo" : undefined}>
                {v < 0 ? `\u2212${-v}` : v}
              </text>
            ),
          )
        : null}
      {!sketch
        ? labels(spec.y).map((v) => (
            <text key={`ty${v}`} x={(crossed ? x0 : left) - 6} y={sy(v) + 3.5} textAnchor="end" fontSize={FONT - 1} className={crossed ? "mqf-halo" : undefined}>
              {v < 0 ? `\u2212${-v}` : v}
            </text>
          ))
        : null}
      {spec.series.map((series, index) => (
        <path key={index} d={path(series)} className="mqf-line" />
      ))}
      {spec.series.map((series, index) => {
        const last = series.points[series.points.length - 1];
        if (!series.label || !last) return null;
        if (series.labelAt) {
          // Placed by the author where it clears the other lines; starts at the given point.
          return (
            <text key={`sl${index}`} x={sx(series.labelAt[0])} y={sy(series.labelAt[1])} fontSize={FONT} className="mqf-series mqf-halo">
              {series.label}
            </text>
          );
        }
        const [x, y] = [sx(last[0]), sy(last[1])];
        return (
          <text key={`sl${index}`} x={Math.min(x, left + plotW) - 4} y={Math.max(y - 6, top + 10)} textAnchor="end" fontSize={FONT} className="mqf-series mqf-halo">
            {series.label}
          </text>
        );
      })}
      {sketch ? (
        <>
          <text x={left + plotW} y={H - 2} textAnchor="end" fontSize={9}>
            {spec.x.label.split(" /")[0]}
          </text>
          <text x={2} y={top + 6} fontSize={9}>
            {spec.y.label.split(" /")[0]}
          </text>
        </>
      ) : crossed ? (
        <>
          <text x={left + plotW + 2} y={y0 - 6} textAnchor="end" fontSize={FONT} fontStyle="italic">
            {spec.x.label}
          </text>
          <text x={x0 + 6} y={top + 4} fontSize={FONT} fontStyle="italic">
            {spec.y.label}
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

/* ---------- Right-angled triangles ---------- */

function RightTriangle({ spec, alt }: { spec: Extract<FigureSpec, { kind: "right-triangle" }>; alt: string }) {
  const [a, b, c] = spec.vertices;
  // A (bottom left), B (right angle, bottom right), C (top right); not drawn to scale.
  const A = [40, 160] as const;
  const B = [240, 160] as const;
  const C = [240, 40] as const;
  return (
    <Svg w={300} h={190} alt={alt}>
      <polygon points={`${A} ${B} ${C}`} className="mqf-part" />
      <polyline points={`${B[0] - 14},${B[1]} ${B[0] - 14},${B[1] - 14} ${B[0]},${B[1] - 14}`} className="mqf-lead" fill="none" />
      <text x={A[0] - 14} y={A[1] + 16} fontSize={13} fontWeight={600}>
        {a}
      </text>
      <text x={B[0] + 6} y={B[1] + 16} fontSize={13} fontWeight={600}>
        {b}
      </text>
      <text x={C[0] + 6} y={C[1] - 4} fontSize={13} fontWeight={600}>
        {c}
      </text>
      <text x={(A[0] + B[0]) / 2} y={A[1] + 20} textAnchor="middle" fontSize={FONT + 1}>
        {spec.base}
      </text>
      <text x={B[0] + 8} y={(B[1] + C[1]) / 2 + 4} fontSize={FONT + 1}>
        {spec.height}
      </text>
      {spec.angle ? (
        <>
          <path d={`M${A[0] + 34},${A[1]} A34 34 0 0 0 ${A[0] + 34 * Math.cos(Math.atan2(120, 200))},${A[1] - 34 * Math.sin(Math.atan2(120, 200))}`} className="mqf-lead" fill="none" />
          <text x={A[0] + 42} y={A[1] - 6} fontSize={FONT + 1} fontStyle="italic">
            {spec.angle}
          </text>
        </>
      ) : null}
    </Svg>
  );
}

/* ---------- Probability trees ---------- */

function Tree({ spec, alt }: { spec: Extract<FigureSpec, { kind: "tree" }>; alt: string }) {
  const W = 340;
  const H = 230;
  const top = spec.stages ? 30 : 12;
  const rows = spec.second.reduce((n, list) => n + list.length, 0);
  const rowH = (H - top - 10) / rows;
  const rootX = 20;
  const midX = 130;
  const endX = 252;
  const root = top + (H - top - 10) / 2;
  // Row positions, worked out before drawing: each first branch sits in the middle of its own rows.
  const starts = spec.first.map((_, i) => spec.second.slice(0, i).reduce((n, list) => n + list.length, 0));
  const firstY = spec.first.map((_, i) => top + rowH * (starts[i]! + (spec.second[i]?.length ?? 0) / 2));
  const prob = (branch: TreeBranch, x: number, y: number, anchor: "start" | "middle") =>
    branch.p ? (
      <text x={x} y={y} textAnchor={anchor} fontSize={FONT + 1}>
        {branch.p}
      </text>
    ) : (
      <>
        <rect x={x - 17} y={y - 13} width={34} height={18} rx={3} className="mqf-blank" />
        <text x={x} y={y} textAnchor="middle" fontSize={FONT} fontWeight={600}>
          {branch.blank}
        </text>
      </>
    );
  return (
    <Svg w={W} h={H} alt={alt}>
      {spec.stages ? (
        <>
          <text x={(rootX + midX) / 2 + 10} y={14} textAnchor="middle" fontSize={FONT} fontWeight={600}>
            {spec.stages[0]}
          </text>
          <text x={(midX + endX) / 2 + 30} y={14} textAnchor="middle" fontSize={FONT} fontWeight={600}>
            {spec.stages[1]}
          </text>
        </>
      ) : null}
      {spec.first.map((branch, i) => {
        const y = firstY[i]!;
        const seconds = spec.second[i] ?? [];
        return (
          <g key={branch.outcome + i}>
            <line x1={rootX} y1={root} x2={midX - 4} y2={y} className="mqf-wire" />
            {prob(branch, (rootX + midX) / 2 - 4, (root + y) / 2 + (y < root ? -6 : 16), "middle")}
            <text x={midX} y={y + 4} fontSize={FONT + 1}>
              {branch.outcome}
            </text>
            {seconds.map((next, j) => {
              const ny = top + rowH * (starts[i]! + j + 0.5);
              return (
                <g key={next.outcome + j}>
                  <line x1={midX + 36} y1={y} x2={endX - 4} y2={ny} className="mqf-wire" />
                  {prob(next, (midX + 36 + endX) / 2, (y + ny) / 2 + (ny < y ? -6 : 16), "middle")}
                  <text x={endX} y={ny + 4} fontSize={FONT + 1}>
                    {next.outcome}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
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
