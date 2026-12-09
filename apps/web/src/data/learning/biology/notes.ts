import { b, callout, def, figure, frac, line, m, math, p, step, table, ul, worked } from "../build";
import { LEARNING_CONTENT_VERSION, SYNTHETIC, type RevisionNote } from "../model";

/*
 * Biology 0610 sample revision notes (Phase 1B.4). ORIGINAL SYNTHETIC CONTENT written for the
 * prototype: accurate school biology, but not reviewed by an examiner or teacher and not claimed
 * to match any board's syllabus wording. Topic and subtopic ids come from the sample topic list.
 */

const SUBJECT = "caie/igcse/biology-0610";
const SYLLABUS = "sample/biology/v1";

const cells: RevisionNote = {
  id: `note:${SUBJECT}:biology.cells`,
  version: LEARNING_CONTENT_VERSION,
  subjectKey: SUBJECT,
  syllabusVersion: SYLLABUS,
  topicId: "biology.cells",
  title: "Cells",
  intro: ["What cells are made of, how some are specialised for a job, and how to work out their real size from a drawing."],
  objectives: [
    ["Name the structures in plant and animal cells and state what each does."],
    ["Explain how specialised cells are adapted to their function."],
    ["Calculate magnification and convert between millimetres and micrometres."],
  ],
  sections: [
    {
      id: "cell-structure",
      subtopicId: "biology.cells.cell-structure",
      title: "Cell structure",
      minutes: 5,
      blocks: [
        figure(
          {
            kind: "cell",
            plant: true,
            labels: [
              { letter: "A", part: "chloroplast" },
              { letter: "B", part: "nucleus" },
              { letter: "C", part: "wall" },
              { letter: "D", part: "vacuole" },
            ],
          },
          "Diagram of a plant cell with four labels: A points to a small oval chloroplast, B to the round nucleus, C to the outer cell wall and D to the large central vacuole.",
          "A plant cell. A: chloroplast, B: nucleus, C: cell wall, D: vacuole.",
          0.8,
        ),
        table(
          ["Structure", "Function", "Animal cell", "Plant cell"],
          [
            ["Nucleus", "contains the genetic material (DNA) and controls the cell's activities", "yes", "yes"],
            ["Cytoplasm", "where most chemical reactions take place", "yes", "yes"],
            ["Cell membrane", "controls what enters and leaves the cell", "yes", "yes"],
            ["Mitochondria", "where aerobic respiration releases energy", "yes", "yes"],
            ["Ribosomes", "where proteins are made", "yes", "yes"],
            ["Cell wall", "made of cellulose; supports the cell and keeps its shape", "no", "yes"],
            ["Chloroplasts", "absorb light for photosynthesis", "no", "yes"],
            ["Large permanent vacuole", "contains cell sap; keeps the cell firm", "no", "yes"],
          ],
          "Cell structures and where they are found",
        ),
        callout("mistake", "Common mistake", p("Plant cells have mitochondria as well as chloroplasts: they respire all the time, not only in the dark.")),
        callout(
          "fact",
          "Bacterial cells",
          p("Bacteria have no nucleus. Their DNA is a single circular chromosome, often with small extra rings of DNA called plasmids, inside a cell wall and cell membrane."),
        ),
      ],
    },
    {
      id: "specialised-cells",
      subtopicId: "biology.cells.specialised-cells",
      title: "Specialised cells",
      minutes: 5,
      blocks: [
        p("In a multicellular organism, cells are specialised: their shape and contents suit one job."),
        table(
          ["Cell", "Feature", "Function"],
          [
            ["Root hair cell", "long extension that gives a large surface area", "absorbs water and mineral ions"],
            ["Palisade mesophyll cell", "many chloroplasts", "photosynthesis"],
            ["Red blood cell", "haemoglobin, no nucleus, biconcave shape", "carries oxygen"],
            ["Ciliated cell", "cilia on its surface", "moves mucus along the airways"],
            ["Neurone", "long fibres", "carries electrical impulses"],
          ],
          "Some specialised cells",
        ),
        def("Tissue", "A group of cells with similar structures, working together to perform a shared function."),
        def("Organ", "A structure made of a group of tissues, working together to perform specific functions."),
        def("Organ system", "A group of organs with related functions, working together."),
        ul(
          [b("Cell"), ": a muscle cell"],
          [b("Tissue"), ": muscle tissue"],
          [b("Organ"), ": the heart"],
          [b("Organ system"), ": the circulatory system"],
          [b("Organism"), ": a human"],
        ),
        callout("tip", "Exam technique", p("Link each feature to its function with “so that” or “which means”: a root hair is long, so it has a large surface area for absorbing water.")),
      ],
    },
    {
      id: "magnification",
      subtopicId: "biology.cells.magnification",
      title: "Magnification",
      minutes: 5,
      blocks: [
        math("magnification equals image size over actual size", "magnification = ", frac(["image size"], ["actual size"])),
        p("Both sizes must be in the same unit before you divide. Magnification has no unit: write it as ", b("×400"), ", for example."),
        table(
          ["From", "To", "Do this"],
          [
            ["millimetres (mm)", "micrometres (µm)", "× 1000"],
            ["micrometres (µm)", "millimetres (mm)", "÷ 1000"],
          ],
          "Converting units (1 mm = 1000 µm)",
        ),
        worked(
          "Worked example: actual size",
          ["A drawing of a cell is 60 mm long. The drawing is magnified ×400. Calculate the actual length of the cell in micrometres."],
          [
            step("Rearrange the equation", line("actual size equals image size over magnification", "actual size = ", frac(["image size"], ["magnification"]))),
            step("Substitute", line("actual size equals 60 millimetres over 400, which is 0.15 millimetres", "actual size = ", frac(["60 mm"], ["400"]), " = 0.15 mm")),
            step("Convert to micrometres", line("0.15 times 1000 equals 150 micrometres", "0.15 × 1000 = 150 µm")),
          ],
          ["Actual length = ", b("150 µm")],
        ),
        callout("mistake", "Common mistake", p("Dividing a size in millimetres by one in micrometres. Convert first, then divide.")),
      ],
    },
  ],
  summary: [
    ["Animal and plant cells share a nucleus, cytoplasm, cell membrane, mitochondria and ribosomes."],
    ["Only plant cells have a cellulose cell wall, chloroplasts and a large permanent vacuole."],
    ["Specialised cells have features that suit their function; cells → tissues → organs → organ systems."],
    [m("magnification = ", frac(["image size"], ["actual size"])), " with both sizes in the same unit."],
  ],
  related: [
    { topicId: "biology.movement-in-and-out-of-cells", why: "How substances cross the cell membrane" },
    { topicId: "biology.nutrition", why: "Chloroplasts and photosynthesis" },
  ],
  video: null,
  editorial: SYNTHETIC,
};

const movement: RevisionNote = {
  id: `note:${SUBJECT}:biology.movement-in-and-out-of-cells`,
  version: LEARNING_CONTENT_VERSION,
  subjectKey: SUBJECT,
  syllabusVersion: SYLLABUS,
  topicId: "biology.movement-in-and-out-of-cells",
  title: "Movement in and out of cells",
  intro: ["Three ways substances cross cell membranes: two need no energy from the cell, one does."],
  objectives: [
    ["Define diffusion and describe the factors that affect its rate."],
    ["Define osmosis and explain its effects on plant and animal cells."],
    ["Explain why active transport needs energy from respiration."],
  ],
  sections: [
    {
      id: "diffusion",
      subtopicId: "biology.movement-in-and-out-of-cells.diffusion",
      title: "Diffusion",
      minutes: 4,
      blocks: [
        def(
          "Diffusion",
          "The net movement of particles from a region of their higher concentration to a region of their lower concentration, down a concentration gradient, as a result of their random movement.",
        ),
        p("Diffusion is passive: the energy comes from the kinetic energy of the moving particles, not from respiration."),
        table(
          ["Factor", "Faster diffusion when…"],
          [
            ["Concentration gradient", "the difference in concentration is larger"],
            ["Temperature", "it is warmer, so particles move faster"],
            ["Surface area", "there is more surface for particles to cross"],
            ["Distance", "the distance to travel is shorter"],
          ],
          "Factors that affect the rate of diffusion",
        ),
        callout(
          "fact",
          "Examples",
          p("Oxygen diffuses from the air in the alveoli into the blood. Carbon dioxide diffuses into a leaf through its stomata."),
        ),
      ],
    },
    {
      id: "osmosis",
      subtopicId: "biology.movement-in-and-out-of-cells.osmosis",
      title: "Osmosis",
      minutes: 6,
      blocks: [
        def(
          "Osmosis",
          "The net movement of water molecules from a region of higher water potential (a dilute solution) to a region of lower water potential (a concentrated solution), through a partially permeable membrane.",
        ),
        table(
          ["Placed in…", "Plant cell", "Animal cell"],
          [
            ["Pure water", "gains water and becomes turgid; the wall stops it bursting", "gains water and may burst"],
            ["A concentrated solution", "loses water and becomes flaccid, then plasmolysed", "loses water and shrinks"],
          ],
          "Effects of osmosis on cells",
        ),
        callout(
          "key",
          "Why turgor matters",
          p("Turgid cells press against each other and keep stems and leaves firm. A plant that loses too much water wilts."),
        ),
        p("A classic investigation puts cylinders of potato of equal mass into sucrose solutions of different concentrations and records the change in mass:"),
        table(
          ["Sucrose / (mol/dm³)", "Start mass / g", "End mass / g", "Change / %"],
          [
            ["0.0", "2.50", "2.80", "+12.0"],
            ["0.2", "2.50", "2.65", "+6.0"],
            ["0.4", "2.50", "2.45", "−2.0"],
            ["0.6", "2.50", "2.30", "−8.0"],
          ],
          "Sample results (synthetic data)",
        ),
        p("Where the change in mass is zero, the solution has the same water potential as the potato cells, so there is no net movement of water."),
        callout("mistake", "Common mistake", p("Saying that the sugar moves. In osmosis only water crosses the partially permeable membrane.")),
      ],
    },
    {
      id: "active-transport",
      subtopicId: "biology.movement-in-and-out-of-cells.active-transport",
      title: "Active transport",
      minutes: 4,
      blocks: [
        def(
          "Active transport",
          "The movement of particles through a cell membrane from a region of lower concentration to a region of higher concentration, against a concentration gradient, using energy from respiration.",
        ),
        p("Carrier proteins in the membrane move the particles. Cells that do a lot of active transport have many mitochondria."),
        callout(
          "fact",
          "Example",
          p("Root hair cells take in mineral ions such as nitrate from the soil, even though the concentration inside the cell is already higher."),
        ),
        table(
          ["", "Diffusion", "Osmosis", "Active transport"],
          [
            ["What moves", "any particles", "water only", "particles such as ions"],
            ["Direction", "down a gradient", "higher to lower water potential", "against a gradient"],
            ["Energy from respiration", "no", "no", "yes"],
            ["Membrane needed", "no", "partially permeable", "yes, with carrier proteins"],
          ],
          "Comparing the three processes",
        ),
        callout("tip", "Exam technique", p("If a question says the concentration is higher inside the cell, the answer is almost always active transport.")),
      ],
    },
  ],
  summary: [
    ["Diffusion: net movement down a concentration gradient, by random movement; no energy from respiration."],
    ["Osmosis: water moves from higher to lower water potential through a partially permeable membrane."],
    ["Active transport: against a gradient, using carrier proteins and energy from respiration."],
  ],
  related: [
    { topicId: "biology.cells", why: "The cell membrane and specialised cells" },
    { topicId: "biology.transport", why: "Water uptake and transport in plants" },
  ],
  video: null,
  editorial: SYNTHETIC,
};

export const BIOLOGY_NOTES: readonly RevisionNote[] = [cells, movement];
