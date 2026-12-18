import { face, frac, m, sqrt, sub, sup, v } from "../build";
import type { FlashcardDeck } from "../model";
import { demoDeck, type DemoCard } from "./deck";

/*
 * Demo flashcards: Mathematics 9709 (AS & A Level, pure mathematics and probability and statistics).
 * ORIGINAL SYNTHETIC cards for reviewing the flashcards feature, on the shared sample topic tree; not
 * any exam board's content, not reviewed by a teacher or examiner, and not endorsed by anyone.
 */

const SUBJECT = "caie/as-a-level/mathematics-9709";
const deck = (topic: string, title: string, cards: readonly DemoCard[]) => demoDeck(SUBJECT, "maths", topic, title, cards);

const x = v("x");
const y = v("y");
const n = v("n");
const theta = v("θ");

export function maths9709Decks(): FlashcardDeck[] {
  return [
    deck("algebra", "Algebra", [
      {
        key: "binomial",
        sub: "expressions-and-formulae",
        kind: "formula",
        front: face(["Write the first four terms of the expansion of ", m("(1 + ", x, ")", sup(n)), "."]),
        back: face(["For a positive integer ", m(n), " the series stops after the ", m(x, sup(n)), " term; for other ", m(n), " it is infinite and valid for ", m("|", x, "| < 1"), "."], {
          math: {
            c: ["(1 + ", x, ")", sup(n), " = 1 + ", n, x, " + ", frac([n, "(", n, " − 1)"], ["2!"]), x, sup("2"), " + ", frac([n, "(", n, " − 1)(", n, " − 2)"], ["3!"]), x, sup("3"), " + …"],
            speak:
              "1 plus x, to the power n, equals 1 plus n x, plus n times n minus 1 over 2 factorial x squared, plus n times n minus 1 times n minus 2 over 3 factorial x cubed, and so on",
          },
        }),
      },
      {
        key: "independent-term",
        sub: "expressions-and-formulae",
        kind: "qa",
        front: face(["Find the term independent of ", m(x), " in the expansion of ", m("(", x, " + ", frac(["2"], [x]), ")", sup("6")), "."]),
        back: face(["Take ", m(x), " from 3 brackets and ", m(frac(["2"], [x])), " from the other 3, so the powers of ", m(x), " cancel."], {
          math: {
            c: [sup("6"), "C", sub("3"), " × ", x, sup("3"), " × (", frac(["2"], [x]), ")", sup("3"), " = 20 × 8 = 160"],
            speak: "6 C 3 times x cubed times, 2 over x, cubed, equals 20 times 8, equals 160",
          },
        }),
      },
      {
        key: "partial-fractions",
        sub: "expressions-and-formulae",
        kind: "qa",
        front: face(["Express ", m(frac(["5", x, " + 1"], ["(", x, " − 1)(", x, " + 2)"])), " in partial fractions."]),
        back: face(
          ["Write ", m("5", x, " + 1 = ", v("A"), "(", x, " + 2) + ", v("B"), "(", x, " − 1)"), ". Putting ", m(x, " = 1"), " gives ", m(v("A"), " = 2"), "; ", m(x, " = −2"), " gives ", m(v("B"), " = 3"), "."],
          { math: { c: [frac(["2"], [x, " − 1"]), " + ", frac(["3"], [x, " + 2"])], speak: "2 over x minus 1, plus 3 over x plus 2" } },
        ),
      },
      {
        key: "modulus",
        sub: "expressions-and-formulae",
        kind: "definition",
        front: face(["What does ", m("|", x, "|"), " mean, and how do you sketch ", m(y, " = |f(", x, ")|"), " from ", m(y, " = f(", x, ")"), "?"]),
        back: face([
          m("|", x, "|"),
          " is the size of ",
          m(x),
          " without its sign, so ",
          m("|−3| = 3"),
          ". Reflect any part of ",
          m(y, " = f(", x, ")"),
          " that lies below the ",
          m(x),
          "-axis in the ",
          m(x),
          "-axis.",
        ]),
      },
      {
        key: "discriminant",
        sub: "equations",
        kind: "fact",
        front: face(["What does the discriminant ", m(v("b"), sup("2"), " − 4", v("a"), v("c")), " tell you about the roots of ", m(v("a"), x, sup("2"), " + ", v("b"), x, " + ", v("c"), " = 0"), "?"]),
        back: face("Positive: two distinct real roots. Zero: one repeated real root. Negative: no real roots."),
      },
      {
        key: "touches-axis",
        sub: "equations",
        kind: "qa",
        front: face(["Find the positive value of ", m(v("k")), " for which the curve ", m(y, " = ", x, sup("2"), " + ", v("k"), x, " + 9"), " touches the ", m(x), "-axis."]),
        back: face(["Touching means a repeated root, so the discriminant is zero: ", m(v("k"), sup("2"), " − 36 = 0"), ", giving ", m(v("k"), " = 6"), "."]),
      },
      {
        key: "disguised-quadratic",
        sub: "equations",
        kind: "qa",
        front: face(["Solve ", m(x, sup("4"), " − 5", x, sup("2"), " + 4 = 0"), "."]),
        back: face(["Let ", m(v("u"), " = ", x, sup("2")), ": ", m("(", v("u"), " − 1)(", v("u"), " − 4) = 0"), ", so ", m(x, sup("2"), " = 1"), " or ", m(x, sup("2"), " = 4"), ", giving ", m(x, " = ±1"), " or ", m(x, " = ±2"), "."]),
      },
      {
        key: "quadratic-inequality",
        sub: "inequalities",
        kind: "qa",
        front: face(["Solve ", m(x, sup("2"), " − 2", x, " − 15 > 0"), "."]),
        back: face([m("(", x, " − 5)(", x, " + 3) > 0"), ". The curve is above the ", m(x), "-axis outside its roots, so ", m(x, " < −3"), " or ", m(x, " > 5"), "."]),
      },
      {
        key: "no-real-roots",
        sub: "inequalities",
        kind: "qa",
        front: face(["Find the values of ", m(v("k")), " for which ", m(x, sup("2"), " + ", v("k"), x, " + 4 = 0"), " has no real roots."]),
        back: face(["The discriminant must be negative: ", m(v("k"), sup("2"), " − 16 < 0"), ", so ", m("−4 < ", v("k"), " < 4"), "."]),
      },
      {
        key: "modulus-inequality",
        sub: "inequalities",
        kind: "qa",
        front: face(["Solve ", m("|", x, " − 2| < 3"), "."]),
        back: face([m("−3 < ", x, " − 2 < 3"), ", so ", m("−1 < ", x, " < 5"), "."]),
      },
      {
        key: "arithmetic-sum",
        sub: "sequences",
        kind: "formula",
        front: face(["Write the sum of the first ", m(n), " terms of an arithmetic progression with first term ", m(v("a")), " and common difference ", m(v("d")), "."]),
        back: face(["Equivalently ", m(frac([n], ["2"]), "(", v("a"), " + ", v("l"), ")"), ", where ", m(v("l")), " is the last term."], {
          math: { c: [v("S"), sub(n), " = ", frac([n], ["2"]), "(2", v("a"), " + (", n, " − 1)", v("d"), ")"], speak: "S n equals n over 2, times, 2 a plus, n minus 1, times d" },
        }),
      },
      {
        key: "geometric-sum",
        sub: "sequences",
        kind: "formula",
        front: face(["Write the sum of the first ", m(n), " terms of a geometric progression, and its sum to infinity."]),
        back: face(["The sum to infinity exists only when ", m("|", v("r"), "| < 1"), "."], {
          math: {
            c: [v("S"), sub(n), " = ", frac([v("a"), "(1 − ", v("r"), sup(n), ")"], ["1 − ", v("r")]), ",   ", v("S"), sub("∞"), " = ", frac([v("a")], ["1 − ", v("r")])],
            speak: "S n equals a times, 1 minus r to the n, over 1 minus r. S infinity equals a over 1 minus r",
          },
        }),
      },
      {
        key: "arithmetic-question",
        sub: "sequences",
        kind: "qa",
        front: face("Find the sum of the first 20 terms of the arithmetic series 5 + 8 + 11 + …"),
        back: face([m(v("S"), sub("20"), " = ", frac(["20"], ["2"]), "(2 × 5 + 19 × 3) = 10 × 67 = 670")]),
      },
      {
        key: "sum-to-infinity",
        sub: "sequences",
        kind: "qa",
        front: face(["A geometric series has first term 12 and common ratio ", m(frac(["1"], ["3"])), ". Find its sum to infinity."]),
        back: face([m(v("S"), sub("∞"), " = ", frac(["12"], ["1 − ", frac(["1"], ["3"])]), " = 12 ÷ ", frac(["2"], ["3"]), " = 18")]),
      },
    ]),
    deck("functions-and-graphs", "Functions and graphs", [
      {
        key: "domain-range",
        sub: "function-notation",
        kind: "definition",
        front: face("What are the domain and the range of a function?"),
        back: face("The domain is the set of input values allowed; the range is the set of output values the function produces from that domain."),
      },
      {
        key: "composite",
        sub: "function-notation",
        kind: "qa",
        front: face([m("f(", x, ") = 2", x, " + 1"), " and ", m("g(", x, ") = ", x, sup("2")), ". Find ", m("fg(", x, ")"), " and ", m("gf(", x, ")"), "."]),
        back: face([m("fg(", x, ") = f(", x, sup("2"), ") = 2", x, sup("2"), " + 1"), " and ", m("gf(", x, ") = (2", x, " + 1)", sup("2")), ". The function on the right is applied first."]),
      },
      {
        key: "inverse",
        sub: "function-notation",
        kind: "qa",
        front: face(["Find ", m("f", sup("−1"), "(", x, ")"), " when ", m("f(", x, ") = ", frac(["3", x, " − 2"], ["5"])), "."]),
        back: face(["Write ", m(y, " = ", frac(["3", x, " − 2"], ["5"])), " and make ", m(x), " the subject: ", m(x, " = ", frac(["5", y, " + 2"], ["3"])), "."], {
          math: { c: ["f", sup("−1"), "(", x, ") = ", frac(["5", x, " + 2"], ["3"])], speak: "f inverse of x equals 5 x plus 2, over 3" },
        }),
      },
      {
        key: "one-one",
        sub: "function-notation",
        kind: "fact",
        front: face("Which functions have an inverse, and how is the graph of the inverse related to the original graph?"),
        back: face(["Only one-one functions. The graph of ", m(y, " = f", sup("−1"), "(", x, ")"), " is the reflection of ", m(y, " = f(", x, ")"), " in the line ", m(y, " = ", x), "."]),
      },
      {
        key: "intersection",
        sub: "straight-line-graphs",
        kind: "qa",
        front: face(["Find where the lines ", m(y, " = 2", x, " − 1"), " and ", m(y, " = 5 − ", x), " meet."]),
        back: face(["Set them equal: ", m("2", x, " − 1 = 5 − ", x), " gives ", m(x, " = 2"), " and ", m(y, " = 3"), ", so they meet at (2, 3)."]),
      },
      {
        key: "gradient-intercept",
        sub: "straight-line-graphs",
        kind: "qa",
        front: face(["Find the gradient and the ", m(y), "-intercept of the line ", m("3", x, " + 4", y, " = 12"), "."]),
        back: face(["Rearrange: ", m(y, " = −", frac(["3"], ["4"]), x, " + 3"), ". The gradient is ", m("−", frac(["3"], ["4"])), " and the ", m(y), "-intercept is 3."]),
      },
      {
        key: "complete-square",
        sub: "quadratic-graphs",
        kind: "qa",
        front: face(["Write ", m(x, sup("2"), " − 6", x, " + 11"), " in the form ", m("(", x, " − ", v("a"), ")", sup("2"), " + ", v("b")), ", and give the vertex of its graph."]),
        back: face([m("(", x, " − 3)", sup("2"), " + 2"), ", since ", m("(", x, " − 3)", sup("2"), " = ", x, sup("2"), " − 6", x, " + 9"), ". The vertex (minimum point) is (3, 2)."]),
      },
      {
        key: "vertex",
        sub: "quadratic-graphs",
        kind: "fact",
        front: face(["For ", m(y, " = ", v("p"), "(", x, " + ", v("q"), ")", sup("2"), " + ", v("r")), " with ", m(v("p"), " > 0"), ", where is the vertex and what is the range?"]),
        back: face(["The vertex is the minimum point ", m("(−", v("q"), ", ", v("r"), ")"), ", so the range is ", m(y, " ≥ ", v("r")), ". The axis of symmetry is ", m(x, " = −", v("q")), "."]),
      },
      {
        key: "read-quadratic",
        sub: "quadratic-graphs",
        kind: "diagram",
        front: face(["The curve is ", m(y, " = ", x, sup("2"), " + ", v("b"), x, " + ", v("c")), ". Find ", m(v("b")), " and ", m(v("c")), "."], {
          figure: {
            fig: {
              kind: "graph",
              x: { label: "x", min: -1, max: 5, step: 1 },
              y: { label: "y", min: -2, max: 4, step: 1 },
              series: [
                {
                  points: [
                    [0, 3],
                    [0.5, 1.25],
                    [1, 0],
                    [1.5, -0.75],
                    [2, -1],
                    [2.5, -0.75],
                    [3, 0],
                    [3.5, 1.25],
                    [4, 3],
                  ],
                  style: "smooth",
                },
              ],
            },
            alt: "A U-shaped curve on a grid with x from −1 to 5 and y from −2 to 4. It passes through (0, 3), crosses the x-axis at (1, 0) and (3, 0), has its lowest point at (2, −1) and passes through (4, 3).",
          },
        }),
        back: face(["The roots 1 and 3 give ", m(y, " = (", x, " − 1)(", x, " − 3) = ", x, sup("2"), " − 4", x, " + 3"), ", so ", m(v("b"), " = −4"), " and ", m(v("c"), " = 3"), "."]),
      },
      {
        key: "power-rule",
        sub: "gradients-and-areas",
        kind: "formula",
        front: face(["Differentiate ", m(x, sup(n)), " with respect to ", m(x), "."]),
        back: face(["For example, ", m(frac(["d"], ["d", x]), "(5", x, sup("4"), ") = 20", x, sup("3")), "."], {
          math: { c: [frac(["d"], ["d", x]), "(", x, sup(n), ") = ", n, x, sup(n, " − 1")], speak: "d by d x of x to the n equals n x to the n minus 1" },
        }),
      },
      {
        key: "stationary-points",
        sub: "gradients-and-areas",
        kind: "qa",
        front: face(["Find the stationary points of ", m(y, " = ", x, sup("3"), " − 3", x, sup("2"), " − 9", x, " + 2"), " and their nature."]),
        back: face([
          m(frac(["d", y], ["d", x]), " = 3", x, sup("2"), " − 6", x, " − 9 = 3(", x, " + 1)(", x, " − 3)"),
          ". Since ",
          m(frac(["d", sup("2"), y], ["d", x, sup("2")]), " = 6", x, " − 6"),
          ", (−1, 7) is a maximum and (3, −25) is a minimum.",
        ]),
      },
      {
        key: "integrate-power",
        sub: "gradients-and-areas",
        kind: "formula",
        front: face(["Integrate ", m(x, sup(n)), " with respect to ", m(x), ", where ", m(n, " ≠ −1"), "."]),
        back: face("Add 1 to the power, divide by the new power, and add a constant.", {
          math: {
            c: ["∫", x, sup(n), " d", x, " = ", frac([x, sup(n, " + 1")], [n, " + 1"]), " + ", v("c")],
            speak: "the integral of x to the n, d x, equals x to the n plus 1 over n plus 1, plus c",
          },
        }),
      },
      {
        key: "area-under-curve",
        sub: "gradients-and-areas",
        kind: "qa",
        front: face(["Find the area between ", m(y, " = 3", x, sup("2"), " + 2"), ", the ", m(x), "-axis and the lines ", m(x, " = 0"), " and ", m(x, " = 2"), "."]),
        back: face(["Integrate to get ", m("[", x, sup("3"), " + 2", x, "]"), ", then evaluate from 0 to 2: (8 + 4) − 0 = 12 square units."]),
      },
    ]),
    deck("coordinate-geometry", "Coordinate geometry", [
      {
        key: "exact-distance",
        sub: "distance-and-midpoint",
        kind: "qa",
        front: face("Find the exact distance between A(−2, 3) and B(4, −1)."),
        back: face([m("AB = ", sqrt(["6", sup("2"), " + 4", sup("2")]), " = ", sqrt(["52"]), " = 2", sqrt(["13"])), "."]),
      },
      {
        key: "circle-equation",
        sub: "distance-and-midpoint",
        kind: "formula",
        front: face(["Write the equation of a circle with centre ", m("(", v("a"), ", ", v("b"), ")"), " and radius ", m(v("r")), "."]),
        back: face(["Every point ", m("(", x, ", ", y, ")"), " on it is a distance ", m(v("r")), " from the centre, and Pythagoras' theorem gives the equation."], {
          math: { c: ["(", x, " − ", v("a"), ")", sup("2"), " + (", y, " − ", v("b"), ")", sup("2"), " = ", v("r"), sup("2")], speak: "x minus a, squared, plus y minus b, squared, equals r squared" },
        }),
      },
      {
        key: "circle-centre",
        sub: "distance-and-midpoint",
        kind: "qa",
        front: face(["Find the centre and radius of the circle ", m(x, sup("2"), " + ", y, sup("2"), " − 6", x, " + 4", y, " − 12 = 0"), "."]),
        back: face(["Complete the square in ", m(x), " and in ", m(y), ": ", m("(", x, " − 3)", sup("2"), " + (", y, " + 2)", sup("2"), " = 25"), ". Centre (3, −2), radius 5."]),
      },
      {
        key: "diameter-circle",
        sub: "distance-and-midpoint",
        kind: "qa",
        front: face("A(1, 2) and B(7, 10) are the ends of a diameter of a circle. Find the equation of the circle."),
        back: face(["The centre is the midpoint (4, 6) and the radius is half of AB = 10, so ", m("(", x, " − 4)", sup("2"), " + (", y, " − 6)", sup("2"), " = 25"), "."]),
      },
      {
        key: "general-form",
        sub: "equation-of-a-line",
        kind: "qa",
        front: face(["Find the equation of the line through (−1, 4) and (3, −4), in the form ", m(v("a"), x, " + ", v("b"), y, " + ", v("c"), " = 0"), "."]),
        back: face(["The gradient is ", m(frac(["−8"], ["4"]), " = −2"), ", so ", m(y, " − 4 = −2(", x, " + 1)"), ", which gives ", m("2", x, " + ", y, " − 2 = 0"), "."]),
      },
      {
        key: "gradient-angle",
        sub: "equation-of-a-line",
        kind: "fact",
        front: face(["How is the gradient of a straight line related to the angle ", m(theta), " it makes with the positive ", m(x), "-axis?"]),
        back: face([m(v("m"), " = tan ", theta), ", with ", m(theta), " measured anticlockwise from the positive ", m(x), "-axis. For example, a line at 45° has gradient 1."]),
      },
      {
        key: "line-meets-circle",
        sub: "equation-of-a-line",
        kind: "fact",
        front: face("How do you find where a line meets a circle, and how can you tell if the line is a tangent?"),
        back: face("Substitute the line into the circle's equation to get a quadratic. Two roots: two points. A repeated root (discriminant zero): a tangent. No real roots: they do not meet."),
      },
      {
        key: "meeting-points",
        sub: "equation-of-a-line",
        kind: "qa",
        front: face(["Find where the line ", m(y, " = ", x, " + 1"), " meets the circle ", m(x, sup("2"), " + ", y, sup("2"), " = 13"), "."]),
        back: face([m(x, sup("2"), " + (", x, " + 1)", sup("2"), " = 13"), " gives ", m(x, sup("2"), " + ", x, " − 6 = 0"), ", so ", m(x, " = 2"), " or ", m(x, " = −3"), ": the points (2, 3) and (−3, −2)."]),
      },
      {
        key: "perpendicular-check",
        sub: "parallel-and-perpendicular-lines",
        kind: "qa",
        front: face(["Show that the lines ", m("2", x, " + 3", y, " = 6"), " and ", m("3", x, " − 2", y, " = 1"), " are perpendicular."]),
        back: face(["Their gradients are ", m("−", frac(["2"], ["3"])), " and ", m(frac(["3"], ["2"])), ", and ", m("−", frac(["2"], ["3"]), " × ", frac(["3"], ["2"]), " = −1"), ", so the lines are perpendicular."]),
      },
      {
        key: "perpendicular-gradient",
        sub: "parallel-and-perpendicular-lines",
        kind: "qa",
        front: face(["Find the gradient of a line perpendicular to ", m("2", x, " − 5", y, " = 7"), "."]),
        back: face([m(y, " = ", frac(["2"], ["5"]), x, " − ", frac(["7"], ["5"])), " has gradient ", m(frac(["2"], ["5"])), ", so the perpendicular gradient is ", m("−", frac(["5"], ["2"])), "."]),
      },
      {
        key: "perpendicular-bisector",
        sub: "parallel-and-perpendicular-lines",
        kind: "qa",
        front: face("Find the equation of the perpendicular bisector of A(2, 1) and B(6, 9)."),
        back: face([
          "The midpoint is (4, 5) and AB has gradient 2, so use gradient ",
          m("−", frac(["1"], ["2"])),
          ": ",
          m(y, " − 5 = −", frac(["1"], ["2"]), "(", x, " − 4)"),
          ", or ",
          m(x, " + 2", y, " = 14"),
          ".",
        ]),
      },
      {
        key: "tangent-to-circle",
        sub: "parallel-and-perpendicular-lines",
        kind: "qa",
        front: face(["Find the equation of the tangent to ", m(x, sup("2"), " + ", y, sup("2"), " = 25"), " at the point (3, 4)."]),
        back: face([
          "The radius to (3, 4) has gradient ",
          m(frac(["4"], ["3"])),
          ", so the tangent has gradient ",
          m("−", frac(["3"], ["4"])),
          ": ",
          m(y, " − 4 = −", frac(["3"], ["4"]), "(", x, " − 3)"),
          ", or ",
          m("3", x, " + 4", y, " = 25"),
          ".",
        ]),
      },
    ]),
    deck("trigonometry", "Trigonometry", [
      {
        key: "exact-values",
        sub: "right-angled-triangles",
        kind: "fact",
        front: face("State the exact values of sin 30°, cos 30° and tan 60°."),
        back: face([m("sin 30° = ", frac(["1"], ["2"])), ", ", m("cos 30° = ", frac([sqrt(["3"])], ["2"])), " and ", m("tan 60° = ", sqrt(["3"])), "."]),
      },
      {
        key: "exact-triangle",
        sub: "right-angled-triangles",
        kind: "diagram",
        front: face(["Use the triangle to find the exact values of ", m("sin ", v("x")), " and ", m("cos ", v("x")), ", and the angle ", m(v("x")), "."], {
          figure: {
            fig: { kind: "right-triangle", vertices: ["P", "Q", "R"], base: "1", height: "√3", angle: "x" },
            alt: "Right-angled triangle PQR with the right angle at Q. The base PQ is 1 unit and the vertical side QR is root 3 units. The angle at P is marked x.",
          },
        }),
        back: face([
          "PR = ",
          m(sqrt(["1 + 3"]), " = 2"),
          ", so ",
          m("sin ", v("x"), " = ", frac([sqrt(["3"])], ["2"])),
          ", ",
          m("cos ", v("x"), " = ", frac(["1"], ["2"])),
          " and ",
          m(v("x"), " = 60° = ", frac(["π"], ["3"])),
          " radians.",
        ]),
      },
      {
        key: "radian",
        sub: "right-angled-triangles",
        kind: "definition",
        front: face("What is one radian?"),
        back: face(["The angle at the centre of a circle made by an arc as long as the radius. ", m("π"), " radians = 180°."]),
      },
      {
        key: "arc-and-sector",
        sub: "right-angled-triangles",
        kind: "formula",
        front: face(["For a sector of radius ", m(v("r")), " and angle ", m(theta), " radians, write its arc length and its area."]),
        back: face(["Here ", m(theta), " must be in radians, not degrees."], {
          math: { c: [v("s"), " = ", v("r"), theta, ",   ", v("A"), " = ", frac(["1"], ["2"]), v("r"), sup("2"), theta], speak: "s equals r theta; A equals one half r squared theta" },
        }),
      },
      {
        key: "sector",
        sub: "right-angled-triangles",
        kind: "qa",
        front: face("A sector has radius 8 cm and angle 0.75 radians. Find its arc length and its area."),
        back: face([m(v("s"), " = 8 × 0.75 = 6"), " cm and ", m(v("A"), " = ", frac(["1"], ["2"]), " × 8", sup("2"), " × 0.75 = 24"), " cm²."]),
      },
      {
        key: "pythagorean-identity",
        sub: "sine-and-cosine-rules",
        kind: "formula",
        front: face(["State the identity linking ", m("sin ", theta), " and ", m("cos ", theta), "."]),
        back: face("It holds for every angle, and follows from Pythagoras' theorem on a circle of radius 1.", {
          math: { c: ["sin", sup("2"), theta, " + cos", sup("2"), theta, " = 1"], speak: "sine squared theta plus cosine squared theta equals 1" },
        }),
      },
      {
        key: "tan-identity",
        sub: "sine-and-cosine-rules",
        kind: "formula",
        front: face(["Write ", m("tan ", theta), " in terms of ", m("sin ", theta), " and ", m("cos ", theta), "."]),
        back: face(["Valid wherever ", m("cos ", theta, " ≠ 0"), "."], {
          math: { c: ["tan ", theta, " = ", frac(["sin ", theta], ["cos ", theta])], speak: "tan theta equals sine theta over cosine theta" },
        }),
      },
      {
        key: "solve-sine",
        sub: "sine-and-cosine-rules",
        kind: "qa",
        front: face(["Solve ", m("sin ", theta, " = 0.5"), " for ", m("0° ≤ ", theta, " ≤ 360°"), "."]),
        back: face([m(theta, " = 30°"), " or ", m(theta, " = 180° − 30° = 150°"), ": sine is positive in the first and second quadrants."]),
      },
      {
        key: "trig-quadratic",
        sub: "sine-and-cosine-rules",
        kind: "qa",
        front: face(["Solve ", m("2 sin", sup("2"), theta, " − sin ", theta, " − 1 = 0"), " for ", m("0° ≤ ", theta, " ≤ 360°"), "."]),
        back: face([
          m("(2 sin ", theta, " + 1)(sin ", theta, " − 1) = 0"),
          ". ",
          m("sin ", theta, " = 1"),
          " gives 90°; ",
          m("sin ", theta, " = −", frac(["1"], ["2"])),
          " gives 210° and 330°.",
        ]),
      },
      {
        key: "obtuse-angle",
        sub: "sine-and-cosine-rules",
        kind: "qa",
        front: face(["Given that ", m("sin ", theta, " = ", frac(["3"], ["5"])), " and ", m(theta), " is obtuse, find ", m("cos ", theta), " and ", m("tan ", theta), "."]),
        back: face([
          m("cos", sup("2"), theta, " = 1 − ", frac(["9"], ["25"]), " = ", frac(["16"], ["25"])),
          ". Cosine is negative for an obtuse angle, so ",
          m("cos ", theta, " = −", frac(["4"], ["5"])),
          " and ",
          m("tan ", theta, " = −", frac(["3"], ["4"])),
          ".",
        ]),
      },
      {
        key: "degrees-radians",
        sub: "bearings",
        kind: "qa",
        front: face(["Convert 135° to radians, and ", m(frac(["5π"], ["6"])), " radians to degrees."]),
        back: face([
          "Multiply by ",
          m(frac(["π"], ["180"])),
          ": ",
          m("135° = ", frac(["3π"], ["4"])),
          ". Multiply by ",
          m(frac(["180"], ["π"])),
          ": ",
          m(frac(["5π"], ["6"]), " = 150°"),
          ".",
        ]),
      },
      {
        key: "bearing-cosine-rule",
        sub: "bearings",
        kind: "qa",
        front: face("A boat sails 5 km due north, then 8 km on a bearing of 060°. How far is it from its start, to 3 significant figures?"),
        back: face([
          "The angle between the two legs is 180° − 60° = 120°, so ",
          m(v("d"), sup("2"), " = 5", sup("2"), " + 8", sup("2"), " − 2 × 5 × 8 cos 120° = 129"),
          " and ",
          m(v("d"), " = 11.4"),
          " km.",
        ]),
      },
      {
        key: "exact-bearing",
        sub: "bearings",
        kind: "qa",
        front: face(["B is 6 km east and ", m("6", sqrt(["3"])), " km north of A. Find the distance AB and the bearing of B from A."]),
        back: face([
          "AB = ",
          m(sqrt(["36 + 108"]), " = 12"),
          " km. The angle from north has ",
          m("tan ", theta, " = ", frac(["6"], ["6", sqrt(["3"])]), " = ", frac(["1"], [sqrt(["3"])])),
          ", so ",
          m(theta, " = 30°"),
          " and the bearing is 030°.",
        ]),
      },
    ]),
    deck("probability", "Probability", [
      {
        key: "combinations",
        sub: "single-events",
        kind: "formula",
        front: face(["Write the number of ways to choose ", m(v("r")), " objects from ", m(n), " when order does not matter."]),
        back: face(["If order matters, there are ", m(frac([n, "!"], ["(", n, " − ", v("r"), ")!"])), " arrangements (permutations) instead."], {
          math: {
            c: [sup(n), "C", sub(v("r")), " = ", frac([n, "!"], [v("r"), "!(", n, " − ", v("r"), ")!"])],
            speak: "n C r equals n factorial over, r factorial times n minus r factorial",
          },
        }),
      },
      {
        key: "order-matters",
        sub: "single-events",
        kind: "fact",
        front: face("When should you count with permutations rather than combinations?"),
        back: face("Use permutations when the order matters (arrangements, rankings); use combinations when only the selection matters (teams, committees)."),
      },
      {
        key: "repeated-letters",
        sub: "single-events",
        kind: "qa",
        front: face("How many different arrangements are there of the six letters of the word LETTER?"),
        back: face(["There are two Es and two Ts, so ", m(frac(["6!"], ["2! × 2!"]), " = ", frac(["720"], ["4"]), " = 180"), "."]),
      },
      {
        key: "team",
        sub: "single-events",
        kind: "qa",
        front: face("A team of 4 is chosen from 6 men and 5 women. How many different teams contain exactly 2 women?"),
        back: face("Choose 2 of the 5 women in 10 ways and 2 of the 6 men in 15 ways: 10 × 15 = 150 teams."),
      },
      {
        key: "conditional",
        sub: "combined-events",
        kind: "formula",
        front: face(["Write the formula for the conditional probability ", m("P(", v("A"), " | ", v("B"), ")"), "."]),
        back: face(["The probability of ", m(v("A")), " given that ", m(v("B")), " has happened."], {
          math: { c: ["P(", v("A"), " | ", v("B"), ") = ", frac(["P(", v("A"), " ∩ ", v("B"), ")"], ["P(", v("B"), ")"])], speak: "P of A given B equals P of A and B, over P of B" },
        }),
      },
      {
        key: "mutually-exclusive",
        sub: "combined-events",
        kind: "definition",
        front: face("What are mutually exclusive events?"),
        back: face(["Events that cannot happen together: ", m("P(", v("A"), " ∩ ", v("B"), ") = 0"), ", so ", m("P(", v("A"), " ∪ ", v("B"), ") = P(", v("A"), ") + P(", v("B"), ")"), "."]),
      },
      {
        key: "independence",
        sub: "combined-events",
        kind: "qa",
        front: face([
          m("P(", v("A"), ") = 0.5"),
          ", ",
          m("P(", v("B"), ") = 0.4"),
          " and ",
          m("P(", v("A"), " ∩ ", v("B"), ") = 0.2"),
          ". Find ",
          m("P(", v("A"), " | ", v("B"), ")"),
          ". Are ",
          m(v("A")),
          " and ",
          m(v("B")),
          " independent?",
        ]),
        back: face([
          m("P(", v("A"), " | ", v("B"), ") = ", frac(["0.2"], ["0.4"]), " = 0.5"),
          ". This equals ",
          m("P(", v("A"), ")"),
          " (and 0.5 × 0.4 = 0.2), so ",
          m(v("A")),
          " and ",
          m(v("B")),
          " are independent.",
        ]),
      },
      {
        key: "late-tree",
        sub: "tree-diagrams",
        kind: "diagram",
        front: face("The tree shows the weather and whether a commuter is late. Find P(rain | late).", {
          figure: {
            fig: {
              kind: "tree",
              stages: ["Weather", "Arrival"],
              first: [
                { outcome: "Rain", p: "0.4" },
                { outcome: "No rain", p: "0.6" },
              ],
              second: [
                [
                  { outcome: "Late", p: "0.3" },
                  { outcome: "On time", p: "0.7" },
                ],
                [
                  { outcome: "Late", p: "0.1" },
                  { outcome: "On time", p: "0.9" },
                ],
              ],
            },
            alt: "A probability tree. Weather: Rain with probability 0.4, No rain with probability 0.6. After Rain, Arrival is Late 0.3 or On time 0.7. After No rain, it is Late 0.1 or On time 0.9.",
          },
        }),
        back: face(["P(late) = 0.4 × 0.3 + 0.6 × 0.1 = 0.18, so P(rain | late) = ", m(frac(["0.12"], ["0.18"]), " = ", frac(["2"], ["3"])), "."]),
      },
      {
        key: "binomial-conditions",
        sub: "tree-diagrams",
        kind: "fact",
        front: face(["When can a random variable ", m(v("X")), " be modelled by ", m("B(", n, ", ", v("p"), ")"), "?"]),
        back: face(["When there is a fixed number ", m(n), " of independent trials, each with two outcomes (success or failure) and the same probability ", m(v("p")), " of success."]),
      },
      {
        key: "binomial-formula",
        sub: "tree-diagrams",
        kind: "formula",
        front: face(["For ", m(v("X"), " ~ B(", n, ", ", v("p"), ")"), ", write the formula for ", m("P(", v("X"), " = ", v("r"), ")"), "."]),
        back: face(["For ", m(v("r"), " = 0, 1, …, ", n), ": the number of ways to place ", m(v("r")), " successes, times the probability of each such sequence."], {
          math: {
            c: ["P(", v("X"), " = ", v("r"), ") = ", sup(n), "C", sub(v("r")), " ", v("p"), sup(v("r")), "(1 − ", v("p"), ")", sup(n, " − ", v("r"))],
            speak: "P of X equals r equals n C r, times p to the r, times 1 minus p to the n minus r",
          },
        }),
      },
      {
        key: "binomial-question",
        sub: "tree-diagrams",
        kind: "qa",
        front: face(["Given ", m(v("X"), " ~ B(5, 0.2)"), ", find ", m("P(", v("X"), " = 2)"), " to 3 significant figures."]),
        back: face("10 × 0.04 × 0.512 = 0.2048, which is 0.205 to 3 significant figures.", {
          math: { c: ["P(", v("X"), " = 2) = ", sup("5"), "C", sub("2"), " × 0.2", sup("2"), " × 0.8", sup("3")], speak: "P of X equals 2 equals 5 C 2, times 0.2 squared, times 0.8 cubed" },
        }),
      },
      {
        key: "mean-variance",
        sub: "tree-diagrams",
        kind: "formula",
        front: face(["State the mean and the variance of ", m(v("X"), " ~ B(", n, ", ", v("p"), ")"), "."]),
        back: face("The standard deviation is the square root of the variance.", {
          math: { c: ["E(", v("X"), ") = ", n, v("p"), ",   Var(", v("X"), ") = ", n, v("p"), "(1 − ", v("p"), ")"], speak: "E of X equals n p; Var of X equals n p times, 1 minus p" },
        }),
      },
      {
        key: "mean-variance-question",
        sub: "tree-diagrams",
        kind: "qa",
        front: face(["Given ", m(v("X"), " ~ B(20, 0.3)"), ", find ", m("E(", v("X"), ")"), " and ", m("Var(", v("X"), ")"), "."]),
        back: face([m("E(", v("X"), ") = 20 × 0.3 = 6"), " and ", m("Var(", v("X"), ") = 20 × 0.3 × 0.7 = 4.2"), "."]),
      },
    ]),
  ];
}
