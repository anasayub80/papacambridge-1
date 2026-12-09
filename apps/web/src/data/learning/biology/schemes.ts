import { b, frac, line, p, step, worked } from "../build";
import { LEARNING_CONTENT_VERSION, type QuestionScheme } from "../model";

/*
 * Mark schemes, worked solutions and common mistakes for the Biology sample topical questions
 * (Phase 1B.4). Written for these ORIGINAL SYNTHETIC questions only: not any board's marking rules.
 * Loaded on demand when a student reviews an answer.
 */

const V = LEARNING_CONTENT_VERSION;

export const BIOLOGY_SCHEMES: readonly QuestionScheme[] = [
  {
    questionId: "tq:biology.cells:01",
    version: V,
    parts: [
      { partId: "a-i", max: 1, points: [{ id: "ai1", marks: 1, c: ["chloroplast"] }], answer: ["chloroplast"] },
      { partId: "a-ii", max: 1, points: [{ id: "aii1", marks: 1, c: ["cell wall"], reject: [["cell membrane"]] }], answer: ["cell wall"] },
      {
        partId: "b",
        max: 1,
        points: [{ id: "b1", marks: 1, c: ["Contains the genetic material (DNA) and controls the cell's activities."], accept: [["controls what the cell does"], ["contains chromosomes"]] }],
      },
      {
        partId: "c",
        max: 1,
        points: [{ id: "c1", marks: 1, c: ["Any one of: chloroplast, cell wall, large permanent vacuole."], accept: [["A, C or D"]], reject: [["mitochondria"], ["nucleus"]] }],
      },
    ],
    explanation: [p("A leaf cell is a plant cell: it has everything an animal cell has, plus a cellulose cell wall, chloroplasts and a large permanent vacuole.")],
    worked: [],
    mistakes: [["Naming the cell membrane for C: the outer, thicker layer is the cell wall."], ["Giving “mitochondria” for (c): both plant and animal cells have them."]],
    hint: ["Three structures appear only in plant cells. Which of them are labelled?"],
  },
  {
    questionId: "tq:biology.cells:02",
    version: V,
    parts: [
      {
        partId: "a",
        max: 2,
        points: [
          { id: "a1", marks: 1, c: ["It has a long extension (root hair)."] },
          { id: "a2", marks: 1, c: ["This gives a large surface area for water to enter (by osmosis)."], accept: [["increases the surface area for absorption"]] },
        ],
      },
    ],
    explanation: [p("The feature (a long hair) earns one mark; linking it to its effect (a large surface area for absorption) earns the second.")],
    worked: [],
    mistakes: [["Saying the cell has chloroplasts: root hair cells are underground and have none."], ["Naming the feature without saying how it helps."]],
  },
  {
    questionId: "tq:biology.cells:03",
    version: V,
    parts: [
      {
        partId: "a",
        max: 2,
        points: [
          { id: "a1", marks: 1, c: ["magnification = image size ÷ actual size, or 36 ÷ 0.060"] },
          { id: "a2", marks: 1, c: ["×600"], accept: [["600"]] },
        ],
        answer: ["×600"],
      },
      { partId: "b", max: 1, points: [{ id: "b1", marks: 1, c: ["60 µm"] }], answer: ["60 µm"] },
    ],
    explanation: [p("Both sizes are already in millimetres, so they can be divided directly. Multiplying millimetres by 1000 gives micrometres.")],
    worked: [
      worked(
        "Worked solution",
        ["Magnification of a 36 mm drawing of a 0.060 mm cell."],
        [
          step("Write the equation", line("magnification equals image size over actual size", "magnification = ", frac(["image size"], ["actual size"]))),
          step("Substitute (both in mm)", line("magnification equals 36 over 0.060, which is 600", "magnification = ", frac(["36"], ["0.060"]), " = 600")),
          step("(b) Convert to micrometres", line("0.060 times 1000 equals 60 micrometres", "0.060 × 1000 = 60 µm")),
        ],
        ["Magnification = ", b("×600"), "; width = ", b("60 µm")],
      ),
    ],
    mistakes: [["Dividing the actual size by the image size."], ["Giving the magnification a unit such as mm."]],
    hint: ["Check both sizes are in the same unit before dividing."],
  },
  {
    questionId: "tq:biology.cells:04",
    version: V,
    parts: [
      {
        partId: "a",
        max: 4,
        anyOf: 4,
        points: [
          { id: "a1", marks: 1, c: ["Cells are the basic units, e.g. muscle cells."] },
          { id: "a2", marks: 1, c: ["A tissue is a group of similar cells working together, e.g. muscle tissue."] },
          { id: "a3", marks: 1, c: ["An organ is a group of tissues working together, e.g. the heart."] },
          { id: "a4", marks: 1, c: ["An organ system is a group of organs working together, e.g. the circulatory system."] },
          { id: "a5", marks: 1, c: ["Organ systems together make up the organism."] },
        ],
      },
    ],
    explanation: [p("Each level is built from the one below. Naming the level, saying what it is made of and giving the example from the question all earn credit.")],
    worked: [],
    mistakes: [["Listing the levels without saying what each is made of."], ["Calling the heart a tissue: it is an organ made of several tissues."]],
  },
  {
    questionId: "tq:biology.movement-in-and-out-of-cells:01",
    version: V,
    parts: [
      {
        partId: "a",
        max: 2,
        points: [
          { id: "a1", marks: 1, c: ["(2.45 − 2.50) ÷ 2.50 × 100"] },
          { id: "a2", marks: 1, c: ["−2.0 %"], accept: [["−2 %"]], reject: [["2.0 % without the minus sign"]] },
        ],
        answer: ["−2.0 %"],
      },
      {
        partId: "b",
        max: 3,
        points: [
          { id: "b1", marks: 1, c: ["Water entered the potato cells by osmosis."] },
          { id: "b2", marks: 1, c: ["From a higher water potential (distilled water) to a lower water potential (inside the cells)."], accept: [["from a dilute solution to a more concentrated solution"]] },
          { id: "b3", marks: 1, c: ["Through the partially permeable cell membranes."] },
        ],
      },
    ],
    explanation: [p("A loss of mass gives a negative percentage. Distilled water has the highest water potential, so water moves into the cells.")],
    worked: [
      worked(
        "Worked solution",
        ["Percentage change in mass in 0.4 mol/dm³ sucrose."],
        [
          step("Change in mass", line("2.45 minus 2.50 equals minus 0.05 grams", "2.45 − 2.50 = −0.05 g")),
          step("Divide by the start mass", line("minus 0.05 over 2.50 equals minus 0.02", frac(["−0.05"], ["2.50"]), " = −0.02")),
          step("Convert to a percentage", line("minus 0.02 times 100 equals minus 2.0 percent", "−0.02 × 100 = −2.0 %")),
        ],
        ["Change in mass = ", b("−2.0 %")],
      ),
    ],
    mistakes: [["Dividing by the end mass instead of the start mass."], ["Saying sucrose moved into or out of the potato."]],
    hint: ["Percentage change = change ÷ start value × 100."],
  },
  {
    questionId: "tq:biology.movement-in-and-out-of-cells:02",
    version: V,
    parts: [
      {
        partId: "a",
        max: 1,
        points: [{ id: "a1", marks: 1, c: ["About 0.35 mol/dm³ (where the change in mass is zero)."], accept: [["any value from 0.3 to 0.4 mol/dm³"]] }],
        answer: ["about 0.35 mol/dm³"],
      },
      {
        partId: "b",
        max: 1,
        points: [{ id: "b1", marks: 1, c: ["Any one of: temperature, time in the solution, size or surface area of the cylinders, volume of solution, type of potato."] }],
      },
    ],
    explanation: [p("The change in mass is +6.0 % at 0.2 and −2.0 % at 0.4 mol/dm³, so it crosses zero about three-quarters of the way between them, near 0.35 mol/dm³.")],
    worked: [],
    mistakes: [["Choosing a concentration where the mass changed the most, rather than where it didn't change."]],
  },
  {
    questionId: "tq:biology.movement-in-and-out-of-cells:03",
    version: V,
    parts: [
      {
        partId: "a",
        max: 2,
        points: [
          { id: "a1", marks: 1, c: ["The net movement of particles from a region of higher concentration to a region of lower concentration."], accept: [["down a concentration gradient"]] },
          { id: "a2", marks: 1, c: ["As a result of their random movement."] },
        ],
      },
    ],
    explanation: [p("A complete definition says which way the particles move overall and why: their own random movement, with no energy from respiration.")],
    worked: [],
    mistakes: [["Missing out “net”: particles move both ways, but more move down the gradient."], ["Mentioning a membrane: diffusion doesn't need one."]],
  },
  {
    questionId: "tq:biology.movement-in-and-out-of-cells:04",
    version: V,
    parts: [
      {
        partId: "a",
        max: 4,
        points: [
          { id: "a1", marks: 1, c: ["The concentration of nitrate ions is higher inside the root hair cell than in the soil."] },
          { id: "a2", marks: 1, c: ["So the ions must move against the concentration gradient (diffusion can't take them in)."] },
          { id: "a3", marks: 1, c: ["Carrier proteins in the cell membrane move the ions."] },
          { id: "a4", marks: 1, c: ["Using energy from respiration (released in mitochondria)."], reject: [["energy is made"]] },
        ],
      },
    ],
    explanation: [p("Two marks explain why (the gradient runs the wrong way for diffusion) and two describe how (carrier proteins, energy from respiration).")],
    worked: [],
    mistakes: [["Saying energy is “made” or “produced”: respiration releases energy."], ["Describing osmosis: ions, not water, are being moved."]],
    hint: ["Compare the concentration inside the cell with the soil."],
  },
];
