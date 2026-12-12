import { frac, m, sup, v } from "../../learning/build";
import { LEARNING_CONTENT_VERSION, type MarkPoint, type PartScheme } from "../../learning/model";
import type { Inline } from "../../mcq/model";
import type { PaperScheme } from "./model";

/*
 * The mathematics sample mark scheme, typed (option B prototype). Source: PapaCambridge's own
 * SYNTHETIC sample mark scheme ("sample-maths-ms"). Loaded only when a student checks a part.
 *
 * Each part's marks are split into points the student can tick (M method, A accuracy, B
 * independent), following the sample scheme's guidance. Where the sample scheme gave one method mark
 * for a part worth more (5(a), 9, 11(a)), the remaining accuracy and method marks are written out
 * here so the points add up to the part's marks; a proofreader checks these against the PDF.
 */

const x = v("x");
const pt = (id: string, marks: number, c: Inline[], extra: Pick<MarkPoint, "accept" | "reject"> = {}): MarkPoint => ({ id, marks, c, ...extra });
const part = (partId: string, max: number, answer: Inline[], points: MarkPoint[]): PartScheme => ({ partId, max, answer, points });

export const MATHS_SAMPLE_SCHEME: PaperScheme = {
  paperId: "caie/igcse/mathematics-0580/2025-mj-42",
  version: LEARNING_CONTENT_VERSION,
  notes: [
    "M: a method mark. A: an accuracy mark, which needs the method mark before it. B: a mark on its own.",
    "Give marks for correct working even when the final answer is wrong. oe: or equivalent.",
  ],
  parts: [
    part("1a", 2, [m("1", frac(["3"], ["20"]))], [
      pt("m1", 1, ["M1 for ", m(frac(["15"], ["20"]), " + ", frac(["8"], ["20"])), " or equivalent"]),
      pt("a1", 1, ["A1 for ", m("1", frac(["3"], ["20"])), " as a mixed number"]),
    ]),
    part("1b", 1, [m("4.82 × 10", sup("−4"))], [pt("b1", 1, ["B1 for ", m("4.82 × 10", sup("−4")), " (this answer only)"])]),
    part("2a", 2, [m(x, " = 6")], [
      pt("m1", 1, ["M1 for ", m("3", x, " = 18"), " or equivalent"]),
      pt("a1", 1, ["A1 for ", m(x, " = 6")]),
    ]),
    part("2b", 2, [m("2", x, sup("2"), " − 5", x, " − 12")], [
      pt("m1", 1, ["M1 for three of the four terms ", m("2", x, sup("2"), ", −8", x, ", +3", x, ", −12"), " correct"]),
      pt("a1", 1, ["A1 for ", m("2", x, sup("2"), " − 5", x, " − 12")]),
    ]),
    part("3a", 2, [m(x, " = −1"), " and ", m(x, " = 3")], [
      pt("b1", 1, ["B1 for ", m(x, " = −1")]),
      pt("b2", 1, ["B1 for ", m(x, " = 3")]),
    ]),
    part("3b", 2, [m(x, " = −0.6"), " and ", m(x, " = 3.6")], [
      pt("b1", 1, ["B1 for ", m(x, " = −0.6")], { accept: [["Values from −0.7 to −0.5, read from the graph"]] }),
      pt("b2", 1, ["B1 for ", m(x, " = 3.6")], { accept: [["Values from 3.5 to 3.7, read from the graph"]] }),
    ]),
    part("4a", 2, ["10 cm"], [
      pt("m1", 1, ["M1 for ", m("√(8", sup("2"), " + 6", sup("2"), ")"), " or equivalent"]),
      pt("a1", 1, ["A1 for 10"]),
    ]),
    part("4b", 2, ["36.9°"], [
      pt("m1", 1, ["M1 for ", m("tan ", x, " = ", frac(["6"], ["8"])), " or equivalent"]),
      pt("a1", 1, ["A1 for 36.9"], { accept: [["36.86… rounded to 36.9"]] }),
    ]),
    part("5a", 4, ["12.1 minutes"], [
      pt("m1", 1, ["M1 for the midpoints 2.5, 7.5, 12.5, 17.5 and 25"]),
      pt("m2", 1, ["M1 for ", m("Σ", v("f"), x, " = 425")]),
      pt("m3", 1, ["M1 for dividing by 35"]),
      pt("a1", 1, ["A1 for 12.1"], { accept: [["12.14…"]] }),
    ]),
    part("5b", 1, ["The exact times are not known"], [
      pt("b1", 1, ["B1 for the exact times are not known, or equivalent"], { accept: [["The midpoints of the groups are used"]] }),
    ]),
    part("6a", 2, [m(frac(["3"], ["9"])), ", ", m(frac(["6"], ["9"])), ", ", m(frac(["4"], ["9"])), ", ", m(frac(["5"], ["9"]))], [
      pt("b1", 1, ["B1 for (i) ", m(frac(["3"], ["9"])), " and (ii) ", m(frac(["6"], ["9"])), " after red"], { accept: [["Equivalent fractions or decimals"]] }),
      pt("b2", 1, ["B1 for (iii) ", m(frac(["4"], ["9"])), " and (iv) ", m(frac(["5"], ["9"])), " after blue"], { accept: [["Equivalent fractions or decimals"]] }),
    ]),
    part("6b", 3, [m(frac(["7"], ["15"]))], [
      pt("m1", 1, ["M1 for ", m(frac(["4"], ["10"]), " × ", frac(["3"], ["9"])), " or ", m(frac(["6"], ["10"]), " × ", frac(["5"], ["9"]))]),
      pt("m2", 1, ["M1 for adding both products"]),
      pt("a1", 1, ["A1 for ", m(frac(["7"], ["15"])), " or equivalent"], { accept: [[m(frac(["42"], ["90"]))], ["0.467"]] }),
    ]),
    part("7", 3, [m(x, " = 4"), ", ", m(v("y"), " = 2")], [
      pt("m1", 1, ["M1 for eliminating one of the letters"]),
      pt("a1", 1, ["A1 for ", m(x, " = 4")]),
      pt("a2", 1, ["A1 for ", m(v("y"), " = 2")]),
    ]),
    part("8a", 2, [m("4", v("n"), " + 3")], [
      pt("b1", 1, ["B1 for ", m("4", v("n"), " + ", v("k")), ", for any number ", m(v("k"))]),
      pt("b2", 1, ["B1 for ", m(v("k"), " = 3"), ", giving ", m("4", v("n"), " + 3")]),
    ]),
    part("8b", 1, ["No: ", m("4", v("n"), " + 3 = 101"), " gives ", m(v("n"), " = 24.5")], [
      pt("b1", 1, ["B1 for No, with a reason: ", m("4", v("n"), " + 3 = 101"), " gives ", m(v("n"), " = 24.5"), ", which is not a whole number"], {
        accept: [["98 is not a multiple of 4"]],
        reject: [["No, without a reason"]],
      }),
    ]),
    part("9", 3, [m("28.3 cm", sup("2"))], [
      pt("m1", 1, ["M1 for ", m(frac(["40"], ["360"]), " × π × 9", sup("2"))]),
      pt("a1", 1, ["A1 for ", m("9π"), " or 28.27… seen"]),
      pt("a2", 1, ["A1 for 28.3"]),
    ]),
    part("10a", 2, [m("3", x, "(2", x, " − 3)")], [
      pt("b1", 1, ["B1 for a common factor taken out, such as ", m("3(2", x, sup("2"), " − 3", x, ")"), " or ", m(x, "(6", x, " − 9)"), ", or the full answer"]),
      pt("b2", 1, ["B1 for ", m("3", x, "(2", x, " − 3)"), " fully factorised"]),
    ]),
    part("10b", 2, [m(v("r"), " = √(", v("A"), " ÷ 4π)")], [
      pt("m1", 1, ["M1 for ", m(v("r"), sup("2"), " = ", v("A"), " ÷ 4π"), " or equivalent"]),
      pt("a1", 1, ["A1 for ", m(v("r"), " = √(", v("A"), " ÷ 4π)"), " or equivalent"]),
    ]),
    part("11a", 3, ["$30.00"], [
      pt("m1", 1, ["M1 for $33.60 as 112% of the price before the rise"]),
      pt("m2", 1, ["M1 for 33.60 ÷ 1.12, or 33.60 ÷ 112 × 100"]),
      pt("a1", 1, ["A1 for 30.00"], { accept: [["$30"]] }),
    ]),
    part("11b", 2, [m("3 × 10", sup("7"))], [
      pt("m1", 1, ["M1 for ", m("3 × 10", sup(v("k"))), ", for any ", m(v("k"))]),
      pt("a1", 1, ["A1 for ", m("3 × 10", sup("7"))]),
    ]),
  ],
};
