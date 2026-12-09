import { face, frac, MS2, sub, v } from "../build";
import { LEARNING_CONTENT_VERSION, SYNTHETIC, type Flashcard, type FlashcardDeck } from "../model";

/*
 * Physics 0625 sample flashcard decks (Phase 1B.4): ORIGINAL SYNTHETIC cards drawn from the
 * sample notes, one deck per topic, each card tied to a subtopic and a note section.
 */

const SUBJECT = "caie/igcse/physics-0625";
const SYLLABUS = "sample/physics/v1";
const V = LEARNING_CONTENT_VERSION;

type CardInput = Omit<Flashcard, "id" | "version" | "topicId" | "subtopicId"> & { readonly key: string };

function deck(topic: string, title: string, cards: readonly (CardInput & { readonly sub: string })[]): FlashcardDeck {
  const topicId = `physics.${topic}`;
  return {
    id: `deck:${SUBJECT}:${topicId}`,
    version: V,
    subjectKey: SUBJECT,
    syllabusVersion: SYLLABUS,
    topicId,
    title,
    editorial: SYNTHETIC,
    cards: cards.map(({ key, sub: subtopic, ...card }) => ({ ...card, id: `fc:${topicId}:${key}`, version: V, topicId, subtopicId: `${topicId}.${subtopic}` })),
  };
}

export const PHYSICS_DECKS: readonly FlashcardDeck[] = [
  deck("motion", "Motion", [
    { key: "speed", sub: "speed-and-velocity", kind: "definition", noteSection: "speed-and-velocity", front: face("Define speed."), back: face("The distance travelled per unit time.") },
    { key: "velocity", sub: "speed-and-velocity", kind: "definition", noteSection: "speed-and-velocity", front: face("Define velocity."), back: face("Speed in a given direction. It is a vector quantity.") },
    {
      key: "speed-eq",
      sub: "speed-and-velocity",
      kind: "formula",
      noteSection: "speed-and-velocity",
      front: face("What is the equation for speed?"),
      back: face("speed = distance ÷ time", { math: { c: [v("v"), " = ", frac([v("s")], [v("t")])], speak: "v equals s over t" } }),
    },
    { key: "average", sub: "speed-and-velocity", kind: "qa", noteSection: "speed-and-velocity", front: face("How do you find the average speed of a whole journey?"), back: face("Total distance ÷ total time.") },
    { key: "acceleration", sub: "acceleration", kind: "definition", noteSection: "acceleration", front: face("Define acceleration."), back: face("The change in velocity per unit time.") },
    {
      key: "acc-eq",
      sub: "acceleration",
      kind: "formula",
      noteSection: "acceleration",
      front: face("Write the equation for acceleration, with its unit."),
      back: face([{ m: [v("a"), " = Δ", v("v"), " ÷ Δ", v("t")] }, ", measured in ", { m: MS2 }], {
        math: { c: [v("a"), " = ", frac(["Δ", v("v")], ["Δ", v("t")])], speak: "a equals change in v over change in t" },
      }),
    },
    { key: "deceleration", sub: "acceleration", kind: "fact", noteSection: "acceleration", front: face("What is a deceleration?"), back: face("A negative acceleration: the object is slowing down.") },
    { key: "dt-gradient", sub: "motion-graphs", kind: "qa", noteSection: "motion-graphs", front: face("What does the gradient of a distance–time graph show?"), back: face("The speed.") },
    { key: "vt-gradient", sub: "motion-graphs", kind: "qa", noteSection: "motion-graphs", front: face("What does the gradient of a speed–time graph show?"), back: face("The acceleration.") },
    { key: "vt-area", sub: "motion-graphs", kind: "qa", noteSection: "motion-graphs", front: face("What does the area under a speed–time graph show?"), back: face("The distance travelled.") },
    {
      key: "graph-flat",
      sub: "motion-graphs",
      kind: "diagram",
      noteSection: "motion-graphs",
      front: face("This is a speed–time graph. What is the object doing?", {
        figure: {
          fig: { kind: "graph", x: { label: "time / s", max: 10, step: 2 }, y: { label: "speed / (m/s)", max: 10, step: 2 }, series: [{ points: [[0, 6], [10, 6]] }] },
          alt: "Speed–time graph with a horizontal line at 6 m/s from 0 to 10 s.",
        },
      }),
      back: face("Moving at a constant speed of 6 m/s: the line is flat, so there is no acceleration."),
    },
  ]),
  deck("thermal-physics", "Thermal physics", [
    { key: "solid", sub: "kinetic-particle-model", kind: "qa", noteSection: "kinetic-particle-model", front: face("How do the particles in a solid move?"), back: face("They vibrate about fixed positions in a regular pattern.") },
    { key: "gas", sub: "kinetic-particle-model", kind: "qa", noteSection: "kinetic-particle-model", front: face("Describe the particles in a gas."), back: face("Far apart, randomly arranged, moving quickly in all directions.") },
    { key: "temperature", sub: "kinetic-particle-model", kind: "definition", noteSection: "kinetic-particle-model", front: face("What does temperature measure, in terms of particles?"), back: face("The average kinetic energy of the particles.") },
    {
      key: "boyle",
      sub: "kinetic-particle-model",
      kind: "formula",
      noteSection: "kinetic-particle-model",
      front: face("For a fixed mass of gas at constant temperature, how are pressure and volume related?"),
      back: face("They are inversely proportional.", {
        math: { c: [v("p"), sub("1"), v("V"), sub("1"), " = ", v("p"), sub("2"), v("V"), sub("2")], speak: "p one V one equals p two V two" },
      }),
    },
    { key: "brownian", sub: "kinetic-particle-model", kind: "fact", noteSection: "kinetic-particle-model", front: face("Why do smoke particles jitter about under a microscope?"), back: face("They are hit at random by fast-moving air molecules too small to see.") },
    { key: "shc", sub: "specific-heat-capacity", kind: "definition", noteSection: "specific-heat-capacity", front: face("Define specific heat capacity."), back: face("The energy needed per unit mass to raise the temperature by one degree.") },
    {
      key: "shc-eq",
      sub: "specific-heat-capacity",
      kind: "formula",
      noteSection: "specific-heat-capacity",
      front: face("Write the equation linking energy, mass, specific heat capacity and temperature change."),
      back: face("Unit of c: J/(kg °C)", { math: { c: ["Δ", v("E"), " = ", v("m"), v("c"), "Δ", v("θ")], speak: "change in E equals m c change in theta" } }),
    },
    { key: "conduction", sub: "thermal-transfer", kind: "qa", noteSection: "thermal-transfer", front: face("Why are metals good thermal conductors?"), back: face("As well as vibrating particles, free electrons carry energy through the metal.") },
    { key: "convection", sub: "thermal-transfer", kind: "qa", noteSection: "thermal-transfer", front: face("Why does warm air rise?"), back: face("It expands, so it is less dense than the cooler air around it.") },
    { key: "radiation", sub: "thermal-transfer", kind: "fact", noteSection: "thermal-transfer", front: face("Which thermal transfer can cross a vacuum?"), back: face("Radiation (infrared): it needs no medium.") },
  ]),
];
