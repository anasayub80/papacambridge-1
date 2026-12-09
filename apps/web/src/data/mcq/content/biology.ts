import type { Block, CellPart, Inline } from "../model";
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
  type AssembledPaper,
  type Draft,
  type Rng,
  type Template,
} from "./kit";

/*
 * Synthetic biology MCQ templates (Phase 1B.3). Original questions written for this prototype;
 * numbers are seeded per paper and every key and explanation is computed from them.
 */

const T = (topic: string, sub: string) => tag("biology", topic, sub);

const TOPIC_ORDER = [
  "biology.cells",
  "biology.movement-in-and-out-of-cells",
  "biology.biological-molecules",
  "biology.enzymes",
  "biology.nutrition",
  "biology.transport",
  "biology.respiration-and-gas-exchange",
  "biology.coordination-and-response",
  "biology.reproduction-and-inheritance",
  "biology.ecology",
];

/* ---------- Calculations and data ---------- */

const magnification: Template = (rng) => {
  const image = rng.pick([12, 18, 24, 30, 36, 45]);
  const mag = rng.pick([100, 150, 200, 300, 400]);
  const actualMm = image / mag;
  const actualUm = actualMm * 1000;
  const { options, correct } = numericOptions(actualUm, [actualMm, image * mag, actualUm * 10], "µm");
  return {
    kind: "magnification",
    topic: T("cells", "magnification"),
    stem: [p(`A drawing of a cell is ${image} mm long. The drawing is magnified ×${mag}.`), p("What is the actual length of the cell?")],
    options,
    correct,
    explanation: [
      math(`actual size equals image size over magnification equals ${image} over ${mag} equals ${fmt(actualMm)} millimetres`, "actual size = ", frac(["image size"], ["magnification"]), " = ", frac([`${image} mm`], [String(mag)]), ` = ${fmt(actualMm)} mm`),
      p(`1 mm = 1000 µm, so ${fmt(actualMm)} mm = ${fmt(actualUm)} µm.`),
      p(`${fmt(actualMm)} µm forgets to convert millimetres to micrometres.`),
    ],
  };
};

const osmosisTable: Template = (rng) => {
  const crossover = rng.pick([0.3, 0.5]);
  const start = 2.5;
  const concentrations = [0, 0.2, 0.4, 0.6, 0.8];
  // Mass change falls steadily with concentration and crosses zero at the crossover.
  const slope = rng.pick([0.8, 1, 1.2]);
  const rows = concentrations.map((c) => {
    const end = Number((start * (1 + slope * (crossover - c) * 0.5)).toFixed(2));
    return { c, end };
  });
  const table: Block = {
    t: "table",
    caption: "Mass of potato cylinders before and after 30 minutes",
    head: [["sucrose concentration / mol/dm", { m: [{ sup: ["3"] }] }], ["mass at start / g"], ["mass at end / g"]],
    rows: rows.map((row) => [[row.c.toFixed(1)], [start.toFixed(2)], [row.end.toFixed(2)]]),
  };
  const stimulus = { key: "osmosis", blocks: [p("A student places potato cylinders of equal mass in sucrose solutions of different concentrations."), table] };
  const askRow = rng.pick(rows.filter((row) => Math.abs(row.end - start) > 0.04));
  const change = ((askRow.end - start) / start) * 100;
  const rounded = Math.round(change * 10) / 10;
  const signed = (value: number): Inline => `${value > 0 ? "+" : value < 0 ? "−" : ""}${fmt(Math.abs(value))}%`;
  const values = [rounded, -rounded, Math.round(((askRow.end - start) / askRow.end) * 1000) / 10, Math.round((askRow.end - start) * 100) / 100];
  const unique = values.filter((value, index) => values.indexOf(value) === index);
  const order = rng.shuffle(unique.map((_, index) => index)).slice(0, 4);
  const first: Draft = {
    kind: "osmosis-a",
    topic: T("movement-in-and-out-of-cells", "osmosis"),
    stimulus,
    stem: [p(`What is the percentage change in mass of the cylinder in the ${askRow.c.toFixed(1)} mol/dm³ solution?`)],
    options: order.map((index) => ({ content: [signed(unique[index]!)] })),
    correct: order.indexOf(0),
    explanation: [
      math(
        `percentage change equals ${askRow.end.toFixed(2)} minus ${start.toFixed(2)} over ${start.toFixed(2)} times 100 equals ${fmt(rounded)} percent`,
        "percentage change = ",
        frac([`${askRow.end.toFixed(2)} − ${start.toFixed(2)}`], [start.toFixed(2)]),
        ` × 100 = ${rounded > 0 ? "+" : "−"}${fmt(Math.abs(rounded))}%`,
      ),
      p("Divide by the starting mass, and keep the sign: a loss of mass is a negative change."),
    ],
  };
  const ranges = ["between 0.0 and 0.2", "between 0.2 and 0.4", "between 0.4 and 0.6", "between 0.6 and 0.8"];
  const second: Draft = {
    kind: "osmosis-b",
    topic: T("movement-in-and-out-of-cells", "osmosis"),
    stimulus,
    stem: [p("Between which concentrations (mol/dm³) is the concentration of the solution that has the same water potential as the potato cells?")],
    ...fixedOptions(ranges, crossover === 0.3 ? 1 : 2),
    explanation: [
      p("Where the potato neither gains nor loses mass, there is no net movement of water by osmosis."),
      p(`The mass increases up to ${crossover === 0.3 ? "0.2" : "0.4"} mol/dm³ and decreases from ${crossover === 0.3 ? "0.4" : "0.6"} mol/dm³, so no change happens between them.`),
    ],
  };
  return [first, second];
};

const genetics: Template = (rng) => {
  const crosses = [
    { a: "Tt", b: "Tt", short: 25, grid: "TT, Tt, Tt, tt" },
    { a: "Tt", b: "tt", short: 50, grid: "Tt, Tt, tt, tt" },
    { a: "TT", b: "tt", short: 0, grid: "Tt, Tt, Tt, Tt" },
    { a: "tt", b: "tt", short: 100, grid: "tt, tt, tt, tt" },
  ];
  const cross = rng.pick(crosses);
  const choices = [0, 25, 50, 75, 100];
  return {
    kind: "genetics",
    topic: T("reproduction-and-inheritance", "genetics"),
    stem: [
      p("In a plant, the allele for tall stems (", { b: "T" }, ") is dominant to the allele for short stems (", { b: "t" }, ")."),
      p(`A plant with genotype ${cross.a} is crossed with a plant with genotype ${cross.b}.`),
      p("What percentage of the offspring are expected to have short stems?"),
    ],
    ...fixedOptions(
      choices.map((value) => `${value}%`),
      choices.indexOf(cross.short),
    ),
    explanation: [
      p(`The possible offspring genotypes are ${cross.grid}.`),
      p(`Only tt plants are short, so ${cross.short}% are expected to have short stems.`),
    ],
  };
};

const foodChain: Template = (rng) => {
  const producer = rng.pick([12000, 20000, 24000, 30000, 50000]);
  const secondary = producer * 0.01;
  const { options, correct } = numericOptions(secondary, [producer * 0.1, producer * 0.001, producer * 0.2], "kJ");
  return {
    kind: "food-chain",
    topic: T("ecology", "food-chains-and-webs"),
    stem: [
      p("In a food chain, grass → rabbit → fox, about 10% of the energy at each level is passed to the next level."),
      p(`The grass contains ${fmt(producer)} kJ of energy. How much of this energy reaches the fox?`),
    ],
    options,
    correct,
    explanation: [
      p(`Rabbit: 10% of ${fmt(producer)} kJ = ${fmt(producer * 0.1)} kJ. Fox: 10% of ${fmt(producer * 0.1)} kJ = ${fmt(secondary)} kJ.`),
      p("Energy is lost at each step, mostly in respiration, movement and waste, so less reaches each level."),
    ],
  };
};

const heartRate: Template = (rng) => {
  const seconds = rng.pick([15, 20, 30]);
  // A whole number of beats, giving 60–96 beats per minute.
  const beats = rng.int(seconds, Math.floor((seconds * 96) / 60));
  const bpm = (beats * 60) / seconds;
  const { options, correct } = numericOptions(bpm, [beats * seconds, beats + 60, (beats * 60) / (seconds * 2)], "beats per minute");
  return {
    kind: "heart-rate",
    topic: T("transport", "the-heart"),
    stem: [p(`A student counts ${fmt(beats)} pulse beats in ${seconds} seconds.`), p("What is the student's heart rate?")],
    options,
    correct,
    explanation: [math(`heart rate equals ${fmt(beats)} times 60 over ${seconds} equals ${fmt(bpm)} beats per minute`, "heart rate = ", fmt(beats), " × ", frac(["60"], [String(seconds)]), ` = ${fmt(bpm)} beats per minute`)],
  };
};

const bubbles: Template = (rng) => {
  const minutes = rng.pick([2, 3, 4, 5]);
  const rate = rng.pick([6, 8, 12, 15, 18]);
  const count = rate * minutes;
  const { options, correct } = numericOptions(rate, [count * minutes, count - minutes, count / (minutes * 60)], "bubbles per minute");
  return {
    kind: "bubbles",
    topic: T("nutrition", "photosynthesis"),
    stem: [p(`A student counts the oxygen bubbles given off by a water plant in bright light. ${count} bubbles are released in ${minutes} minutes.`), p("What is the rate of bubble production?")],
    options,
    correct,
    explanation: [math(`rate equals ${count} over ${minutes} equals ${rate} bubbles per minute`, "rate = ", frac([`${count} bubbles`], [`${minutes} minutes`]), ` = ${rate} bubbles per minute`)],
  };
};

const PART_QUESTIONS: Record<CellPart, string> = {
  nucleus: "contains the genetic material that controls the cell",
  cytoplasm: "is where most chemical reactions of the cell take place",
  membrane: "controls which substances enter and leave the cell",
  wall: "is made of cellulose and stops the cell bursting",
  chloroplast: "absorbs light energy for photosynthesis",
  vacuole: "is filled with cell sap and keeps the cell firm",
  mitochondrion: "is where aerobic respiration releases energy",
};

const cellDiagram: Template = (rng) => {
  const plant = rng.next() < 0.6;
  const parts: CellPart[] = plant ? ["nucleus", "cytoplasm", "membrane", "wall", "chloroplast", "vacuole"] : ["nucleus", "cytoplasm", "membrane", "mitochondrion"];
  const shown = rng.shuffle(parts).slice(0, 4);
  const asked = rng.pick(shown);
  const letters = ["A", "B", "C", "D"];
  const labels = shown.map((part, index) => ({ letter: letters[index]!, part }));
  return {
    kind: "cell-diagram",
    topic: T("cells", "cell-structure"),
    stem: [
      p(`The diagram shows ${plant ? "a plant" : "an animal"} cell.`),
      {
        t: "figure",
        fig: { kind: "cell", plant, labels },
        alt: `Diagram of a ${plant ? "plant" : "animal"} cell with four structures labelled A, B, C and D by label lines.`,
        size: 0.72,
      },
      p(`Which label shows the part of the cell that ${PART_QUESTIONS[asked]}?`),
    ],
    ...fixedOptions(letters, shown.indexOf(asked)),
    explanation: [p(`Label ${letters[shown.indexOf(asked)]} points to the ${asked === "wall" ? "cell wall" : asked === "membrane" ? "cell membrane" : asked}, which ${PART_QUESTIONS[asked]}.`)],
  };
};

const enzymeGraph: Template = (rng) => {
  const optimum = rng.pick([30, 35, 40, 45]);
  const points: [number, number][] = [
    [10, 1.2],
    [optimum - 15, 4.2],
    [optimum - 5, 8.2],
    [optimum, 9.2],
    [optimum + 6, 6.6],
    [optimum + 12, 1.6],
    [Math.min(70, optimum + 18), 0.2],
  ];
  const { options, correct } = numericOptions(optimum, [optimum - 10, optimum + 10, optimum + 20], "°C");
  return {
    kind: "enzyme-graph",
    topic: T("enzymes", "temperature-and-ph"),
    stem: [
      p("The graph shows the rate of an enzyme-controlled reaction at different temperatures."),
      {
        t: "figure",
        fig: { kind: "graph", x: { label: "temperature / °C", max: 70, step: 10 }, y: { label: "rate / arbitrary units", max: 10, step: 2 }, series: [{ points, style: "smooth" }] },
        alt: `Graph of reaction rate against temperature: the rate rises to a peak at ${optimum} °C, then falls steeply to almost zero.`,
        size: 0.85,
      },
      p("What is the optimum temperature for this enzyme?"),
    ],
    options,
    correct,
    explanation: [
      p(`The optimum temperature is where the rate is highest: the peak of the graph at ${optimum} °C.`),
      p("Above the optimum the enzyme's active site changes shape (it is denatured), so the rate falls."),
    ],
  };
};

/* ---------- Concept questions (written for this prototype) ---------- */

const concept =
  (kind: string, topic: ReturnType<typeof T>, stem: string, correct: string, wrong: string[], explanation: string[]): Template =>
  (rng: Rng) => {
    const { options, correct: index } = textOptions(rng, correct, wrong);
    return { kind, topic, stem: [p(stem)], options, correct: index, explanation: explanation.map((line) => p(line)) };
  };

const CONCEPTS: readonly Template[] = [
  concept("biuret", T("biological-molecules", "food-tests"), "Which reagent is used to test a food for protein?", "biuret solution", ["iodine solution", "Benedict's solution", "ethanol"], [
    "Biuret solution turns from blue to purple when protein is present. Iodine tests for starch, Benedict's for reducing sugars and ethanol for fats.",
  ]),
  concept("iodine", T("biological-molecules", "food-tests"), "A food sample turns blue-black when iodine solution is added. What does the sample contain?", "starch", ["protein", "fat", "reducing sugar"], [
    "Iodine solution changes from orange-brown to blue-black with starch.",
  ]),
  concept("diffusion", T("movement-in-and-out-of-cells", "diffusion"), "Which statement describes diffusion?", "the net movement of particles from a region of higher concentration to a region of lower concentration", [
    "the net movement of particles from a region of lower concentration to a region of higher concentration",
    "the movement of water only, through a partially permeable membrane",
    "the movement of particles using energy from respiration",
  ], ["Diffusion is passive: particles spread down a concentration gradient because of their random movement."]),
  concept("active", T("movement-in-and-out-of-cells", "active-transport"), "Which process needs energy from respiration?", "active transport", ["diffusion", "osmosis", "evaporation"], [
    "Active transport moves particles against a concentration gradient, using carrier proteins and energy from respiration.",
  ]),
  concept("denature", T("enzymes", "how-enzymes-work"), "Why does an enzyme stop working at a high temperature?", "Its active site changes shape, so the substrate no longer fits.", [
    "The enzyme is used up in the reaction.",
    "The substrate molecules move too slowly.",
    "The enzyme turns into a different substrate.",
  ], ["High temperatures denature the enzyme: its shape, including the active site, changes permanently, so substrates can no longer bind."]),
  concept("xylem", T("transport", "transport-in-plants"), "Which tissue carries water from the roots to the leaves?", "xylem", ["phloem", "palisade mesophyll", "epidermis"], [
    "Xylem vessels carry water and mineral ions up the plant; phloem carries sugars.",
  ]),
  concept("aerobic", T("respiration-and-gas-exchange", "aerobic-respiration"), "What are the products of aerobic respiration?", "carbon dioxide and water", ["glucose and oxygen", "lactic acid only", "oxygen and water"], [
    "glucose + oxygen → carbon dioxide + water, releasing energy.",
  ]),
  concept("anaerobic", T("respiration-and-gas-exchange", "anaerobic-respiration"), "During vigorous exercise, what is produced by anaerobic respiration in human muscles?", "lactic acid", ["ethanol and carbon dioxide", "carbon dioxide and water", "glucose"], [
    "In human muscles, anaerobic respiration turns glucose into lactic acid. Ethanol and carbon dioxide are made by yeast.",
  ]),
  concept("insulin", T("coordination-and-response", "hormones"), "Which hormone lowers the concentration of glucose in the blood?", "insulin", ["adrenaline", "glucagon", "testosterone"], [
    "Insulin from the pancreas causes the liver and muscles to take up glucose and store it as glycogen.",
  ]),
  concept("reflex", T("coordination-and-response", "the-nervous-system"), "What is the order in which an impulse travels in a reflex arc?", "receptor → sensory neurone → relay neurone → motor neurone → effector", [
    "receptor → motor neurone → relay neurone → sensory neurone → effector",
    "effector → sensory neurone → relay neurone → motor neurone → receptor",
    "receptor → relay neurone → sensory neurone → motor neurone → effector",
  ], ["The stimulus is detected by a receptor; sensory, relay and motor neurones pass the impulse in turn to the effector."]),
  concept("chlorophyll", T("nutrition", "photosynthesis"), "Which substance absorbs light energy for photosynthesis?", "chlorophyll", ["starch", "glucose", "cellulose"], [
    "Chlorophyll, in chloroplasts, absorbs light energy used to make glucose from carbon dioxide and water.",
  ]),
  concept("villi", T("nutrition", "digestion"), "How do villi help absorption in the small intestine?", "They increase the surface area for absorption.", [
    "They make digestive enzymes.",
    "They push food along the intestine.",
    "They stop bacteria entering the blood.",
  ], ["Villi (and microvilli) give the small intestine a very large surface area, so digested food is absorbed quickly."]),
  concept("haemoglobin", T("transport", "blood-and-vessels"), "Which feature helps a red blood cell carry oxygen?", "It contains haemoglobin.", ["It has a large nucleus.", "It can change into a white blood cell.", "It makes antibodies."], [
    "Haemoglobin combines with oxygen in the lungs and releases it in the tissues. Red blood cells have no nucleus, leaving more room for it.",
  ]),
  concept("continuous", T("reproduction-and-inheritance", "variation"), "Which is an example of continuous variation in humans?", "height", ["blood group", "tongue rolling", "whether earlobes are attached"], [
    "Continuous variation has a range of values with no distinct groups, like height. The others fall into a few distinct categories.",
  ]),
  concept("deforestation", T("ecology", "human-impact"), "Which is a likely effect of large-scale deforestation?", "more carbon dioxide in the atmosphere", ["more oxygen in the atmosphere", "less soil erosion", "more habitats for animals"], [
    "Fewer trees take in carbon dioxide for photosynthesis, and burning or rotting wood releases it.",
  ]),
  concept("decomposers", T("ecology", "nutrient-cycles"), "Which organisms return nitrogen compounds from dead organisms to the soil?", "decomposers", ["producers", "herbivores", "carnivores"], [
    "Decomposers (bacteria and fungi) break down dead organisms and waste, releasing ammonium compounds into the soil.",
  ]),
  concept("alveoli", T("respiration-and-gas-exchange", "gas-exchange-in-humans"), "Which feature of the alveoli speeds up gas exchange?", "Their walls are one cell thick.", ["They have thick walls.", "They contain cartilage.", "They have a small total surface area."], [
    "A thin wall gives a short diffusion distance; a large surface area and a good blood supply also help.",
  ]),
  concept("pulmonary", T("transport", "the-heart"), "Which blood vessel carries blood from the heart to the lungs?", "the pulmonary artery", ["the pulmonary vein", "the aorta", "the vena cava"], [
    "The pulmonary artery carries deoxygenated blood from the right ventricle to the lungs. The pulmonary vein brings oxygenated blood back.",
  ]),
  concept("root-hair", T("cells", "specialised-cells"), "Which feature of a root hair cell helps it absorb water?", "a long extension that gives a large surface area", ["many chloroplasts", "a thick waxy layer", "a flagellum"], [
    "The long hair-like extension greatly increases the surface area for absorbing water and mineral ions.",
  ]),
  concept("pollination", T("reproduction-and-inheritance", "reproduction-in-plants"), "What is pollination?", "the transfer of pollen from an anther to a stigma", [
    "the joining of a male and a female gamete",
    "the growth of a pollen tube into the ovary",
    "the spread of seeds away from the parent plant",
  ], ["Pollination is the transfer of pollen; fertilisation, when the nuclei fuse, happens later."]),
  concept("turgid", T("movement-in-and-out-of-cells", "osmosis"), "A plant cell is placed in pure water. What happens?", "Water enters by osmosis and the cell becomes turgid.", [
    "Water leaves by osmosis and the cell becomes plasmolysed.",
    "Water enters and the cell bursts.",
    "Sucrose enters by diffusion and the cell shrinks.",
  ], ["Pure water has a higher water potential than the cell sap, so water moves in. The cell wall stops the cell bursting."]),
  concept("homeostasis", T("coordination-and-response", "homeostasis"), "What is homeostasis?", "keeping the internal conditions of the body within set limits", [
    "the response of a plant to light",
    "the removal of all waste from the body",
    "the production of hormones by glands",
  ], ["Examples include keeping body temperature and blood glucose concentration within narrow limits."]),
  concept("amino", T("biological-molecules", "proteins"), "What are proteins made of?", "amino acids", ["fatty acids and glycerol", "simple sugars", "nucleotides only"], [
    "Proteins are long chains of amino acids. Fats are made of fatty acids and glycerol; carbohydrates are made of sugars.",
  ]),
  concept("scurvy", T("nutrition", "human-diet"), "A shortage of which nutrient causes scurvy?", "vitamin C", ["vitamin D", "iron", "calcium"], [
    "Vitamin C is needed to make connective tissue; a shortage causes scurvy. Too little vitamin D or calcium affects bones; too little iron causes anaemia.",
  ]),
];

const TEMPLATES: readonly Template[] = [magnification, osmosisTable, genetics, foodChain, heartRate, bubbles, cellDiagram, enzymeGraph];

export function buildBiologyPaper(paperId: string, count: number): AssembledPaper {
  return assemblePaper({ paperId, count, topicOrder: TOPIC_ORDER, templates: TEMPLATES, concepts: CONCEPTS, conceptCount: 24 });
}
