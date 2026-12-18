import { face, frac, m, sqrt, sub, sup, v } from "../build";
import type { FlashcardDeck } from "../model";
import { demoDeck, type DemoCard } from "./deck";

/*
 * Demo flashcards: Mathematics 4024 (O Level). ORIGINAL SYNTHETIC cards for reviewing the
 * flashcards feature, on the shared sample topic tree; not any exam board's content, not reviewed
 * by a teacher or examiner, and not endorsed by anyone.
 */

const SUBJECT = "caie/o-level/mathematics-syllabus-d-4024";
const deck = (topic: string, title: string, cards: readonly DemoCard[]) => demoDeck(SUBJECT, "maths", topic, title, cards);

const x = v("x");
const y = v("y");
const n = v("n");
/** A point with subscripted coordinates, "(x₁, y₁)". */
const point = (i: string) => m("(", x, sub(i), ", ", y, sub(i), ")");

export function maths4024Decks(): FlashcardDeck[] {
  return [
    deck("number", "Number", [
      {
        key: "factor-multiple",
        sub: "types-of-number",
        kind: "definition",
        front: face("What is the difference between a factor and a multiple of a number?"),
        back: face("A factor divides into it exactly (3 is a factor of 12); a multiple is in its times table (36 is a multiple of 12)."),
      },
      {
        key: "square-and-cube",
        sub: "types-of-number",
        kind: "qa",
        front: face("Which number between 50 and 100 is both a square number and a cube number?"),
        back: face(["64, because ", m("8", sup("2"), " = 64"), " and ", m("4", sup("3"), " = 64"), "."]),
      },
      {
        key: "rational",
        sub: "types-of-number",
        kind: "definition",
        front: face("What is a rational number?"),
        back: face([
          "A number that can be written as ",
          m(frac([v("p")], [v("q")])),
          " with integers ",
          m(v("p")),
          " and ",
          m(v("q")),
          ", where ",
          m(v("q"), " ≠ 0"),
          ". Every terminating or recurring decimal is rational.",
        ]),
      },
      {
        key: "lcm-timetable",
        sub: "types-of-number",
        kind: "qa",
        front: face("Buses leave every 12 minutes and trains every 20 minutes. Both leave at 9 a.m. When do both next leave together?"),
        back: face("After the lowest common multiple of 12 and 20, which is 60 minutes: at 10 a.m."),
      },
      {
        key: "divide-mixed",
        sub: "fractions-decimals-and-percentages",
        kind: "qa",
        front: face(["Work out ", m("2", frac(["2"], ["3"]), " ÷ 1", frac(["3"], ["5"])), "."]),
        back: face([m(frac(["8"], ["3"]), " × ", frac(["5"], ["8"]), " = ", frac(["5"], ["3"]), " = 1", frac(["2"], ["3"])), ": change to improper fractions, then multiply by the reciprocal."]),
      },
      {
        key: "as-percentage",
        sub: "fractions-decimals-and-percentages",
        kind: "qa",
        front: face("Express 18 as a percentage of 240."),
        back: face([m(frac(["18"], ["240"]), " × 100 = 7.5%")]),
      },
      {
        key: "multiplier",
        sub: "fractions-decimals-and-percentages",
        kind: "fact",
        front: face("What single number do you multiply by to decrease an amount by 15%?"),
        back: face("0.85, because 100% − 15% = 85%. To increase by 15%, multiply by 1.15."),
      },
      {
        key: "simple-interest",
        sub: "fractions-decimals-and-percentages",
        kind: "formula",
        front: face(["Write the formula for the simple interest ", m(v("I")), " on an amount ", m(v("P")), " invested at ", m(v("R")), "% per year for ", m(v("T")), " years."]),
        back: face("For example, $500 at 4% for 3 years earns $60.", {
          math: { c: [v("I"), " = ", frac([v("P"), v("R"), v("T")], ["100"])], speak: "I equals P R T over 100" },
        }),
      },
      {
        key: "sf-large",
        sub: "standard-form",
        kind: "qa",
        front: face("Write 4 060 000 in standard form."),
        back: face([m("4.06 × 10", sup("6")), ", because 4 060 000 = 4.06 × 1 000 000."]),
      },
      {
        key: "sf-divide",
        sub: "standard-form",
        kind: "qa",
        front: face(["Work out ", m("(6 × 10", sup("4"), ") ÷ (1.5 × 10", sup("−2"), ")"), ", giving your answer in standard form."]),
        back: face(["6 ÷ 1.5 = 4 and 4 − (−2) = 6, so the answer is ", m("4 × 10", sup("6")), "."]),
      },
      {
        key: "sf-compare",
        sub: "standard-form",
        kind: "qa",
        front: face(["Which is larger: ", m("3.2 × 10", sup("−3")), " or ", m("9.8 × 10", sup("−4")), "?"]),
        back: face([m("3.2 × 10", sup("−3")), " (0.0032) is larger than ", m("9.8 × 10", sup("−4")), " (0.00098). Compare the powers of 10 first."]),
      },
      {
        key: "ratio-units",
        sub: "ratio-and-proportion",
        kind: "qa",
        front: face("Write 45 cm : 2 m as a ratio in its simplest form."),
        back: face("Use the same units: 45 : 200, which simplifies to 9 : 40."),
      },
      {
        key: "unitary",
        sub: "ratio-and-proportion",
        kind: "qa",
        front: face("5 pens cost $3.40. How much do 8 pens cost?"),
        back: face("One pen costs $3.40 ÷ 5 = $0.68, so 8 pens cost $5.44."),
      },
      {
        key: "map-scale",
        sub: "ratio-and-proportion",
        kind: "qa",
        front: face("A map has a scale of 1 : 25 000. A road is 6 cm long on the map. How long is it in real life, in km?"),
        back: face("6 × 25 000 = 150 000 cm = 1500 m = 1.5 km."),
      },
    ]),
    deck("algebra", "Algebra", [
      {
        key: "common-factor",
        sub: "expressions-and-formulae",
        kind: "qa",
        front: face(["Factorise completely ", m("6", x, sup("2"), y, " − 9", x, y, sup("2")), "."]),
        back: face([m("3", x, y, "(2", x, " − 3", y, ")"), ": take out the highest common factor of both terms."]),
      },
      {
        key: "factorise-quadratic",
        sub: "expressions-and-formulae",
        kind: "qa",
        front: face(["Factorise ", m("2", x, sup("2"), " + 7", x, " + 3"), "."]),
        back: face([m("(2", x, " + 1)(", x, " + 3)"), ". Check the middle term: ", m("6", x, " + ", x, " = 7", x), "."]),
      },
      {
        key: "algebraic-fraction",
        sub: "expressions-and-formulae",
        kind: "qa",
        front: face(["Simplify ", m(frac([x, sup("2"), " − 9"], [x, sup("2"), " + 3", x])), "."]),
        back: face([m(frac(["(", x, " + 3)(", x, " − 3)"], [x, "(", x, " + 3)"]), " = ", frac([x, " − 3"], [x])), ": factorise, then cancel the common factor."]),
      },
      {
        key: "fraction-equation",
        sub: "equations",
        kind: "qa",
        front: face(["Solve ", m(frac([x, " + 2"], ["3"]), " = ", frac([x, " − 1"], ["2"])), "."]),
        back: face(["Multiply both sides by 6: ", m("2(", x, " + 2) = 3(", x, " − 1)"), ", so ", m("2", x, " + 4 = 3", x, " − 3"), " and ", m(x, " = 7"), "."]),
      },
      {
        key: "complete-square",
        sub: "equations",
        kind: "qa",
        front: face(["Solve ", m(x, sup("2"), " + 6", x, " − 2 = 0"), " by completing the square."]),
        back: face([m("(", x, " + 3)", sup("2"), " − 11 = 0"), ", so ", m("(", x, " + 3)", sup("2"), " = 11"), " and ", m(x, " = −3 ± ", sqrt(["11"])), "."]),
      },
      {
        key: "substitution",
        sub: "equations",
        kind: "qa",
        front: face(["Solve the simultaneous equations ", m(y, " = 2", x, " − 1"), " and ", m("3", x, " + 2", y, " = 12"), "."]),
        back: face(["Substitute: ", m("3", x, " + 2(2", x, " − 1) = 12"), ", so ", m("7", x, " = 14"), ", giving ", m(x, " = 2"), " and ", m(y, " = 3"), "."]),
      },
      {
        key: "consecutive",
        sub: "equations",
        kind: "qa",
        front: face("The sum of three consecutive integers is 72. Find them."),
        back: face(["Call them ", m(n, ", ", n, " + 1, ", n, " + 2"), ". Then ", m("3", n, " + 3 = 72"), ", so ", m(n, " = 23"), ": the integers are 23, 24 and 25."]),
      },
      {
        key: "double-inequality",
        sub: "inequalities",
        kind: "qa",
        front: face(["Solve ", m("−3 ≤ 2", x, " + 1 < 9"), "."]),
        back: face(["Subtract 1 throughout: ", m("−4 ≤ 2", x, " < 8"), ". Divide by 2: ", m("−2 ≤ ", x, " < 4"), "."]),
      },
      {
        key: "boundary-line",
        sub: "inequalities",
        kind: "fact",
        front: face(["When you show the region ", m(y, " > 2", x, " + 1"), " on a graph, how should the line ", m(y, " = 2", x, " + 1"), " be drawn?"]),
        back: face("As a broken (dashed) line, because points on it are not included. Use a solid line for ≤ or ≥."),
      },
      {
        key: "largest-integer",
        sub: "inequalities",
        kind: "qa",
        front: face(["Find the largest integer ", m(x), " for which ", m("4", x, " − 3 < 25"), "."]),
        back: face([m("4", x, " < 28"), ", so ", m(x, " < 7"), ". The largest integer is 6."]),
      },
      {
        key: "decreasing-nth-term",
        sub: "sequences",
        kind: "qa",
        front: face(["Find the ", m(n), "th term of 20, 17, 14, 11, …"]),
        back: face([m("23 − 3", n), ": the terms go down by 3, and 23 − 3 × 1 = 20 gives the first term."]),
      },
      {
        key: "arithmetic-nth-term",
        sub: "sequences",
        kind: "formula",
        front: face(["Write the ", m(n), "th term of an arithmetic sequence with first term ", m(v("a")), " and common difference ", m(v("d")), "."]),
        back: face(["For example, 5, 9, 13, … has ", m(n), "th term ", m("5 + 4(", n, " − 1) = 4", n, " + 1"), "."], {
          math: { c: [v("u"), sub(n), " = ", v("a"), " + (", n, " − 1)", v("d")], speak: "u n equals a plus, n minus 1, times d" },
        }),
      },
      {
        key: "is-it-a-term",
        sub: "sequences",
        kind: "qa",
        front: face(["Is 100 a term of the sequence whose ", m(n), "th term is ", m("3", n, " + 2"), "?"]),
        back: face(["No: ", m("3", n, " + 2 = 100"), " gives ", m(n, " = 32", frac(["2"], ["3"])), ", which is not a whole number."]),
      },
      {
        key: "geometric",
        sub: "sequences",
        kind: "definition",
        front: face("What is a geometric sequence?"),
        back: face("One where each term is the previous term multiplied by a fixed number, the common ratio. For example, 3, 6, 12, 24, … has ratio 2."),
      },
    ]),
    deck("mensuration", "Mensuration", [
      {
        key: "trapezium",
        sub: "perimeter-and-area",
        kind: "formula",
        front: face("Write the formula for the area of a trapezium."),
        back: face([m(v("a")), " and ", m(v("b")), " are the parallel sides; ", m(v("h")), " is the perpendicular distance between them."], {
          math: { c: [v("A"), " = ", frac(["1"], ["2"]), "(", v("a"), " + ", v("b"), ")", v("h")], speak: "A equals one half times, a plus b, times h" },
        }),
      },
      {
        key: "circle-area",
        sub: "perimeter-and-area",
        kind: "qa",
        front: face("A circle has a diameter of 10 cm. Find its area, to 3 significant figures."),
        back: face(["The radius is 5 cm, so the area is ", m("π × 5", sup("2")), " = 78.5 cm²."]),
      },
      {
        key: "circumference",
        sub: "perimeter-and-area",
        kind: "qa",
        front: face("A circle has a circumference of 31.4 cm. Find its radius, to 1 decimal place."),
        back: face(["The circumference is ", m("2π", v("r")), ", so ", m(v("r"), " = 31.4 ÷ 2π"), " = 5.0 cm."]),
      },
      {
        key: "arc-and-sector",
        sub: "perimeter-and-area",
        kind: "formula",
        front: face(["For a sector with angle ", m(v("θ"), "°"), " in a circle of radius ", m(v("r")), ", write the arc length and the sector area."]),
        back: face(["Each is the fraction ", m(frac([v("θ")], ["360"])), " of the whole circle's circumference or area."], {
          math: {
            c: ["arc = ", frac([v("θ")], ["360"]), " × 2π", v("r"), ",   area = ", frac([v("θ")], ["360"]), " × π", v("r"), sup("2")],
            speak: "arc length equals theta over 360 times 2 pi r; area equals theta over 360 times pi r squared",
          },
        }),
      },
      {
        key: "sector-area",
        sub: "perimeter-and-area",
        kind: "qa",
        front: face("Find the area of a sector with radius 6 cm and angle 40°. Leave your answer in terms of π."),
        back: face([m(frac(["40"], ["360"]), " × π × 6", sup("2"), " = ", frac(["1"], ["9"]), " × 36π = 4π"), " cm²."]),
      },
      {
        key: "cuboid",
        sub: "surface-area",
        kind: "qa",
        front: face("Find the total surface area of a cuboid measuring 5 cm by 4 cm by 3 cm."),
        back: face("2 × (5 × 4 + 5 × 3 + 4 × 3) = 2 × 47 = 94 cm²."),
      },
      {
        key: "cylinder-surface",
        sub: "surface-area",
        kind: "formula",
        front: face(["Write the total surface area of a closed cylinder with radius ", m(v("r")), " and height ", m(v("h")), "."]),
        back: face(["Two circular ends plus the curved surface, which unrolls into a rectangle ", m("2π", v("r")), " by ", m(v("h")), "."], {
          math: { c: ["2π", v("r"), sup("2"), " + 2π", v("r"), v("h")], speak: "2 pi r squared plus 2 pi r h" },
        }),
      },
      {
        key: "sphere-surface",
        sub: "surface-area",
        kind: "formula",
        front: face(["What is the surface area of a sphere of radius ", m(v("r")), "?"]),
        back: face("Four times the area of a circle with the same radius.", { math: { c: ["4π", v("r"), sup("2")], speak: "4 pi r squared" } }),
      },
      {
        key: "cone-curved",
        sub: "surface-area",
        kind: "qa",
        front: face("A cone has base radius 3 cm and slant height 5 cm. Find its curved surface area, in terms of π."),
        back: face(["Curved surface area = ", m("π", v("r"), v("l"), " = π × 3 × 5 = 15π"), " cm²."]),
      },
      {
        key: "prism",
        sub: "volume",
        kind: "fact",
        front: face("How do you find the volume of any prism?"),
        back: face("Multiply the area of its cross-section by its length."),
      },
      {
        key: "cylinder-volume",
        sub: "volume",
        kind: "qa",
        front: face("Find the volume of a cylinder with radius 4 cm and height 10 cm, in terms of π."),
        back: face([m("π × 4", sup("2"), " × 10 = 160π"), " cm³."]),
      },
      {
        key: "cone-volume",
        sub: "volume",
        kind: "formula",
        front: face(["Write the volume of a cone with base radius ", m(v("r")), " and height ", m(v("h")), "."]),
        back: face("A third of the volume of a cylinder with the same base and height.", {
          math: { c: [v("V"), " = ", frac(["1"], ["3"]), "π", v("r"), sup("2"), v("h")], speak: "V equals one third pi r squared h" },
        }),
      },
      {
        key: "volume-units",
        sub: "volume",
        kind: "fact",
        front: face("How many cm³ are there in 1 litre, and in 1 m³?"),
        back: face("1 litre = 1000 cm³, and 1 m³ = 100 × 100 × 100 = 1 000 000 cm³."),
      },
    ]),
    deck("coordinate-geometry", "Coordinate geometry", [
      {
        key: "midpoint-formula",
        sub: "distance-and-midpoint",
        kind: "formula",
        front: face(["Write the midpoint of the line joining ", point("1"), " and ", point("2"), "."]),
        back: face("Average the x-coordinates and average the y-coordinates.", {
          math: {
            c: ["(", frac([x, sub("1"), " + ", x, sub("2")], ["2"]), ", ", frac([y, sub("1"), " + ", y, sub("2")], ["2"]), ")"],
            speak: "x 1 plus x 2 over 2, comma, y 1 plus y 2 over 2",
          },
        }),
      },
      {
        key: "distance-formula",
        sub: "distance-and-midpoint",
        kind: "formula",
        front: face(["Write the length of the line joining ", point("1"), " and ", point("2"), "."]),
        back: face("It is Pythagoras' theorem applied to the horizontal and vertical distances.", {
          math: {
            c: [v("d"), " = ", sqrt(["(", x, sub("2"), " − ", x, sub("1"), ")", sup("2"), " + (", y, sub("2"), " − ", y, sub("1"), ")", sup("2")])],
            speak: "d equals the square root of, x 2 minus x 1 squared, plus y 2 minus y 1 squared",
          },
        }),
      },
      {
        key: "distance",
        sub: "distance-and-midpoint",
        kind: "qa",
        front: face("Find the distance between the points (1, 2) and (7, 10)."),
        back: face([m(sqrt(["6", sup("2"), " + 8", sup("2")]), " = ", sqrt(["100"]), " = 10"), " units."]),
      },
      {
        key: "midpoint",
        sub: "distance-and-midpoint",
        kind: "qa",
        front: face("Find the midpoint of the points (−3, 4) and (5, −2)."),
        back: face("((−3 + 5) ÷ 2, (4 + (−2)) ÷ 2) = (1, 1)."),
      },
      {
        key: "other-end",
        sub: "distance-and-midpoint",
        kind: "qa",
        front: face("M(2, 5) is the midpoint of AB, and A is (−1, 3). Find the coordinates of B."),
        back: face("B = (2 × 2 − (−1), 2 × 5 − 3) = (5, 7): double the midpoint and subtract A."),
      },
      {
        key: "m-and-c",
        sub: "equation-of-a-line",
        kind: "definition",
        front: face(["In the equation ", m(y, " = ", v("m"), x, " + ", v("c")), ", what do ", m(v("m")), " and ", m(v("c")), " represent?"]),
        back: face([m(v("m")), " is the gradient; ", m(v("c")), " is the ", m(y), "-intercept, where the line crosses the ", m(y), "-axis."]),
      },
      {
        key: "gradient-formula",
        sub: "equation-of-a-line",
        kind: "formula",
        front: face(["Write the gradient of the line through ", point("1"), " and ", point("2"), "."]),
        back: face("The change in y divided by the change in x.", {
          math: { c: [v("m"), " = ", frac([y, sub("2"), " − ", y, sub("1")], [x, sub("2"), " − ", x, sub("1")])], speak: "m equals y 2 minus y 1, over x 2 minus x 1" },
        }),
      },
      {
        key: "through-two-points",
        sub: "equation-of-a-line",
        kind: "qa",
        front: face("Find the equation of the line through (1, 3) and (3, 7)."),
        back: face(["Gradient ", m(frac(["7 − 3"], ["3 − 1"]), " = 2"), ". Then ", m("3 = 2 × 1 + ", v("c")), " gives ", m(v("c"), " = 1"), ", so ", m(y, " = 2", x, " + 1"), "."]),
      },
      {
        key: "read-line",
        sub: "equation-of-a-line",
        kind: "diagram",
        front: face("Find the equation of this straight line.", {
          figure: {
            fig: { kind: "graph", x: { label: "x", max: 5, step: 1 }, y: { label: "y", min: -3, max: 7, step: 1 }, series: [{ points: [[0, 6], [4, -2]] }] },
            alt: "A straight line on a grid with x from 0 to 5 and y from −3 to 7. It passes through (0, 6), (3, 0) and (4, −2).",
          },
        }),
        back: face(["It crosses the ", m(y), "-axis at 6 and falls 2 units for every 1 across, so ", m(y, " = −2", x, " + 6"), "."]),
      },
      {
        key: "parallel",
        sub: "parallel-and-perpendicular-lines",
        kind: "fact",
        front: face("What is true about the gradients of parallel lines?"),
        back: face("They are equal: parallel lines have the same gradient."),
      },
      {
        key: "perpendicular-rule",
        sub: "parallel-and-perpendicular-lines",
        kind: "formula",
        front: face("How are the gradients of two perpendicular lines related?"),
        back: face("Each is the negative reciprocal of the other (when neither line is vertical).", {
          math: { c: [v("m"), sub("1"), " × ", v("m"), sub("2"), " = −1"], speak: "m 1 times m 2 equals minus 1" },
        }),
      },
      {
        key: "perpendicular-gradient",
        sub: "parallel-and-perpendicular-lines",
        kind: "qa",
        front: face(["Find the gradient of a line perpendicular to ", m(y, " = 4", x, " − 3"), "."]),
        back: face([m("−", frac(["1"], ["4"])), ": the negative reciprocal of 4."]),
      },
      {
        key: "parallel-through-point",
        sub: "parallel-and-perpendicular-lines",
        kind: "qa",
        front: face(["Find the equation of the line parallel to ", m(y, " = 3", x, " + 5"), " that passes through (2, 1)."]),
        back: face(["The gradient is 3, so ", m("1 = 3 × 2 + ", v("c")), " and ", m(v("c"), " = −5"), ": ", m(y, " = 3", x, " − 5"), "."]),
      },
    ]),
    deck("statistics", "Statistics", [
      {
        key: "mean",
        sub: "averages-and-spread",
        kind: "qa",
        front: face("Find the mean of 4, 7, 7, 9 and 13."),
        back: face("(4 + 7 + 7 + 9 + 13) ÷ 5 = 40 ÷ 5 = 8."),
      },
      {
        key: "median",
        sub: "averages-and-spread",
        kind: "qa",
        front: face("Find the median of 3, 8, 5, 12, 10, 6."),
        back: face("In order: 3, 5, 6, 8, 10, 12. The middle two values are 6 and 8, so the median is 7."),
      },
      {
        key: "mode-range",
        sub: "averages-and-spread",
        kind: "definition",
        front: face("Define the mode and the range of a set of data."),
        back: face("The mode is the value that occurs most often. The range is the largest value minus the smallest; it measures spread."),
      },
      {
        key: "missing-value",
        sub: "averages-and-spread",
        kind: "qa",
        front: face("Five numbers have a mean of 12. Four of them are 9, 10, 14 and 15. Find the fifth."),
        back: face("The total is 5 × 12 = 60, and 9 + 10 + 14 + 15 = 48, so the fifth number is 12."),
      },
      {
        key: "grouped-mean",
        sub: "averages-and-spread",
        kind: "fact",
        front: face("How do you estimate the mean from a grouped frequency table?"),
        back: face("Multiply each class midpoint by its frequency, add the products and divide by the total frequency. It is an estimate because the exact values are unknown."),
      },
      {
        key: "pie-chart",
        sub: "charts-and-diagrams",
        kind: "qa",
        front: face("In a survey of 72 people, 18 chose tea. What angle should tea have on a pie chart?"),
        back: face([m(frac(["18"], ["72"]), " × 360° = 90°")]),
      },
      {
        key: "frequency-density",
        sub: "charts-and-diagrams",
        kind: "formula",
        front: face("On a histogram with unequal class widths, what goes on the vertical axis?"),
        back: face("Frequency density. The area of each bar then represents the frequency.", {
          math: { c: ["frequency density = ", frac(["frequency"], ["class width"])], speak: "frequency density equals frequency over class width" },
        }),
      },
      {
        key: "density-question",
        sub: "charts-and-diagrams",
        kind: "qa",
        front: face(["The class ", m("10 < ", v("t"), " ≤ 25"), " has frequency 30. What is its frequency density?"]),
        back: face("The class width is 15, so the frequency density is 30 ÷ 15 = 2."),
      },
      {
        key: "negative-correlation",
        sub: "charts-and-diagrams",
        kind: "definition",
        front: face("What does negative correlation on a scatter diagram mean?"),
        back: face("As one variable increases, the other tends to decrease: the points lie roughly along a line sloping downwards."),
      },
      {
        key: "cumulative",
        sub: "cumulative-frequency",
        kind: "definition",
        front: face("What is cumulative frequency?"),
        back: face("A running total: the number of values up to and including each class."),
      },
      {
        key: "plot-points",
        sub: "cumulative-frequency",
        kind: "fact",
        front: face("Where do you plot each point on a cumulative frequency graph?"),
        back: face("At the upper boundary of each class, against the cumulative frequency up to that boundary."),
      },
      {
        key: "iqr",
        sub: "cumulative-frequency",
        kind: "formula",
        front: face("How do you find the interquartile range?"),
        back: face("Upper quartile minus lower quartile. It measures the spread of the middle half of the data, so extreme values do not affect it.", {
          math: { c: ["IQR = ", v("Q"), sub("3"), " − ", v("Q"), sub("1")], speak: "interquartile range equals upper quartile minus lower quartile" },
        }),
      },
      {
        key: "read-curve",
        sub: "cumulative-frequency",
        kind: "diagram",
        front: face("The graph shows the marks of 80 students. Estimate the median and the interquartile range.", {
          figure: {
            fig: {
              kind: "graph",
              x: { label: "mark", max: 60, step: 10 },
              y: { label: "cumulative frequency", max: 80, step: 10 },
              series: [
                {
                  points: [
                    [0, 0],
                    [10, 6],
                    [20, 20],
                    [30, 40],
                    [40, 60],
                    [50, 74],
                    [60, 80],
                  ],
                  style: "smooth",
                },
              ],
            },
            alt: "A cumulative frequency curve, with mark from 0 to 60 across and cumulative frequency from 0 to 80 up. It rises through (0, 0), (10, 6), (20, 20), (30, 40), (40, 60) and (50, 74) to (60, 80).",
          },
        }),
        back: face("Median: read across from 40 to get 30 marks. Quartiles: read across from 20 and 60 to get 20 and 40 marks, so the IQR is 20 marks."),
      },
    ]),
  ];
}
