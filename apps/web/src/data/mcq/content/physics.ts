import type { Block, FigureSpec } from "../model";
import {
  assemblePaper,
  fixedOptions,
  fmt,
  frac,
  math,
  numericOptions,
  p,
  tag,
  textOptions,
  v,
  type AssembledPaper,
  type Draft,
  type Rng,
  type Template,
} from "./kit";

/*
 * Synthetic physics MCQ templates (Phase 1B.3). Original questions written for this prototype;
 * numbers are seeded per paper and every key and explanation is computed from them.
 */

const T = (topic: string, sub: string) => tag("physics", topic, sub);

const TOPIC_ORDER = [
  "physics.motion",
  "physics.forces",
  "physics.energy",
  "physics.thermal-physics",
  "physics.waves",
  "physics.electricity",
  "physics.magnetism",
  "physics.nuclear-physics",
  "physics.space-physics",
];

const niceMax = (value: number) => {
  const steps = [5, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100];
  return steps.find((s) => s >= value) ?? Math.ceil(value / 50) * 50;
};
const niceStep = (max: number) => (max <= 12 ? 2 : max <= 30 ? 5 : max <= 60 ? 10 : 20);

/* ---------- Motion ---------- */

const speed: Template = (rng) => {
  const vel = rng.pick([2.5, 3, 4, 5, 6, 7.5, 8, 12, 15, 20, 25]);
  const t = rng.pick([4, 5, 6, 8, 10, 12, 16, 20]);
  const d = vel * t;
  const { options, correct } = numericOptions(vel, [d * t, t / d, vel * 2], "m/s");
  return {
    kind: "speed",
    topic: T("motion", "speed-and-velocity"),
    stem: [p(`A cyclist travels ${fmt(d)} m along a straight road in ${fmt(t)} s.`), p("What is the cyclist's average speed?")],
    options,
    correct,
    explanation: [
      p("Average speed is the total distance divided by the total time."),
      math(`speed equals ${fmt(d)} metres divided by ${fmt(t)} seconds equals ${fmt(vel)} metres per second`, "speed = ", frac([`${fmt(d)} m`], [`${fmt(t)} s`]), ` = ${fmt(vel)} m/s`),
      p(`Multiplying instead (${fmt(d)} × ${fmt(t)}) gives a number far too large, and dividing time by distance gives the reciprocal.`),
    ],
  };
};

const acceleration: Template = (rng) => {
  const u = rng.pick([2, 4, 5, 6]);
  const t = rng.pick([4, 5, 8, 10]);
  const a = rng.pick([0.5, 1, 1.5, 2, 2.5]);
  const final = u + a * t;
  const yMax = niceMax(final + 1);
  const fig: FigureSpec = {
    kind: "graph",
    x: { label: "time / s", max: t + (t >= 8 ? 2 : 1), step: t >= 8 ? 2 : 1 },
    y: { label: "speed / (m/s)", max: yMax, step: niceStep(yMax) },
    series: [{ points: [[0, u], [t, final]] }],
  };
  const { options, correct } = numericOptions(a, [final / t, (final - u) * t, (final + u) / t], "m/s^2");
  return {
    kind: "acceleration",
    topic: T("motion", "acceleration"),
    stem: [
      p("The graph shows how the speed of a trolley changes as it rolls down a slope."),
      { t: "figure", fig, alt: `Speed–time graph: a straight line rising from ${fmt(u)} m/s at 0 s to ${fmt(final)} m/s at ${fmt(t)} s.`, size: 0.8 },
      p(`What is the acceleration of the trolley between 0 s and ${fmt(t)} s?`),
    ],
    options,
    correct,
    explanation: [
      p("Acceleration is the change in speed divided by the time taken: the gradient of the speed–time graph."),
      math(
        `a equals ${fmt(final)} minus ${fmt(u)} over ${fmt(t)} equals ${fmt(a)} metres per second squared`,
        v("a"),
        " = ",
        frac([`${fmt(final)} − ${fmt(u)}`], [fmt(t)]),
        ` = ${fmt(a)} m/s`,
        { sup: ["2"] },
      ),
      p(`The trolley does not start from rest, so dividing the final speed by the time (${fmt(final / t)} m/s²) is a common slip.`),
    ],
  };
};

const graphDistance: Template = (rng) => {
  const top = rng.pick([4, 6, 8, 10, 12]);
  const t1 = rng.pick([2, 4, 5]);
  const t2 = t1 + rng.pick([4, 5, 6]);
  const distance = 0.5 * top * t1 + top * (t2 - t1);
  const yMax = niceMax(top + 1);
  const fig: FigureSpec = {
    kind: "graph",
    x: { label: "time / s", max: t2 + 1, step: t2 + 1 > 12 ? 2 : 1 },
    y: { label: "speed / (m/s)", max: yMax, step: niceStep(yMax) },
    series: [{ points: [[0, 0], [t1, top], [t2, top]] }],
  };
  const { options, correct } = numericOptions(distance, [top * t2, 0.5 * top * t2, top * (t2 - t1)], "m");
  return {
    kind: "graph-distance",
    topic: T("motion", "motion-graphs"),
    stem: [
      p("A runner starts from rest. The speed–time graph shows the first part of the run."),
      { t: "figure", fig, alt: `Speed–time graph: speed rises steadily from 0 to ${fmt(top)} m/s in ${fmt(t1)} s, then stays at ${fmt(top)} m/s until ${fmt(t2)} s.`, size: 0.8 },
      p(`How far does the runner travel in the first ${fmt(t2)} s?`),
    ],
    options,
    correct,
    explanation: [
      p("Distance travelled is the area under a speed–time graph: here a triangle followed by a rectangle."),
      math(
        `distance equals one half times ${fmt(top)} times ${fmt(t1)} plus ${fmt(top)} times ${fmt(t2 - t1)} equals ${fmt(distance)} metres`,
        "distance = ",
        frac(["1"], ["2"]),
        ` × ${fmt(top)} × ${fmt(t1)} + ${fmt(top)} × ${fmt(t2 - t1)} = ${fmt(distance)} m`,
      ),
      p(`Using ${fmt(top)} m/s for the whole ${fmt(t2)} s ignores the slower start and gives ${fmt(top * t2)} m.`),
    ],
  };
};

const graphShape: Template = (rng) => {
  const kinds = [
    { id: "constant", label: "moving at a constant speed", series: { points: [[0, 0], [10, 10]] as [number, number][] }, why: "a straight line sloping upwards: the same distance in each second" },
    { id: "stationary", label: "stationary", series: { points: [[0, 6], [10, 6]] as [number, number][] }, why: "a horizontal line: the distance does not change" },
    { id: "accelerating", label: "speeding up", series: { points: [[0, 0], [4, 1.6], [7, 4.9], [10, 10]] as [number, number][], style: "smooth" as const }, why: "a curve that gets steeper: more distance in each second" },
    { id: "slowing", label: "slowing down", series: { points: [[0, 0], [3, 5.1], [6, 8.4], [10, 10]] as [number, number][], style: "smooth" as const }, why: "a curve that gets less steep: less distance in each second" },
  ];
  const asked = rng.pick(kinds.slice(0, 3));
  const order = rng.shuffle(kinds);
  const axes = { x: { label: "time", max: 10, step: 2 }, y: { label: "distance", max: 10, step: 2 } };
  return {
    kind: "graph-shape",
    topic: T("motion", "motion-graphs"),
    stem: [p(`Which distance–time graph shows an object that is ${asked.label}?`)],
    options: order.map((k) => ({
      figure: { kind: "graph", ...axes, series: [k.series], sketch: true },
      alt: `Distance–time graph: ${k.why.split(":")[0]}.`,
    })),
    correct: order.indexOf(asked),
    layout: "grid",
    explanation: [p(`An object ${asked.label} has ${asked.why}.`), p("The gradient of a distance–time graph is the speed.")],
  };
};

/* ---------- Forces ---------- */

const resultant: Template = (rng) => {
  const big = rng.int(8, 30);
  const small = rng.int(3, big - 2);
  // The larger force points either way, so the correct row moves.
  const toRight = rng.next() < 0.5;
  const right = toRight ? big : small;
  const left = toRight ? small : big;
  const net = big - small;
  const way = toRight ? "right" : "left";
  const rows: Array<[number, string]> = [
    [net, "left"],
    [net, "right"],
    [right + left, "left"],
    [right + left, "right"],
  ];
  return {
    kind: "resultant",
    topic: T("forces", "resultant-forces"),
    stem: [
      p("Two horizontal forces act on a box on a smooth floor."),
      { t: "figure", fig: { kind: "forces", forces: [right, -left] }, alt: `A box with a ${right} N force pulling to the right and a ${left} N force pulling to the left.`, size: 0.7 },
      p("What is the resultant force on the box?"),
    ],
    options: rows.map(([size, direction]) => ({ cells: [[`${size}`], [direction]] })),
    head: ["size / N", "direction"],
    layout: "table",
    correct: toRight ? 1 : 0,
    explanation: [
      p("Forces in opposite directions are subtracted; the resultant acts in the direction of the larger force."),
      math(`resultant equals ${big} minus ${small} equals ${net} newtons to the ${way}`, `resultant = ${big} N − ${small} N = ${net} N to the ${way}`),
      p(`Adding the forces (${right + left} N) would be right only if both pulled the same way.`),
    ],
  };
};

const momentum: Template = (rng) => {
  const m = rng.pick([0.5, 2, 4, 5, 8, 1200]);
  const vel = m > 100 ? rng.pick([5, 8, 15, 20]) : rng.pick([2, 3, 4, 6, 10]);
  const mom = m * vel;
  const { options, correct } = numericOptions(mom, [0.5 * m * vel * vel, m / vel, vel / m], "kg m/s");
  const object = m > 100 ? "car" : "trolley";
  return {
    kind: "momentum",
    topic: T("forces", "momentum"),
    stem: [p(`A ${object} of mass ${fmt(m)} kg moves at ${fmt(vel)} m/s.`), p(`What is the momentum of the ${object}?`)],
    options,
    correct,
    explanation: [
      p("Momentum is mass multiplied by velocity."),
      math(`p equals ${fmt(m)} times ${fmt(vel)} equals ${fmt(mom)} kilogram metres per second`, v("p"), " = ", v("m"), v("v"), ` = ${fmt(m)} × ${fmt(vel)} = ${fmt(mom)} kg m/s`),
      p(`½mv² (${fmt(0.5 * m * vel * vel)}) is kinetic energy in joules, not momentum.`),
    ],
  };
};

const pressure: Template = (rng) => {
  const area = rng.pick([0.02, 0.04, 0.05, 0.25, 0.5]);
  const pr = rng.pick([2000, 4000, 5000, 6000, 8000, 12000]);
  const force = pr * area;
  const { options, correct } = numericOptions(pr, [force * area, force / (2 * area), pr / 1000], "Pa");
  return {
    kind: "pressure",
    topic: T("forces", "pressure"),
    stem: [p(`A crate exerts a force of ${fmt(force)} N on the ground. The area of its base is ${fmt(area)} m².`), p("What pressure does the crate exert on the ground?")],
    options,
    correct,
    explanation: [
      p("Pressure is force divided by the area it acts on."),
      math(`p equals ${fmt(force)} over ${fmt(area)} equals ${fmt(pr)} pascals`, v("p"), " = ", frac([`${fmt(force)} N`], [`${fmt(area)} m`, { sup: ["2"] }]), ` = ${fmt(pr)} Pa`),
      p("A smaller area gives a larger pressure for the same force."),
    ],
  };
};

/* ---------- Energy ---------- */

const kinetic: Template = (rng) => {
  const m = rng.pick([2, 4, 5, 8, 10, 60]);
  const vel = rng.pick([2, 3, 4, 5, 6, 10]);
  const ek = 0.5 * m * vel * vel;
  const { options, correct } = numericOptions(ek, [m * vel * vel, 0.5 * m * vel, m * vel], "J");
  return {
    kind: "kinetic",
    topic: T("energy", "energy-stores"),
    stem: [p(`An object of mass ${fmt(m)} kg moves at ${fmt(vel)} m/s.`), p("How much energy is in its kinetic store?")],
    options,
    correct,
    explanation: [
      math(
        `kinetic energy equals one half m v squared equals one half times ${fmt(m)} times ${fmt(vel)} squared equals ${fmt(ek)} joules`,
        "E",
        { sub: ["k"] },
        " = ",
        frac(["1"], ["2"]),
        v("m"),
        v("v"),
        { sup: ["2"] },
        ` = `,
        frac(["1"], ["2"]),
        ` × ${fmt(m)} × ${fmt(vel)}`,
        { sup: ["2"] },
        ` = ${fmt(ek)} J`,
      ),
      p("Remember to square the speed before multiplying, and to halve the result."),
    ],
  };
};

const workDone: Template = (rng) => {
  const f = rng.pick([20, 40, 75, 120, 250, 400]);
  const d = rng.pick([2, 3, 4, 5, 8, 12]);
  const w = f * d;
  const { options, correct } = numericOptions(w, [f / d, w / 2, w * 2], "J");
  return {
    kind: "work",
    topic: T("energy", "work-and-power"),
    stem: [p(`A student pushes a box ${fmt(d)} m across a floor with a constant force of ${fmt(f)} N.`), p("How much work does the student do on the box?")],
    options,
    correct,
    explanation: [
      p("Work done is the force multiplied by the distance moved in the direction of the force."),
      math(`W equals ${fmt(f)} times ${fmt(d)} equals ${fmt(w)} joules`, v("W"), " = ", v("F"), v("d"), ` = ${fmt(f)} × ${fmt(d)} = ${fmt(w)} J`),
    ],
  };
};

const power: Template = (rng) => {
  const minutes = rng.pick([2, 4, 5]);
  const pw = rng.pick([20, 40, 50, 75, 100, 150]);
  const seconds = minutes * 60;
  const e = pw * seconds;
  const { options, correct } = numericOptions(pw, [e / minutes, e / (seconds * 60), e * 2 / seconds], "W");
  return {
    kind: "power",
    topic: T("energy", "work-and-power"),
    stem: [p(`A motor transfers ${fmt(e)} J of energy in ${minutes} minutes.`), p("What is the power of the motor?")],
    options,
    correct,
    explanation: [
      p(`Power is energy transferred per second, so the time must be in seconds: ${minutes} minutes = ${seconds} s.`),
      math(`P equals ${fmt(e)} over ${seconds} equals ${fmt(pw)} watts`, v("P"), " = ", frac([`${fmt(e)} J`], [`${seconds} s`]), ` = ${fmt(pw)} W`),
      p(`Dividing by ${minutes} instead of ${seconds} gives ${fmt(e / minutes)} W: the minutes were not converted.`),
    ],
  };
};

const efficiency: Template = (rng) => {
  const input = rng.pick([200, 400, 500, 800, 1000, 1200]);
  const percent = rng.pick([20, 25, 30, 40, 60, 75, 80]);
  const useful = (input * percent) / 100;
  const { options, correct } = numericOptions(percent, [(input / useful) * 100, 100 - percent, percent / 10], "%");
  return {
    kind: "efficiency",
    topic: T("energy", "efficiency"),
    stem: [p(`A lamp is supplied with ${fmt(input)} J of electrical energy. It transfers ${fmt(useful)} J by light.`), p("What is the efficiency of the lamp?")],
    options,
    correct,
    explanation: [
      math(
        `efficiency equals ${fmt(useful)} over ${fmt(input)} times 100 equals ${fmt(percent)} percent`,
        "efficiency = ",
        frac(["useful energy output"], ["total energy input"]),
        ` × 100% = `,
        frac([fmt(useful)], [fmt(input)]),
        ` × 100% = ${fmt(percent)}%`,
      ),
      p(`${fmt(100 - percent)}% is the share wasted (mostly heating the surroundings), not the efficiency.`),
    ],
  };
};

/* ---------- Thermal physics ---------- */

const MATERIALS = [
  { name: "aluminium", c: 900 },
  { name: "copper", c: 390 },
  { name: "iron", c: 450 },
  { name: "lead", c: 130 },
  { name: "glass", c: 840 },
  { name: "water", c: 4200 },
];

const heating: Template = (rng) => {
  const m = rng.pick([0.5, 1, 2]);
  const t1 = rng.pick([15, 20, 25]);
  const dt = rng.pick([10, 20, 25, 40]);
  const t2 = t1 + dt;
  const c = 4200;
  const q = m * c * dt;
  const { options, correct } = numericOptions(q, [m * c * t2, c * dt, m * c * t1], "J");
  return {
    kind: "heating",
    topic: T("thermal-physics", "specific-heat-capacity"),
    stem: [
      p(`${fmt(m)} kg of water is heated from ${t1} °C to ${t2} °C.`),
      p("The specific heat capacity of water is 4200 J/(kg °C)."),
      p("How much energy is transferred to the water?"),
    ],
    options,
    correct,
    explanation: [
      p(`Use the temperature change, ${t2} − ${t1} = ${dt} °C, not the final temperature.`),
      math(`Q equals ${fmt(m)} times 4200 times ${dt} equals ${fmt(q)} joules`, "ΔE = ", v("m"), v("c"), "Δ", v("θ"), ` = ${fmt(m)} × 4200 × ${dt} = ${fmt(q)} J`),
    ],
  };
};

const materialsTable: Template = (rng) => {
  const chosen = rng.shuffle(MATERIALS.filter((m) => m.name !== "water")).slice(0, 4);
  const table: Block = {
    t: "table",
    caption: "Specific heat capacities (values for these questions)",
    head: [["material"], ["specific heat capacity / J/(kg °C)"]],
    rows: chosen.map((m) => [[m.name], [String(m.c)]]),
  };
  const lowest = chosen.reduce((a, b) => (b.c < a.c ? b : a));
  const first: Draft = {
    kind: "materials-a",
    topic: T("thermal-physics", "specific-heat-capacity"),
    stimulus: { key: "materials", blocks: [p("A student looks up the specific heat capacities of four solids."), table] },
    stem: [p("Which material needs the least energy to raise the temperature of 1 kg by 1 °C?")],
    options: chosen.map((m) => ({ content: [m.name] })),
    correct: chosen.indexOf(lowest),
    explanation: [
      p("Specific heat capacity is the energy needed to raise the temperature of 1 kg by 1 °C."),
      p(`The smallest value in the table is ${lowest.c} J/(kg °C), for ${lowest.name}.`),
    ],
  };
  const pickM = rng.pick(chosen.filter((m) => m !== lowest));
  const mass = rng.pick([2, 4, 5]);
  const rise = rng.pick([5, 10, 20]);
  const q = mass * pickM.c * rise;
  const { options, correct } = numericOptions(q, [pickM.c * rise, mass * pickM.c, mass * lowest.c * rise], "J");
  const second: Draft = {
    kind: "materials-b",
    topic: T("thermal-physics", "specific-heat-capacity"),
    stimulus: first.stimulus!,
    stem: [p(`How much energy is needed to raise the temperature of ${mass} kg of ${pickM.name} by ${rise} °C?`)],
    options,
    correct,
    explanation: [
      math(`energy equals ${mass} times ${pickM.c} times ${rise} equals ${fmt(q)} joules`, "ΔE = ", v("m"), v("c"), "Δ", v("θ"), ` = ${mass} × ${pickM.c} × ${rise} = ${fmt(q)} J`),
      p(`Read the value for ${pickM.name} from the table; ${lowest.name}'s value belongs to the previous question.`),
    ],
  };
  return [first, second];
};

/* ---------- Waves ---------- */

const waveSpeed: Template = (rng) => {
  const f = rng.pick([50, 200, 250, 400, 500, 1000]);
  const lambda = rng.pick([0.2, 0.5, 0.68, 1.2, 1.5, 2]);
  const speedValue = f * lambda;
  const { options, correct } = numericOptions(speedValue, [f / lambda, lambda / f, speedValue / 2], "m/s");
  return {
    kind: "wave-speed",
    topic: T("waves", "properties-of-waves"),
    stem: [p(`A sound wave has a frequency of ${fmt(f)} Hz and a wavelength of ${fmt(lambda)} m.`), p("What is the speed of the wave?")],
    options,
    correct,
    explanation: [math(`v equals f lambda equals ${fmt(f)} times ${fmt(lambda)} equals ${fmt(speedValue)} metres per second`, v("v"), " = ", v("f"), v("λ"), ` = ${fmt(f)} × ${fmt(lambda)} = ${fmt(speedValue)} m/s`)],
  };
};

/* ---------- Electricity ---------- */

const ohm: Template = (rng) => {
  const volts = rng.pick([3, 6, 9, 12]);
  const r = rng.pick([2, 3, 4, 6, 12].filter((x) => x !== volts));
  const i = volts / r;
  const { options, correct } = numericOptions(i, [volts * r, r / volts, i / 2], "A");
  return {
    kind: "ohm",
    topic: T("electricity", "resistance"),
    stem: [
      p("The circuit contains a battery, an ammeter and a resistor."),
      { t: "figure", fig: { kind: "circuit", supply: `${volts}.0 V`, resistors: [`${r}.0 Ω`], ammeter: true }, alt: `Series circuit: a ${volts}.0 V battery, an ammeter and a ${r}.0 Ω resistor.`, size: 0.7 },
      p("What is the reading on the ammeter?"),
    ],
    options,
    correct,
    explanation: [math(`I equals V over R equals ${volts} over ${r} equals ${fmt(i)} amperes`, v("I"), " = ", frac([v("V")], [v("R")]), " = ", frac([`${volts}.0`], [`${r}.0`]), ` = ${fmt(i)} A`)],
  };
};

const series: Template = (rng) => {
  const [r1, r2] = rng.pick([[2, 4], [3, 6], [4, 8], [5, 10], [6, 6], [1, 5]] as const);
  const volts = rng.pick([6, 12]);
  const total = r1 + r2;
  const i = volts / total;
  const parallel = (r1 * r2) / total;
  const { options, correct } = numericOptions(i, [volts / r1, volts / parallel, volts / r2], "A");
  return {
    kind: "series",
    topic: T("electricity", "circuits"),
    stem: [
      p("Two resistors are connected in series with a battery and an ammeter."),
      { t: "figure", fig: { kind: "circuit", supply: `${volts}.0 V`, resistors: [`${r1}.0 Ω`, `${r2}.0 Ω`], ammeter: true }, alt: `Series circuit: a ${volts}.0 V battery, an ammeter, and resistors of ${r1}.0 Ω and ${r2}.0 Ω one after the other.`, size: 0.75 },
      p("What is the current in the circuit?"),
    ],
    options,
    correct,
    explanation: [
      p(`Resistances in series add: ${r1} Ω + ${r2} Ω = ${total} Ω.`),
      math(`I equals ${volts} over ${total} equals ${fmt(i)} amperes`, v("I"), " = ", frac([`${volts}.0 V`], [`${total} Ω`]), ` = ${fmt(i)} A`),
      p(`Combining them as if in parallel (${fmt(parallel)} Ω) gives too large a current.`),
    ],
  };
};

const charge: Template = (rng) => {
  const i = rng.pick([0.2, 0.5, 1.5, 2, 3]);
  const minutes = rng.pick([2, 5, 10]);
  const q = i * minutes * 60;
  const { options, correct } = numericOptions(q, [i * minutes, (minutes * 60) / i, i / (minutes * 60)], "C");
  return {
    kind: "charge",
    topic: T("electricity", "current-and-charge"),
    stem: [p(`There is a current of ${fmt(i)} A in a lamp for ${minutes} minutes.`), p("How much charge passes through the lamp?")],
    options,
    correct,
    explanation: [
      p(`Change the time to seconds: ${minutes} × 60 = ${minutes * 60} s.`),
      math(`Q equals I t equals ${fmt(i)} times ${minutes * 60} equals ${fmt(q)} coulombs`, v("Q"), " = ", v("I"), v("t"), ` = ${fmt(i)} × ${minutes * 60} = ${fmt(q)} C`),
    ],
  };
};

/* ---------- Magnetism ---------- */

const transformer: Template = (rng) => {
  const vp = rng.pick([230, 240, 120]);
  const [np, ns] = rng.pick([[1000, 50], [2000, 100], [500, 25], [1200, 60], [800, 200]] as const);
  const vs = (vp * ns) / np;
  const { options, correct } = numericOptions(vs, [(vp * np) / ns, vs * 2, vs / 2], "V");
  return {
    kind: "transformer",
    topic: T("magnetism", "transformers"),
    stem: [p(`A transformer has ${np} turns on its primary coil and ${ns} turns on its secondary coil. The primary voltage is ${vp} V.`), p("What is the secondary voltage?")],
    options,
    correct,
    explanation: [
      math(
        `V s over V p equals N s over N p, so V s equals ${vp} times ${ns} over ${np} equals ${fmt(vs)} volts`,
        frac([v("V"), { sub: ["s"] }], [v("V"), { sub: ["p"] }]),
        " = ",
        frac([v("N"), { sub: ["s"] }], [v("N"), { sub: ["p"] }]),
        ` so V`,
        { sub: ["s"] },
        ` = ${vp} × `,
        frac([String(ns)], [String(np)]),
        ` = ${fmt(vs)} V`,
      ),
      p("Fewer secondary turns than primary turns means a step-down transformer, so the answer must be below the primary voltage."),
    ],
  };
};

/* ---------- Nuclear ---------- */

const halfLife: Template = (rng) => {
  const n0 = rng.pick([640, 800, 1200, 1600]);
  const halvings = rng.pick([2, 3, 4]);
  const half = rng.pick([2, 3, 5, 8]);
  const total = halvings * half;
  const end = n0 / 2 ** halvings;
  const candidates = [total, total / 2, total / 2 ** halvings, half * 2].filter((d, i, all) => d !== half && all.indexOf(d) === i);
  const { options, correct } = numericOptions(half, candidates, "hours");
  return {
    kind: "half-life",
    topic: T("nuclear-physics", "half-life"),
    stem: [p(`The count rate from a radioactive sample falls from ${n0} counts per minute to ${fmt(end)} counts per minute in ${total} hours.`), p("What is the half-life of the sample?")],
    options,
    correct,
    explanation: [
      p(`Halve repeatedly: ${[n0, ...Array.from({ length: halvings }, (_, k) => n0 / 2 ** (k + 1))].map((n) => fmt(n)).join(" → ")}. That is ${halvings} half-lives.`),
      math(`half-life equals ${total} hours over ${halvings} equals ${half} hours`, "half-life = ", frac([`${total} hours`], [String(halvings)]), ` = ${half} hours`),
    ],
  };
};

/* ---------- Concept questions (written for this prototype) ---------- */

const concept =
  (kind: string, topic: ReturnType<typeof T>, stem: Block[], correct: string, wrong: string[], explanation: string[]): Template =>
  (rng: Rng) => {
    const { options, correct: index } = textOptions(rng, correct, wrong);
    return { kind, topic, stem, options, correct: index, explanation: explanation.map((line) => p(line)) };
  };

const CONCEPTS: readonly Template[] = [
  concept("vector", T("motion", "speed-and-velocity"), [p("Which quantity is a vector?")], "velocity", ["mass", "speed", "energy"], [
    "A vector has a size and a direction. Velocity is speed in a stated direction.",
    "Mass, speed and energy have a size only, so they are scalars.",
  ]),
  (rng) => {
    const { options, correct } = fixedOptions(["1 and 2 only", "1 and 3 only", "2 and 3 only", "1, 2 and 3"], 0);
    void rng;
    return {
      kind: "evaporation",
      topic: T("thermal-physics", "kinetic-particle-model"),
      stem: [
        p("Which statements about evaporation are correct?"),
        { t: "list", numbered: true, items: [["It happens at the surface of a liquid."], ["It cools the liquid that remains."], ["It happens only at the boiling point."]] },
      ],
      options,
      correct,
      explanation: [
        p("The fastest particles escape from the surface, so evaporation happens at the surface (1)."),
        p("The particles left behind have a lower average kinetic energy, so the liquid cools (2)."),
        p("Evaporation happens at any temperature, not only at the boiling point, so 3 is wrong."),
      ],
    };
  },
  concept("em-longest", T("waves", "electromagnetic-spectrum"), [p("Which part of the electromagnetic spectrum has the longest wavelength?")], "radio waves", ["gamma rays", "ultraviolet", "visible light"], [
    "Radio waves are at the long-wavelength, low-frequency end of the electromagnetic spectrum; gamma rays are at the other end.",
  ]),
  concept("sound-vacuum", T("waves", "sound"), [p("Through which of these can sound not travel?")], "a vacuum", ["air", "water", "steel"], [
    "Sound is a vibration passed from particle to particle, so it needs a medium. A vacuum has no particles.",
  ]),
  concept("power-unit", T("energy", "work-and-power"), [p("What is the unit of power?")], "watt", ["joule", "newton", "pascal"], [
    "Power is energy transferred per second; one watt is one joule per second. The joule measures energy, the newton force and the pascal pressure.",
  ]),
  concept("ionising", T("nuclear-physics", "radioactivity"), [p("Which type of nuclear emission is the most strongly ionising?")], "alpha particles", ["beta particles", "gamma rays", "all three equally"], [
    "Alpha particles are large and doubly charged, so they ionise strongly and are stopped by a few centimetres of air or a sheet of paper.",
  ]),
  concept("nucleus", T("nuclear-physics", "atomic-model"), [p("What does the nucleus of an atom contain?")], "protons and neutrons", ["protons and electrons", "neutrons and electrons", "electrons only"], [
    "The nucleus holds the protons and neutrons; the electrons are outside it.",
  ]),
  concept("induction", T("magnetism", "electromagnetic-induction"), [p("A magnet is pushed into a coil connected to a sensitive meter. Which change gives a larger reading on the meter?")], "moving the magnet faster", ["holding the magnet still inside the coil", "using a coil with fewer turns", "using a weaker magnet"], [
    "The induced e.m.f. depends on how quickly the magnetic field through the coil changes. Moving the magnet faster changes it more quickly.",
    "A stationary magnet induces nothing; fewer turns or a weaker magnet induce less.",
  ]),
  concept("gpe", T("energy", "energy-stores"), [p("A ball is lifted from the floor onto a shelf. Which energy store of the ball increases?")], "gravitational potential", ["kinetic", "chemical", "elastic potential"], [
    "Raising an object in a gravitational field increases its gravitational potential store.",
  ]),
  concept("convection", T("thermal-physics", "thermal-transfer"), [p("In which states of matter can thermal energy be transferred by convection?")], "liquids and gases only", ["solids only", "solids and liquids only", "solids, liquids and gases"], [
    "Convection needs the material itself to flow, carrying energy with it. Particles in solids cannot flow, so convection only happens in liquids and gases.",
  ]),
  concept("orbit", T("space-physics", "the-solar-system"), [p("What keeps a planet in its orbit around the Sun?")], "the gravitational attraction of the Sun", ["the planet's magnetic field", "radiation pressure from the Sun", "the planet's spin"], [
    "The Sun's gravitational pull provides the force towards the centre that keeps the planet moving in a curved path.",
  ]),
  concept("light-year", T("space-physics", "stars-and-the-universe"), [p("What is a light-year a unit of?")], "distance", ["time", "speed", "brightness"], [
    "A light-year is the distance light travels in one year, used for distances between stars.",
  ]),
  concept("field-lines", T("magnetism", "magnetic-fields"), [p("Which statement about the magnetic field lines around a bar magnet is correct?")], "Outside the magnet, they point from the north pole to the south pole.", [
    "Outside the magnet, they point from the south pole to the north pole.",
    "They are furthest apart near the poles.",
    "They cross each other near the middle of the magnet.",
  ], [
    "Field lines show the direction a north pole would be pushed: away from a north pole and towards a south pole.",
    "They are closest together where the field is strongest, near the poles, and never cross.",
  ]),
  concept("parallel", T("electricity", "circuits"), [p("Two lamps are connected in parallel to a cell. How does the current from the cell compare with the currents in the lamps?")], "It equals the sum of the two lamp currents.", [
    "It equals the current in one lamp.",
    "It is smaller than the current in either lamp.",
    "It equals the difference between the two lamp currents.",
  ], ["At a junction the current splits, and the total is conserved: the current from the cell is the sum of the branch currents."]),
  concept("refraction", T("waves", "light"), [p("A ray of light passes from air into a glass block. What happens to the speed of the light?")], "It decreases.", ["It increases.", "It stays the same.", "It falls to zero."], [
    "Light travels more slowly in glass than in air. This change in speed is why the ray changes direction (refraction).",
  ]),
  concept("transverse", T("waves", "properties-of-waves"), [p("Which statement describes a transverse wave?")], "The vibrations are at right angles to the direction the wave transfers energy.", [
    "The vibrations are in the same direction as the wave transfers energy.",
    "The wave needs a solid to travel through.",
    "The wave transfers matter from place to place.",
  ], ["In a transverse wave, such as light or a wave on a string, the vibrations are perpendicular to the direction of energy transfer. Waves transfer energy, not matter."]),
  concept("knife", T("forces", "pressure"), [p("Why does a sharp knife cut more easily than a blunt knife pushed with the same force?")], "The force acts on a smaller area, so the pressure is greater.", [
    "The force acts on a larger area, so the pressure is greater.",
    "The sharp knife has less mass.",
    "The sharp knife has a larger force.",
  ], ["Pressure = force ÷ area. The same force on the smaller area of a sharp edge gives a much greater pressure."]),
  concept("current", T("electricity", "current-and-charge"), [p("What is electric current?")], "the rate of flow of charge", ["the energy carried by each charge", "the push that drives charge round a circuit", "the opposition to the flow of charge"], [
    "Current is the charge passing a point each second (I = Q/t). The other options describe potential difference, e.m.f. and resistance.",
  ]),
];

const TEMPLATES: readonly Template[] = [
  speed,
  acceleration,
  graphDistance,
  graphShape,
  resultant,
  momentum,
  pressure,
  kinetic,
  workDone,
  power,
  efficiency,
  heating,
  materialsTable,
  waveSpeed,
  ohm,
  series,
  charge,
  transformer,
  halfLife,
];

export function buildPhysicsPaper(paperId: string, count: number): AssembledPaper {
  return assemblePaper({ paperId, count, topicOrder: TOPIC_ORDER, templates: TEMPLATES, concepts: CONCEPTS, conceptCount: 12 });
}

