import { face, frac } from "../build";
import { LEARNING_CONTENT_VERSION, SYNTHETIC, type Flashcard, type FlashcardDeck } from "../model";

/*
 * Biology 0610 sample flashcard decks (Phase 1B.4): ORIGINAL SYNTHETIC cards drawn from the
 * sample notes, one deck per topic, each card tied to a subtopic and a note section.
 */

const SUBJECT = "caie/igcse/biology-0610";
const SYLLABUS = "sample/biology/v1";
const V = LEARNING_CONTENT_VERSION;

type CardInput = Omit<Flashcard, "id" | "version" | "topicId" | "subtopicId"> & { readonly key: string; readonly sub: string };

function deck(topic: string, title: string, cards: readonly CardInput[]): FlashcardDeck {
  const topicId = `biology.${topic}`;
  return {
    id: `deck:${SUBJECT}:${topicId}`,
    version: V,
    subjectKey: SUBJECT,
    syllabusVersion: SYLLABUS,
    topicId,
    title,
    editorial: SYNTHETIC,
    cards: cards.map(({ key, sub, ...card }) => ({ ...card, id: `fc:${topicId}:${key}`, version: V, topicId, subtopicId: `${topicId}.${sub}` })),
  };
}

const CELL = {
  kind: "cell" as const,
  plant: true,
  labels: [{ letter: "X", part: "chloroplast" as const }],
};

export const BIOLOGY_DECKS: readonly FlashcardDeck[] = [
  deck("cells", "Cells", [
    { key: "nucleus", sub: "cell-structure", kind: "qa", noteSection: "cell-structure", front: face("What is the function of the nucleus?"), back: face("It contains the genetic material (DNA) and controls the cell's activities.") },
    { key: "membrane", sub: "cell-structure", kind: "qa", noteSection: "cell-structure", front: face("What does the cell membrane do?"), back: face("Controls what enters and leaves the cell.") },
    { key: "mitochondria", sub: "cell-structure", kind: "qa", noteSection: "cell-structure", front: face("What happens in mitochondria?"), back: face("Aerobic respiration, which releases energy.") },
    { key: "ribosomes", sub: "cell-structure", kind: "qa", noteSection: "cell-structure", front: face("What are ribosomes for?"), back: face("Making proteins.") },
    { key: "plant-only", sub: "cell-structure", kind: "fact", noteSection: "cell-structure", front: face("Which three structures are found in plant cells but not animal cells?"), back: face("A cellulose cell wall, chloroplasts and a large permanent vacuole.") },
    {
      key: "identify-x",
      sub: "cell-structure",
      kind: "diagram",
      noteSection: "cell-structure",
      front: face("Name the structure labelled X.", { figure: { fig: CELL, alt: "Plant cell diagram with one label, X, pointing to a small oval structure in the cytoplasm." } }),
      back: face("A chloroplast: it absorbs light for photosynthesis."),
    },
    { key: "tissue", sub: "specialised-cells", kind: "definition", noteSection: "specialised-cells", front: face("Define a tissue."), back: face("A group of cells with similar structures working together to perform a shared function.") },
    { key: "root-hair", sub: "specialised-cells", kind: "qa", noteSection: "specialised-cells", front: face("How is a root hair cell adapted to absorb water?"), back: face("A long extension gives a large surface area for absorption.") },
    {
      key: "magnification",
      sub: "magnification",
      kind: "formula",
      noteSection: "magnification",
      front: face("Write the equation for magnification."),
      back: face("Both sizes in the same unit; magnification has no unit.", { math: { c: ["magnification = ", frac(["image size"], ["actual size"])], speak: "magnification equals image size over actual size" } }),
    },
    { key: "mm-um", sub: "magnification", kind: "fact", noteSection: "magnification", front: face("How many micrometres are in one millimetre?"), back: face("1000 µm.") },
  ]),
  deck("movement-in-and-out-of-cells", "Movement in and out of cells", [
    {
      key: "diffusion",
      sub: "diffusion",
      kind: "definition",
      noteSection: "diffusion",
      front: face("Define diffusion."),
      back: face("The net movement of particles from a region of higher concentration to a region of lower concentration, as a result of their random movement."),
    },
    { key: "factors", sub: "diffusion", kind: "qa", noteSection: "diffusion", front: face("Name four factors that affect the rate of diffusion."), back: face("Concentration gradient, temperature, surface area and distance.") },
    {
      key: "osmosis",
      sub: "osmosis",
      kind: "definition",
      noteSection: "osmosis",
      front: face("Define osmosis."),
      back: face("The net movement of water molecules from a region of higher water potential to a region of lower water potential, through a partially permeable membrane."),
    },
    { key: "turgid", sub: "osmosis", kind: "qa", noteSection: "osmosis", front: face("What happens to a plant cell in pure water?"), back: face("It takes in water by osmosis and becomes turgid; the cell wall stops it bursting.") },
    { key: "plasmolysed", sub: "osmosis", kind: "qa", noteSection: "osmosis", front: face("What happens to a plant cell in a concentrated sugar solution?"), back: face("It loses water by osmosis, becomes flaccid and then plasmolysed.") },
    { key: "animal-water", sub: "osmosis", kind: "qa", noteSection: "osmosis", front: face("Why might a red blood cell burst in pure water?"), back: face("Water enters by osmosis and it has no cell wall to resist the pressure.") },
    { key: "ppm", sub: "osmosis", kind: "definition", noteSection: "osmosis", front: face("What is a partially permeable membrane?"), back: face("A membrane that lets small molecules such as water through but not larger ones such as sucrose.") },
    {
      key: "active",
      sub: "active-transport",
      kind: "definition",
      noteSection: "active-transport",
      front: face("Define active transport."),
      back: face("Movement of particles through a membrane against a concentration gradient, using energy from respiration."),
    },
    { key: "carriers", sub: "active-transport", kind: "qa", noteSection: "active-transport", front: face("What in the membrane carries out active transport?"), back: face("Carrier proteins.") },
    { key: "nitrate", sub: "active-transport", kind: "fact", noteSection: "active-transport", front: face("Give an example of active transport in plants."), back: face("Root hair cells taking in nitrate ions from the soil.") },
  ]),
];
