import { face, frac, m, sqrt, sup, v } from "../build";
import type { FlashcardDeck } from "../model";
import { demoDeck, type DemoCard } from "./deck";

/*
 * Demo flashcards: Mathematics 0580 (IGCSE, Core and Extended). ORIGINAL SYNTHETIC cards for
 * reviewing the flashcards feature, on the shared sample topic tree; not any exam board's content,
 * not reviewed by a teacher or examiner, and not endorsed by anyone.
 */

const SUBJECT = "caie/igcse/mathematics-0580";
const deck = (topic: string, title: string, cards: readonly DemoCard[]) => demoDeck(SUBJECT, "maths", topic, title, cards);

const x = v("x");
const y = v("y");
const n = v("n");

export function maths0580Decks(): FlashcardDeck[] {
  return [
    deck("number", "Number", [
      {
        key: "prime",
        sub: "types-of-number",
        kind: "definition",
        front: face("What is a prime number?"),
        back: face("A whole number greater than 1 with exactly two factors: 1 and itself. So 1 is not prime, and 2 is the only even prime."),
      },
      {
        key: "prime-factors",
        sub: "types-of-number",
        kind: "qa",
        front: face("Write 360 as a product of its prime factors."),
        back: face([m("360 = 2", sup("3"), " × 3", sup("2"), " × 5"), ", because 8 × 9 × 5 = 360."]),
      },
      {
        key: "hcf-lcm",
        sub: "types-of-number",
        kind: "qa",
        front: face("Find the highest common factor (HCF) and the lowest common multiple (LCM) of 12 and 18."),
        back: face([m("12 = 2", sup("2"), " × 3"), " and ", m("18 = 2 × 3", sup("2")), ", so the HCF is 6 and the LCM is 36."]),
      },
      {
        key: "irrational",
        sub: "types-of-number",
        kind: "definition",
        front: face("What is an irrational number? Give two examples."),
        back: face(["A number that cannot be written as a fraction of two integers; its decimal never ends or repeats. Examples: ", m(sqrt(["2"])), " and ", m("π"), "."]),
      },
      {
        key: "percent-change",
        sub: "fractions-decimals-and-percentages",
        kind: "formula",
        front: face("How do you work out a percentage increase or decrease?"),
        back: face("Divide the change by the original value, then multiply by 100.", {
          math: { c: ["percentage change = ", frac(["change"], ["original value"]), " × 100"], speak: "percentage change equals change over original value, times 100" },
        }),
      },
      {
        key: "reverse-percent",
        sub: "fractions-decimals-and-percentages",
        kind: "qa",
        front: face("After a 20% increase, a price is $54. What was the original price?"),
        back: face("$54 ÷ 1.2 = $45. Divide by the multiplier 1.2; taking 20% off $54 gives the wrong answer."),
      },
      {
        key: "recurring",
        sub: "fractions-decimals-and-percentages",
        kind: "qa",
        front: face(["Write ", m("0.272727…"), " as a fraction in its simplest form."]),
        back: face(["Let ", m(x, " = 0.2727…"), ", so ", m("100", x, " = 27.2727…"), ". Subtracting, ", m("99", x, " = 27"), " and ", m(x, " = ", frac(["27"], ["99"]), " = ", frac(["3"], ["11"])), "."]),
      },
      {
        key: "compound",
        sub: "fractions-decimals-and-percentages",
        kind: "formula",
        front: face(["Write the value of an amount ", m(v("P")), " after ", m(n), " years of compound growth at ", m(v("r")), "% a year."]),
        back: face(["For a percentage decrease, such as depreciation, use ", m("1 − ", frac([v("r")], ["100"])), " instead."], {
          math: { c: [v("V"), " = ", v("P"), "(1 + ", frac([v("r")], ["100"]), ")", sup(n)], speak: "V equals P times, 1 plus r over 100, to the power n" },
        }),
      },
      {
        key: "sf-def",
        sub: "standard-form",
        kind: "definition",
        front: face("What is standard form?"),
        back: face(["A number written as ", m(v("A"), " × 10", sup(n)), ", where ", m("1 ≤ ", v("A"), " < 10"), " and ", m(n), " is an integer."]),
      },
      {
        key: "sf-small",
        sub: "standard-form",
        kind: "qa",
        front: face("Write 0.000 507 in standard form."),
        back: face([m("5.07 × 10", sup("−4")), ", because 0.000 507 = 5.07 ÷ 10 000."]),
      },
      {
        key: "sf-multiply",
        sub: "standard-form",
        kind: "qa",
        front: face(["Work out ", m("(3 × 10", sup("5"), ") × (4 × 10", sup("3"), ")"), ", giving your answer in standard form."]),
        back: face(["Multiply 3 × 4 and add the powers: ", m("12 × 10", sup("8"), " = 1.2 × 10", sup("9")), "."]),
      },
      {
        key: "share",
        sub: "ratio-and-proportion",
        kind: "qa",
        front: face("Share $84 in the ratio 3 : 4."),
        back: face("There are 7 parts, so one part is $12: the shares are $36 and $48."),
      },
      {
        key: "direct-square",
        sub: "ratio-and-proportion",
        kind: "formula",
        front: face([m(y), " is directly proportional to the square of ", m(x), ". Write this as an equation."]),
        back: face(["Here ", m(v("k")), " is the constant of proportionality; find it from one known pair of values."], {
          math: { c: [y, " = ", v("k"), x, sup("2")], speak: "y equals k x squared" },
        }),
      },
      {
        key: "inverse",
        sub: "ratio-and-proportion",
        kind: "qa",
        front: face([m(y), " is inversely proportional to ", m(x), ", and ", m(y, " = 6"), " when ", m(x, " = 4"), ". Find ", m(y), " when ", m(x, " = 3"), "."]),
        back: face([m(y, " = ", frac([v("k")], [x])), ", so ", m(v("k"), " = 6 × 4 = 24"), ". When ", m(x, " = 3"), ", ", m(y, " = 24 ÷ 3 = 8"), "."]),
      },
    ]),
    deck("algebra", "Algebra", [
      {
        key: "expand",
        sub: "expressions-and-formulae",
        kind: "qa",
        front: face(["Expand and simplify ", m("(", x, " + 5)(", x, " − 3)"), "."]),
        back: face([m(x, sup("2"), " − 3", x, " + 5", x, " − 15 = ", x, sup("2"), " + 2", x, " − 15")]),
      },
      {
        key: "difference-of-squares",
        sub: "expressions-and-formulae",
        kind: "qa",
        front: face(["Factorise ", m(x, sup("2"), " − 49"), "."]),
        back: face([m("(", x, " + 7)(", x, " − 7)"), ": a difference of two squares."]),
      },
      {
        key: "subject",
        sub: "expressions-and-formulae",
        kind: "qa",
        front: face(["Make ", m(v("r")), " the subject of ", m(v("A"), " = π", v("r"), sup("2")), "."]),
        back: face("Divide both sides by π, then take the positive square root.", {
          math: { c: [v("r"), " = ", sqrt([frac([v("A")], ["π"])])], speak: "r equals the square root of A over pi" },
        }),
      },
      {
        key: "indices",
        sub: "expressions-and-formulae",
        kind: "qa",
        front: face(["Simplify ", m("(", x, sup("3"), ")", sup("4"), " ÷ ", x, sup("5")), "."]),
        back: face([m(x, sup("12"), " ÷ ", x, sup("5"), " = ", x, sup("7")), ". Multiply the powers for a power of a power; subtract them to divide."]),
      },
      {
        key: "linear",
        sub: "equations",
        kind: "qa",
        front: face(["Solve ", m("5", x, " − 7 = 2", x, " + 8"), "."]),
        back: face(["Collect the terms: ", m("3", x, " = 15"), ", so ", m(x, " = 5"), "."]),
      },
      {
        key: "quadratic-formula",
        sub: "equations",
        kind: "formula",
        front: face(["Write the formula for the solutions of ", m(v("a"), x, sup("2"), " + ", v("b"), x, " + ", v("c"), " = 0"), "."]),
        back: face("Useful when the quadratic does not factorise.", {
          math: {
            c: [x, " = ", frac(["−", v("b"), " ± ", sqrt([v("b"), sup("2"), " − 4", v("a"), v("c")])], ["2", v("a")])],
            speak: "x equals minus b plus or minus the square root of b squared minus 4 a c, all over 2 a",
          },
        }),
      },
      {
        key: "factorise-solve",
        sub: "equations",
        kind: "qa",
        front: face(["Solve ", m(x, sup("2"), " − ", x, " − 12 = 0"), "."]),
        back: face([m("(", x, " − 4)(", x, " + 3) = 0"), ", so ", m(x, " = 4"), " or ", m(x, " = −3"), "."]),
      },
      {
        key: "simultaneous",
        sub: "equations",
        kind: "qa",
        front: face(["Solve the simultaneous equations ", m("2", x, " + ", y, " = 11"), " and ", m(x, " − ", y, " = 1"), "."]),
        back: face(["Add them to eliminate ", m(y), ": ", m("3", x, " = 12"), ", so ", m(x, " = 4"), " and ", m(y, " = 3"), "."]),
      },
      {
        key: "solve-inequality",
        sub: "inequalities",
        kind: "qa",
        front: face(["Solve ", m("3", x, " + 4 < 19"), "."]),
        back: face(["Subtract 4, then divide by 3: ", m("3", x, " < 15"), ", so ", m(x, " < 5"), "."]),
      },
      {
        key: "negative-multiplier",
        sub: "inequalities",
        kind: "fact",
        front: face("What happens to an inequality sign when you multiply or divide both sides by a negative number?"),
        back: face(["It reverses. For example, ", m("−2", x, " > 6"), " gives ", m(x, " < −3"), "."]),
      },
      {
        key: "integer-values",
        sub: "inequalities",
        kind: "qa",
        front: face(["List the integers ", m(n), " such that ", m("−2 < ", n, " ≤ 3"), "."]),
        back: face("−1, 0, 1, 2 and 3. The value −2 is left out (strictly greater than), but 3 is included (less than or equal to)."),
      },
      {
        key: "nth-term",
        sub: "sequences",
        kind: "qa",
        front: face(["Find the ", m(n), "th term of 7, 11, 15, 19, …"]),
        back: face([m("4", n, " + 3"), ": the terms go up by 4, and 4 × 1 + 3 = 7 gives the first term."]),
      },
      {
        key: "term-to-term",
        sub: "sequences",
        kind: "definition",
        front: face("What is a term-to-term rule?"),
        back: face("A rule that gives each term from the one before it, such as 'add 4' or 'multiply by 2'."),
      },
      {
        key: "quadratic-sequence",
        sub: "sequences",
        kind: "fact",
        front: face("How can you tell that a sequence is quadratic?"),
        back: face(["Its second differences (the differences between the differences) are constant and not zero, as in 2, 5, 10, 17, … with ", m(n), "th term ", m(n, sup("2"), " + 1"), "."]),
      },
    ]),
    deck("geometry", "Geometry", [
      {
        key: "angle-sums",
        sub: "angles",
        kind: "fact",
        front: face("What do angles on a straight line add up to? And angles around a point?"),
        back: face("180° on a straight line; 360° around a point."),
      },
      {
        key: "alternate",
        sub: "angles",
        kind: "definition",
        front: face("What are alternate angles, and what is true about them?"),
        back: face("Angles between two parallel lines, on opposite sides of a line that crosses them (a Z shape). They are equal."),
      },
      {
        key: "interior-sum",
        sub: "angles",
        kind: "formula",
        front: face(["What is the sum of the interior angles of a polygon with ", m(n), " sides?"]),
        back: face("For example, a hexagon: 4 × 180° = 720°.", { math: { c: ["(", n, " − 2) × 180°"], speak: "n minus 2, times 180 degrees" } }),
      },
      {
        key: "exterior",
        sub: "angles",
        kind: "qa",
        front: face("Each exterior angle of a regular polygon is 24°. How many sides does it have?"),
        back: face("360° ÷ 24° = 15 sides. The exterior angles of any polygon add up to 360°."),
      },
      {
        key: "rhombus",
        sub: "properties-of-shapes",
        kind: "qa",
        front: face("State two properties of the diagonals of a rhombus."),
        back: face("They bisect each other at right angles, and each one bisects the angles at its ends."),
      },
      {
        key: "parallelogram",
        sub: "properties-of-shapes",
        kind: "qa",
        front: face("A parallelogram is not a rectangle or a rhombus. What symmetry does it have?"),
        back: face("No lines of symmetry, and rotational symmetry of order 2."),
      },
      {
        key: "isosceles",
        sub: "properties-of-shapes",
        kind: "definition",
        front: face("What is an isosceles triangle?"),
        back: face("A triangle with two equal sides. The angles opposite those sides (the base angles) are equal."),
      },
      {
        key: "semicircle",
        sub: "circle-theorems",
        kind: "fact",
        front: face("What is the angle in a semicircle?"),
        back: face("90°: an angle at the circumference standing on a diameter is a right angle."),
      },
      {
        key: "centre-angle",
        sub: "circle-theorems",
        kind: "fact",
        front: face("How does the angle at the centre compare with the angle at the circumference standing on the same arc?"),
        back: face("The angle at the centre is twice the angle at the circumference."),
      },
      {
        key: "cyclic",
        sub: "circle-theorems",
        kind: "qa",
        front: face("One angle of a cyclic quadrilateral is 72°. What is the angle opposite it?"),
        back: face("108°: opposite angles of a cyclic quadrilateral add up to 180°."),
      },
      {
        key: "tangent-radius",
        sub: "circle-theorems",
        kind: "fact",
        front: face("What angle does a tangent make with the radius at the point where it touches the circle?"),
        back: face("90°: a tangent is perpendicular to the radius at the point of contact."),
      },
      {
        key: "similar",
        sub: "similarity-and-congruence",
        kind: "definition",
        front: face("When are two shapes similar?"),
        back: face("When one is an enlargement of the other: corresponding angles are equal and corresponding lengths are in the same ratio."),
      },
      {
        key: "area-volume-ratio",
        sub: "similarity-and-congruence",
        kind: "qa",
        front: face("Two similar solids have lengths in the ratio 2 : 5. Find the ratios of their surface areas and of their volumes."),
        back: face("Areas 4 : 25 (square the length ratio); volumes 8 : 125 (cube it)."),
      },
      {
        key: "congruence",
        sub: "similarity-and-congruence",
        kind: "fact",
        front: face("Which four conditions each show that two triangles are congruent?"),
        back: face("SSS (three sides), SAS (two sides and the angle between them), ASA (two angles and a corresponding side) and RHS (right angle, hypotenuse, side)."),
      },
    ]),
    deck("trigonometry", "Trigonometry", [
      {
        key: "ratios",
        sub: "right-angled-triangles",
        kind: "formula",
        front: face(["Write the three trigonometric ratios for an angle ", m(v("θ")), " in a right-angled triangle."]),
        back: face(["O is the side opposite ", m(v("θ")), ", A the side adjacent to it and H the hypotenuse."], {
          math: {
            c: ["sin ", v("θ"), " = ", frac(["O"], ["H"]), ",   cos ", v("θ"), " = ", frac(["A"], ["H"]), ",   tan ", v("θ"), " = ", frac(["O"], ["A"])],
            speak: "sine theta equals opposite over hypotenuse, cosine theta equals adjacent over hypotenuse, tangent theta equals opposite over adjacent",
          },
        }),
      },
      {
        key: "pythagoras",
        sub: "right-angled-triangles",
        kind: "formula",
        front: face(["State Pythagoras' theorem for a right-angled triangle with hypotenuse ", m(v("c")), "."]),
        back: face("The hypotenuse is the longest side, opposite the right angle.", {
          math: { c: [v("a"), sup("2"), " + ", v("b"), sup("2"), " = ", v("c"), sup("2")], speak: "a squared plus b squared equals c squared" },
        }),
      },
      {
        key: "triangle",
        sub: "right-angled-triangles",
        kind: "diagram",
        front: face(["Find the length AC, and the angle ", m(v("x")), " to 1 decimal place."], {
          figure: {
            fig: { kind: "right-triangle", vertices: ["A", "B", "C"], base: "12 cm", height: "5 cm", angle: "x°" },
            alt: "Right-angled triangle ABC with the right angle at B. The base AB is 12 cm and the vertical side BC is 5 cm. The angle at A is marked x degrees.",
          },
        }),
        back: face(["AC = ", m(sqrt(["12", sup("2"), " + 5", sup("2")]), " = 13"), " cm. ", m("tan ", v("x"), " = ", frac(["5"], ["12"])), ", so ", m(v("x"), " = 22.6°"), "."]),
      },
      {
        key: "ladder",
        sub: "right-angled-triangles",
        kind: "qa",
        front: face("A 5 m ladder leans against a vertical wall, at 70° to the horizontal ground. How high up the wall does it reach?"),
        back: face(["Height = ", m("5 sin 70°"), " = 4.70 m (3 significant figures)."]),
      },
      {
        key: "sine-rule",
        sub: "sine-and-cosine-rules",
        kind: "formula",
        front: face("State the sine rule for triangle ABC."),
        back: face("Side a is opposite angle A, and so on. Use it when you know a side and the angle opposite it.", {
          math: {
            c: [frac([v("a")], ["sin ", v("A")]), " = ", frac([v("b")], ["sin ", v("B")]), " = ", frac([v("c")], ["sin ", v("C")])],
            speak: "a over sine A equals b over sine B equals c over sine C",
          },
        }),
      },
      {
        key: "cosine-rule",
        sub: "sine-and-cosine-rules",
        kind: "formula",
        front: face("State the cosine rule for finding side a of triangle ABC."),
        back: face("Use it with two sides and the angle between them, or with all three sides.", {
          math: {
            c: [v("a"), sup("2"), " = ", v("b"), sup("2"), " + ", v("c"), sup("2"), " − 2", v("b"), v("c"), " cos ", v("A")],
            speak: "a squared equals b squared plus c squared minus 2 b c cos A",
          },
        }),
      },
      {
        key: "area-sine",
        sub: "sine-and-cosine-rules",
        kind: "formula",
        front: face("Write a formula for the area of a triangle using two sides and the angle between them."),
        back: face(["Here ", m(v("C")), " is the angle between sides ", m(v("a")), " and ", m(v("b")), "."], {
          math: { c: ["Area = ", frac(["1"], ["2"]), v("a"), v("b"), " sin ", v("C")], speak: "area equals one half a b sine C" },
        }),
      },
      {
        key: "cosine-question",
        sub: "sine-and-cosine-rules",
        kind: "qa",
        front: face("In triangle PQR, PQ = 7 cm, PR = 9 cm and angle QPR = 60°. Find QR."),
        back: face([m("QR", sup("2"), " = 7", sup("2"), " + 9", sup("2"), " − 2 × 7 × 9 × cos 60° = 67"), ", so QR = 8.19 cm (3 significant figures)."]),
      },
      {
        key: "bearing",
        sub: "bearings",
        kind: "definition",
        front: face("How is a bearing measured and written?"),
        back: face("Clockwise from north, using three figures: for example 045° or 230°."),
      },
      {
        key: "back-bearing",
        sub: "bearings",
        kind: "qa",
        front: face("The bearing of B from A is 070°. What is the bearing of A from B?"),
        back: face("070° + 180° = 250°."),
      },
      {
        key: "back-bearing-large",
        sub: "bearings",
        kind: "qa",
        front: face("The bearing of Q from P is 310°. What is the bearing of P from Q?"),
        back: face("310° − 180° = 130°. Add 180° to a bearing under 180°; otherwise subtract 180°."),
      },
      {
        key: "return",
        sub: "bearings",
        kind: "qa",
        front: face("A ship sails 10 km due east, then 10 km due south. On what bearing must it sail to return to its start?"),
        back: face("The start is 10 km north and 10 km west of the ship, so it lies north-west: a bearing of 315°."),
      },
    ]),
    deck("probability", "Probability", [
      {
        key: "scale",
        sub: "single-events",
        kind: "fact",
        front: face("Between which values must every probability lie?"),
        back: face("From 0 (impossible) to 1 (certain), inclusive. It can be written as a fraction, a decimal or a percentage."),
      },
      {
        key: "complement",
        sub: "single-events",
        kind: "formula",
        front: face(["If the probability of an event ", m(v("A")), " is ", m("P(", v("A"), ")"), ", what is the probability that it does not happen?"]),
        back: face("An event either happens or it does not, so the two probabilities add up to 1.", {
          math: { c: ["P(not ", v("A"), ") = 1 − P(", v("A"), ")"], speak: "P of not A equals 1 minus P of A" },
        }),
      },
      {
        key: "bag",
        sub: "single-events",
        kind: "qa",
        front: face("A bag holds 3 red, 5 green and 2 white beads. One is taken at random. Find P(green)."),
        back: face([m(frac(["5"], ["10"]), " = ", frac(["1"], ["2"])), ": 5 of the 10 beads are green."]),
      },
      {
        key: "relative-frequency",
        sub: "single-events",
        kind: "definition",
        front: face("What is relative frequency?"),
        back: face("The number of times an outcome occurs divided by the number of trials. It estimates a probability; more trials give a better estimate."),
      },
      {
        key: "expected",
        sub: "single-events",
        kind: "qa",
        front: face("The probability that a spinner lands on 4 is 0.15. How many 4s would you expect in 200 spins?"),
        back: face("0.15 × 200 = 30."),
      },
      {
        key: "independent",
        sub: "combined-events",
        kind: "definition",
        front: face("What are independent events?"),
        back: face("Events where the outcome of one does not affect the probability of the other."),
      },
      {
        key: "and-rule",
        sub: "combined-events",
        kind: "formula",
        front: face(["How do you find P(", m(v("A")), " and ", m(v("B")), ") for independent events?"]),
        back: face("Multiply the probabilities.", {
          math: { c: ["P(", v("A"), " and ", v("B"), ") = P(", v("A"), ") × P(", v("B"), ")"], speak: "P of A and B equals P of A times P of B" },
        }),
      },
      {
        key: "or-rule",
        sub: "combined-events",
        kind: "formula",
        front: face(["How do you find P(", m(v("A")), " or ", m(v("B")), ") for mutually exclusive events?"]),
        back: face("Add the probabilities: mutually exclusive events cannot both happen.", {
          math: { c: ["P(", v("A"), " or ", v("B"), ") = P(", v("A"), ") + P(", v("B"), ")"], speak: "P of A or B equals P of A plus P of B" },
        }),
      },
      {
        key: "two-dice",
        sub: "combined-events",
        kind: "qa",
        front: face("Two fair six-sided dice are rolled. What is the probability that the total is 9?"),
        back: face(["4 of the 36 equally likely outcomes give 9 (3 and 6, 4 and 5, 5 and 4, 6 and 3), so the probability is ", m(frac(["4"], ["36"]), " = ", frac(["1"], ["9"])), "."]),
      },
      {
        key: "same-colour",
        sub: "tree-diagrams",
        kind: "diagram",
        front: face("The tree shows two counters taken from a bag without replacement. Find the probability that both are the same colour.", {
          figure: {
            fig: {
              kind: "tree",
              stages: ["First counter", "Second counter"],
              first: [
                { outcome: "Green", p: "4/7" },
                { outcome: "Yellow", p: "3/7" },
              ],
              second: [
                [
                  { outcome: "Green", p: "3/6" },
                  { outcome: "Yellow", p: "3/6" },
                ],
                [
                  { outcome: "Green", p: "4/6" },
                  { outcome: "Yellow", p: "2/6" },
                ],
              ],
            },
            alt: "A probability tree. First counter: Green with probability 4/7, Yellow with probability 3/7. After Green, the second counter is Green 3/6 or Yellow 3/6. After Yellow, it is Green 4/6 or Yellow 2/6.",
          },
        }),
        back: face("Multiply along each path, then add the two paths.", {
          math: {
            c: [frac(["4"], ["7"]), " × ", frac(["3"], ["6"]), " + ", frac(["3"], ["7"]), " × ", frac(["2"], ["6"]), " = ", frac(["12"], ["42"]), " + ", frac(["6"], ["42"]), " = ", frac(["3"], ["7"])],
            speak: "4 sevenths times 3 sixths, plus 3 sevenths times 2 sixths, equals 12 over 42 plus 6 over 42, equals 3 sevenths",
          },
        }),
      },
      {
        key: "multiply-or-add",
        sub: "tree-diagrams",
        kind: "fact",
        front: face("On a tree diagram, when do you multiply probabilities and when do you add them?"),
        back: face("Multiply along the branches of one path (this and then that); add the results of different paths (one path or another)."),
      },
      {
        key: "without-replacement",
        sub: "tree-diagrams",
        kind: "fact",
        front: face("How does taking items without replacement change the second set of branches?"),
        back: face("There is one item fewer in total, and one fewer of the kind already taken, so the second-stage probabilities change."),
      },
      {
        key: "at-least-one",
        sub: "tree-diagrams",
        kind: "qa",
        front: face("The probability of rain on any day is 0.3, independently. Find the probability of rain on at least one of two days."),
        back: face(["1 − P(no rain on either day) = ", m("1 − 0.7", sup("2"), " = 1 − 0.49 = 0.51"), "."]),
      },
    ]),
  ];
}
