import { bar, face, frac, m, sqrt, sub, sup, v } from "../build";
import type { FlashcardDeck } from "../model";
import { demoDeck, type DemoCard } from "./deck";

/*
 * Demo flashcards: Physics 9702 (AS & A Level). ORIGINAL SYNTHETIC cards for reviewing the
 * flashcards feature, on the shared sample topic tree; not any exam board's content, not reviewed by
 * a teacher or examiner, and not endorsed by anyone.
 */

const SUBJECT = "caie/as-a-level/physics-9702";
const deck = (topic: string, title: string, cards: readonly DemoCard[]) => demoDeck(SUBJECT, "physics", topic, title, cards);

export function physics9702Decks(): FlashcardDeck[] {
  return [
    deck("motion", "Motion", [
      {
        key: "displacement",
        sub: "speed-and-velocity",
        kind: "definition",
        front: face("Define displacement."),
        back: face("The straight-line distance of an object from a reference point, in a specified direction. It is a vector quantity."),
      },
      {
        key: "boat",
        sub: "speed-and-velocity",
        kind: "qa",
        front: face("A boat heads due north at 4.0 m/s through water flowing due east at 3.0 m/s. What is its resultant velocity?"),
        back: face(["5.0 m/s at about 37° east of north: ", m(sqrt(["4.0", sup("2"), " + 3.0", sup("2")]), " = 5.0"), " and ", m("tan ", v("θ"), " = 3.0 ÷ 4.0"), "."]),
      },
      {
        key: "components",
        sub: "speed-and-velocity",
        kind: "formula",
        front: face("How do you resolve a vector F, at angle θ above the horizontal, into components?"),
        back: face("The components are perpendicular, so each can be treated on its own.", {
          math: {
            c: [v("F"), sub("h"), " = ", v("F"), " cos ", v("θ"), ",   ", v("F"), sub("v"), " = ", v("F"), " sin ", v("θ")],
            speak: "F h equals F cos theta, and F v equals F sin theta",
          },
        }),
      },
      {
        key: "suvat-no-s",
        sub: "acceleration",
        kind: "formula",
        front: face("Which equation of uniformly accelerated motion does not involve the displacement s?"),
        back: face("Like every equation of uniformly accelerated motion, it holds only for constant acceleration in a straight line.", {
          math: { c: [v("v"), " = ", v("u"), " + ", v("a"), v("t")], speak: "v equals u plus a t" },
        }),
      },
      {
        key: "suvat-no-v",
        sub: "acceleration",
        kind: "formula",
        front: face("Which equation of uniformly accelerated motion does not involve the final velocity v?"),
        back: face("u is the initial velocity, a the constant acceleration and t the time.", {
          math: { c: [v("s"), " = ", v("u"), v("t"), " + ", frac(["1"], ["2"]), v("a"), v("t"), sup("2")], speak: "s equals u t plus one half a t squared" },
        }),
      },
      {
        key: "suvat-no-t",
        sub: "acceleration",
        kind: "formula",
        front: face("Which equation of uniformly accelerated motion does not involve the time t?"),
        back: face("Useful for stopping distances, where the time is not given.", {
          math: { c: [v("v"), sup("2"), " = ", v("u"), sup("2"), " + 2", v("a"), v("s")], speak: "v squared equals u squared plus 2 a s" },
        }),
      },
      {
        key: "suvat-no-a",
        sub: "acceleration",
        kind: "formula",
        front: face("Which equation of uniformly accelerated motion does not involve the acceleration a?"),
        back: face("The average velocity is ½(u + v) because the acceleration is constant.", {
          math: { c: [v("s"), " = ", frac(["1"], ["2"]), "(", v("u"), " + ", v("v"), ")", v("t")], speak: "s equals one half of u plus v, times t" },
        }),
      },
      {
        key: "well",
        sub: "acceleration",
        kind: "qa",
        front: face(["A stone is dropped from rest into a 20 m deep well. How long does it fall? (g = 9.81 ", m("m/s", sup("2")), ")"]),
        back: face(["About 2.0 s: ", m(v("s"), " = ½", v("g"), v("t"), sup("2")), ", so ", m(v("t"), " = ", sqrt(["2 × 20 ÷ 9.81"]), " = 2.02 s"), "."]),
      },
      {
        key: "braking",
        sub: "acceleration",
        kind: "qa",
        front: face(["A car at 20 m/s brakes to rest with a constant deceleration of 5.0 ", m("m/s", sup("2")), ". How far does it travel?"]),
        back: face(["40 m: ", m(v("v"), sup("2"), " = ", v("u"), sup("2"), " + 2", v("a"), v("s")), " gives ", m("0 = 20", sup("2"), " − 2 × 5.0 × ", v("s")), "."]),
      },
      {
        key: "vt-areas",
        sub: "motion-graphs",
        kind: "diagram",
        front: face("A trolley rolls up a slope and back down. Find its displacement and the distance it travels in the 6 s shown.", {
          figure: {
            fig: {
              kind: "graph",
              x: { label: "time / s", max: 6, step: 1 },
              y: { label: "velocity / (m/s)", min: -8, max: 12, step: 2, labelStep: 4 },
              series: [
                {
                  points: [
                    [0, 12],
                    [6, -6],
                  ],
                },
              ],
            },
            alt: "Velocity–time graph from 0 to 6 s: a straight line falling from 12 m/s at 0 s, crossing the time axis at 4 s, and reaching −6 m/s at 6 s.",
          },
        }),
        back: face("Displacement 18 m up the slope (24 m up minus 6 m back); distance 30 m. Area below the time axis is negative displacement."),
      },
      {
        key: "tangent",
        sub: "motion-graphs",
        kind: "qa",
        front: face("How do you find the instantaneous velocity from a curved displacement–time graph?"),
        back: face("Draw the tangent to the curve at that instant and find its gradient."),
      },
      {
        key: "projectile-independence",
        sub: "motion-graphs",
        kind: "fact",
        front: face("For a projectile with negligible air resistance, how do its horizontal and vertical motions behave?"),
        back: face("Independently: the horizontal velocity stays constant (no horizontal force), while the vertical motion has a constant acceleration g downwards."),
      },
      {
        key: "wall-throw",
        sub: "motion-graphs",
        kind: "qa",
        front: face(["A ball is thrown horizontally at 8.0 m/s from a 4.9 m high wall. How far out does it land? (g = 9.81 ", m("m/s", sup("2")), ")"]),
        back: face(["About 8.0 m: the 4.9 m drop takes ", m(v("t"), " = ", sqrt(["2 × 4.9 ÷ 9.81"]), " ≈ 1.0 s"), ", and 8.0 m/s × 1.0 s = 8.0 m."]),
      },
    ]),
    deck("forces", "Forces", [
      {
        key: "third-law",
        sub: "resultant-forces",
        kind: "fact",
        front: face("State Newton's third law of motion."),
        back: face("When body A exerts a force on body B, B exerts a force on A that is equal in size, opposite in direction and of the same type."),
      },
      {
        key: "terminal",
        sub: "resultant-forces",
        kind: "qa",
        front: face("Explain why an object falling through a fluid reaches a terminal velocity."),
        back: face("Drag increases with speed until drag plus upthrust equals the weight. The resultant force, and so the acceleration, is then zero."),
      },
      {
        key: "moment",
        sub: "resultant-forces",
        kind: "definition",
        front: face("Define the moment of a force about a point."),
        back: face("The force multiplied by the perpendicular distance from the point to the force's line of action, measured in N m."),
      },
      {
        key: "couple",
        sub: "resultant-forces",
        kind: "definition",
        front: face("What is a couple, and how do you find its torque?"),
        back: face("Two equal, opposite forces whose lines of action are parallel but separate. d is the perpendicular distance between the lines.", {
          math: { c: ["torque = ", v("F"), " × ", v("d")], speak: "torque equals F times d" },
        }),
      },
      {
        key: "equilibrium",
        sub: "resultant-forces",
        kind: "fact",
        front: face("What two conditions must hold for an extended object to be in equilibrium?"),
        back: face("The resultant force is zero, and the resultant moment about any point is zero."),
      },
      {
        key: "beam",
        sub: "resultant-forces",
        kind: "qa",
        front: face("A uniform beam pivots at its centre, with a 30 N load 0.40 m left of the pivot. Where must a 20 N load hang to balance?"),
        back: face("0.60 m right of the pivot: 30 × 0.40 = 20 × d. The beam's own weight acts at the pivot, so it has no moment there."),
      },
      {
        key: "impulse",
        sub: "momentum",
        kind: "formula",
        front: face("How is impulse related to force, time and change in momentum?"),
        back: face("Impulse is measured in N s; for a varying force it is the area under the force–time graph.", {
          math: { c: [v("F"), "Δ", v("t"), " = Δ", v("p"), " = ", v("m"), v("v"), " − ", v("m"), v("u")], speak: "F times change in t equals change in p, equals m v minus m u" },
        }),
      },
      {
        key: "conservation",
        sub: "momentum",
        kind: "definition",
        front: face("State the principle of conservation of momentum."),
        back: face("The total momentum of a system of interacting objects stays constant, provided no resultant external force acts on the system."),
      },
      {
        key: "elastic",
        sub: "momentum",
        kind: "qa",
        front: face("How does a perfectly elastic collision differ from an inelastic one?"),
        back: face("Both conserve momentum and total energy. Only the elastic one also conserves kinetic energy; its relative speeds of approach and separation are equal."),
      },
      {
        key: "two-balls",
        sub: "momentum",
        kind: "qa",
        front: face("A 3.0 kg ball at 4.0 m/s hits a stationary 1.0 kg ball and continues at 2.0 m/s. What is the 1.0 kg ball's velocity?"),
        back: face("6.0 m/s forwards: 3.0 × 4.0 = 3.0 × 2.0 + 1.0 × v. Kinetic energy is 24 J before and after, so the collision is elastic."),
      },
      {
        key: "rho-g-h",
        sub: "pressure",
        kind: "formula",
        front: face("Write the equation for the pressure due to a depth h of fluid."),
        back: face("ρ is the fluid's density. This is the pressure from the fluid alone; add the atmospheric pressure for the total.", {
          math: { c: [v("p"), " = ", v("ρ"), v("g"), v("h")], speak: "p equals rho g h" },
        }),
      },
      {
        key: "sea",
        sub: "pressure",
        kind: "qa",
        front: face(["What is the pressure due to 12 m of sea water of density 1030 kg/", m("m", sup("3")), "? (g = 9.81 ", m("m/s", sup("2")), ")"]),
        back: face(["About ", m("1.2 × 10", sup("5"), " Pa"), ": 1030 × 9.81 × 12 ≈ 121 000 Pa."]),
      },
      {
        key: "upthrust-cause",
        sub: "pressure",
        kind: "qa",
        front: face("Why does a fluid exert an upthrust on a submerged object?"),
        back: face("Pressure increases with depth, so the fluid pushes up on the object's lower surface harder than it pushes down on its upper surface."),
      },
      {
        key: "upthrust-size",
        sub: "pressure",
        kind: "formula",
        front: face("Write an expression for the upthrust on an object fully immersed in a fluid."),
        back: face("It equals the weight of fluid displaced: ρ is the fluid's density and V the object's volume.", {
          math: { c: [v("F"), " = ", v("ρ"), v("g"), v("V")], speak: "F equals rho g V" },
        }),
      },
    ]),
    deck("waves", "Waves", [
      {
        key: "progressive-stationary",
        sub: "properties-of-waves",
        kind: "qa",
        front: face("How does a stationary wave differ from a progressive wave?"),
        back: face("A progressive wave transfers energy. A stationary wave does not; its amplitude varies from zero at nodes to a maximum at antinodes."),
      },
      {
        key: "phase",
        sub: "properties-of-waves",
        kind: "qa",
        front: face("Two points on a progressive wave are a quarter of a wavelength apart. What is their phase difference?"),
        back: face("90°, or π/2 rad: one whole wavelength corresponds to 360° (2π rad)."),
      },
      {
        key: "intensity",
        sub: "properties-of-waves",
        kind: "formula",
        front: face("How does the intensity of a wave depend on its amplitude A?"),
        back: face("Intensity is power per unit area. Halving the amplitude reduces the intensity to a quarter.", {
          math: { c: [v("I"), " ∝ ", v("A"), sup("2")], speak: "I is proportional to A squared" },
        }),
      },
      {
        key: "superposition",
        sub: "light",
        kind: "definition",
        front: face("State the principle of superposition."),
        back: face("Where two or more waves meet, the resultant displacement at any point is the sum of their individual displacements."),
      },
      {
        key: "double-slit",
        sub: "light",
        kind: "formula",
        front: face("Write the equation for the fringe separation in two-source (double-slit) interference."),
        back: face("a: slit separation; x: fringe separation; D: slit-to-screen distance, much larger than a. The sources must be coherent.", {
          math: { c: [v("λ"), " = ", frac([v("a"), v("x")], [v("D")])], speak: "lambda equals a x over D" },
        }),
      },
      {
        key: "fringes",
        sub: "light",
        kind: "qa",
        front: face("Slits 0.50 mm apart give fringes 2.4 mm apart on a screen 2.0 m away. What is the wavelength?"),
        back: face([m("6.0 × 10", sup("−7"), " m"), " (600 nm): ", m(v("λ"), " = (0.50 × 10", sup("−3"), " × 2.4 × 10", sup("−3"), ") ÷ 2.0"), "."]),
      },
      {
        key: "grating",
        sub: "light",
        kind: "formula",
        front: face("Write the diffraction grating equation."),
        back: face("d: spacing between adjacent lines; n: order; θ: angle from the straight-through (zero-order) direction.", {
          math: { c: [v("d"), " sin ", v("θ"), " = ", v("n"), v("λ")], speak: "d sine theta equals n lambda" },
        }),
      },
      {
        key: "orders",
        sub: "light",
        kind: "qa",
        front: face("A grating with 500 lines per mm is lit with 600 nm light. What is the highest order seen?"),
        back: face(["The third: ", m(v("d"), " = 2.0 × 10", sup("−6"), " m"), ", and sin θ cannot exceed 1, so ", m(v("n"), " ≤ ", v("d"), " ÷ ", v("λ"), " = 3.3"), "."]),
      },
      {
        key: "doppler",
        sub: "sound",
        kind: "formula",
        front: face("Write the frequency a stationary observer hears when a source moves directly towards or away from them."),
        back: face(["Here ", m(v("v")), " is the speed of sound and ", m(v("v"), sub("s")), " the source's speed: use − as it approaches, + as it moves away."], {
          math: {
            c: [v("f"), sub("o"), " = ", frac([v("f"), sub("s"), v("v")], [v("v"), " ± ", v("v"), sub("s")])],
            speak: "f o equals f s times v, over v plus or minus v s",
          },
        }),
      },
      {
        key: "siren",
        sub: "sound",
        kind: "qa",
        front: face("A 500 Hz siren approaches a stationary listener at 20 m/s. Sound travels at 340 m/s. What frequency is heard?"),
        back: face("About 531 Hz: 500 × 340 ÷ (340 − 20)."),
      },
      {
        key: "closed-pipe",
        sub: "sound",
        kind: "qa",
        front: face("For the fundamental in a pipe closed at one end, where are the node and antinode, and what is λ?"),
        back: face("A node at the closed end and an antinode at the open end, so the length L is λ/4 and λ = 4L (ignoring the end correction)."),
      },
      {
        key: "polarised",
        sub: "electromagnetic-spectrum",
        kind: "definition",
        front: face("What is a plane-polarised wave?"),
        back: face("A transverse wave whose oscillations all lie in one plane containing the direction of travel. Longitudinal waves cannot be polarised."),
      },
      {
        key: "malus",
        sub: "electromagnetic-spectrum",
        kind: "formula",
        front: face("Write Malus's law for plane-polarised light passing through a polarising filter."),
        back: face("θ is the angle between the plane of polarisation and the filter's transmission axis. At θ = 60°, a quarter of the intensity passes.", {
          math: { c: [v("I"), " = ", v("I"), sub("0"), " cos", sup("2"), " ", v("θ")], speak: "I equals I nought cos squared theta" },
        }),
      },
      {
        key: "em-wavelengths",
        sub: "electromagnetic-spectrum",
        kind: "fact",
        front: face("List the electromagnetic regions from longest to shortest wavelength, and give the visible range."),
        back: face("Radio, microwave, infrared, visible, ultraviolet, X-ray, gamma. Visible light runs from about 700 nm (red) to 400 nm (violet)."),
      },
    ]),
    deck("electricity", "Electricity", [
      {
        key: "anvq",
        sub: "current-and-charge",
        kind: "formula",
        front: face("Write the equation for current in terms of the charge carriers in a conductor."),
        back: face("A: cross-sectional area; n: number of carriers per unit volume; v: mean drift velocity; q: charge on each carrier.", {
          math: { c: [v("I"), " = ", v("A"), v("n"), v("v"), v("q")], speak: "I equals A n v q" },
        }),
      },
      {
        key: "drift",
        sub: "current-and-charge",
        kind: "qa",
        front: face([
          "A wire of area 1.0 ",
          m("mm", sup("2")),
          " carries 1.36 A, with ",
          m(v("n"), " = 8.5 × 10", sup("28"), " m", sup("−3")),
          " and ",
          m(v("q"), " = 1.6 × 10", sup("−19"), " C"),
          ". Find the drift velocity.",
        ]),
        back: face([m("1.0 × 10", sup("−4"), " m/s"), ": ", m(v("v"), " = ", v("I"), " ÷ (", v("A"), v("n"), v("q"), ")"), ", and ", m(v("A"), v("n"), v("q"), " = 1.36 × 10", sup("4"), " C/m"), "."]),
      },
      {
        key: "electrons",
        sub: "current-and-charge",
        kind: "qa",
        front: face(["A current of 3.2 mA flows for 5.0 s. How many electrons pass a point? (", m(v("e"), " = 1.6 × 10", sup("−19"), " C"), ")"]),
        back: face(["About ", m("1.0 × 10", sup("17")), ": ", m(v("Q"), " = ", v("I"), v("t"), " = 0.016 C"), ", divided by the charge on one electron."], {
          math: { c: [v("N"), " = ", frac([v("I"), v("t")], [v("e")])], speak: "N equals I t over e" },
        }),
      },
      {
        key: "resistivity",
        sub: "resistance",
        kind: "formula",
        front: face("Write the equation linking resistance and resistivity."),
        back: face("ρ is the resistivity in Ω m, L the length and A the cross-sectional area.", {
          math: { c: [v("R"), " = ", frac([v("ρ"), v("L")], [v("A")])], speak: "R equals rho L over A" },
        }),
      },
      {
        key: "wire-r",
        sub: "resistance",
        kind: "qa",
        front: face(["A wire 2.0 m long with area 0.50 ", m("mm", sup("2")), " has resistivity ", m("1.0 × 10", sup("−6"), " Ω m"), ". What is its resistance?"]),
        back: face(["4.0 Ω: ", m(v("R"), " = (1.0 × 10", sup("−6"), " × 2.0) ÷ (0.50 × 10", sup("−6"), ")"), "."]),
      },
      {
        key: "filament-iv",
        sub: "resistance",
        kind: "diagram",
        front: face("Which component has this current–p.d. characteristic, and why is it curved?", {
          figure: {
            fig: {
              kind: "graph",
              x: { label: "p.d. / V", min: -6, max: 6, step: 1, labelStep: 2 },
              y: { label: "current / A", min: -0.3, max: 0.3, step: 0.1 },
              series: [
                {
                  style: "smooth",
                  points: [
                    [-6, -0.29],
                    [-5, -0.27],
                    [-4, -0.245],
                    [-3, -0.21],
                    [-2, -0.165],
                    [-1, -0.1],
                    [0, 0],
                    [1, 0.1],
                    [2, 0.165],
                    [3, 0.21],
                    [4, 0.245],
                    [5, 0.27],
                    [6, 0.29],
                  ],
                },
              ],
            },
            alt: "Graph of current against p.d. from −6 V to 6 V: a curve through the origin, the same shape for negative values, that becomes less steep as the p.d. increases in either direction.",
          },
        }),
        back: face("A filament lamp. As the current rises the filament heats up, so its resistance (V ÷ I) increases and the curve flattens."),
      },
      {
        key: "diode",
        sub: "resistance",
        kind: "qa",
        front: face("Describe the I–V characteristic of a semiconductor diode."),
        back: face("Almost no current in reverse bias. In forward bias, very little current until a threshold p.d. (about 0.6 V for silicon), then it rises steeply."),
      },
      {
        key: "thermistor-ldr",
        sub: "resistance",
        kind: "fact",
        front: face("How does the resistance of an NTC thermistor and of an LDR vary?"),
        back: face("Both fall non-linearly: the thermistor's as its temperature rises, the LDR's as the light intensity on it increases."),
      },
      {
        key: "kirchhoff-1",
        sub: "circuits",
        kind: "fact",
        front: face("State Kirchhoff's first law. Which conservation law does it express?"),
        back: face("The sum of the currents into a junction equals the sum of the currents out. It expresses conservation of charge."),
      },
      {
        key: "kirchhoff-2",
        sub: "circuits",
        kind: "fact",
        front: face("State Kirchhoff's second law. Which conservation law does it express?"),
        back: face("Around any closed loop, the sum of the e.m.f.s equals the sum of the p.d.s. It expresses conservation of energy."),
      },
      {
        key: "internal-r",
        sub: "circuits",
        kind: "formula",
        front: face("Write the equation for a source of e.m.f. E and internal resistance r driving current I through a load R."),
        back: face(["The terminal p.d. ", m(v("V"), " = ", v("E"), " − ", v("I"), v("r")), " falls as the current rises; ", m(v("I"), v("r")), " is the ‘lost volts’."], {
          math: { c: [v("E"), " = ", v("I"), "(", v("R"), " + ", v("r"), ")"], speak: "E equals I times, R plus r" },
        }),
      },
      {
        key: "terminal-pd",
        sub: "circuits",
        kind: "qa",
        front: face("A cell of e.m.f. 6.0 V and internal resistance 0.50 Ω is connected to a 2.5 Ω resistor. What is the terminal p.d.?"),
        back: face("5.0 V: I = 6.0 ÷ (2.5 + 0.50) = 2.0 A, and V = IR = 2.0 × 2.5."),
      },
      {
        key: "divider",
        sub: "circuits",
        kind: "diagram",
        front: face("The supply has negligible internal resistance. What is the p.d. across the 4.0 kΩ resistor?", {
          figure: {
            fig: { kind: "circuit", supply: "12 V", resistors: ["2.0 kΩ", "4.0 kΩ"] },
            alt: "A series circuit: a 12 V supply connected to a 2.0 kΩ resistor and a 4.0 kΩ resistor in a single loop.",
          },
        }),
        back: face("8.0 V: the supply p.d. divides in the ratio of the resistances, 12 × 4.0 ÷ (2.0 + 4.0).", {
          math: {
            c: [v("V"), sub("out"), " = ", frac([v("R"), sub("2")], [v("R"), sub("1"), " + ", v("R"), sub("2")]), " × ", v("V"), sub("in")],
            speak: "V out equals R two over R one plus R two, times V in",
          },
        }),
      },
      {
        key: "divider-sensor",
        sub: "circuits",
        kind: "qa",
        front: face("A potential divider's output is taken across an NTC thermistor. What happens to the output p.d. as it warms?"),
        back: face("It falls: the thermistor's resistance drops, so it takes a smaller share of the supply p.d."),
      },
    ]),
    deck("nuclear-physics", "Nuclear physics", [
      {
        key: "scattering",
        sub: "atomic-model",
        kind: "qa",
        front: face("What two conclusions about the atom come from α-particle scattering by thin gold foil?"),
        back: face("Most α-particles pass straight through: the atom is mostly empty space. A tiny fraction deflect by large angles: the positive charge and most of the mass are in a tiny nucleus."),
      },
      {
        key: "a-and-z",
        sub: "atomic-model",
        kind: "definition",
        front: face("Define nucleon number and proton number."),
        back: face("Nucleon number A: the total number of protons and neutrons in a nucleus. Proton number Z: the number of protons, which fixes the element."),
      },
      {
        key: "isotopes",
        sub: "atomic-model",
        kind: "definition",
        front: face("What are isotopes?"),
        back: face("Nuclides of the same element: the same proton number but different numbers of neutrons, so different nucleon numbers."),
      },
      {
        key: "quarks",
        sub: "atomic-model",
        kind: "fact",
        front: face("What are the quark compositions of the proton and the neutron?"),
        back: face("Proton: uud, charge (+⅔ + ⅔ − ⅓)e = +e. Neutron: udd, charge (+⅔ − ⅓ − ⅓)e = 0."),
      },
      {
        key: "nature",
        sub: "radioactivity",
        kind: "fact",
        front: face("What is each of α, β⁻, β⁺ and γ radiation, and what charge does it carry?"),
        back: face("α: a helium-4 nucleus, +2e. β⁻: an electron, −e. β⁺: a positron, +e. γ: a high-energy electromagnetic photon, uncharged."),
      },
      {
        key: "ionise-penetrate",
        sub: "radioactivity",
        kind: "qa",
        front: face("Rank α, β and γ radiation by ionising ability and by penetrating power."),
        back: face("Ionising: α > β > γ. Penetrating: γ > β > α. α is stopped by paper or a few cm of air, β by a few mm of aluminium; γ is only reduced by thick lead."),
      },
      {
        key: "beta-minus",
        sub: "radioactivity",
        kind: "formula",
        front: face("Write the equation for the β⁻ decay of a neutron, including every product."),
        back: face("The electron antineutrino carries away part of the energy released.", {
          math: {
            c: [sup("1"), sub("0"), "n → ", sup("1"), sub("1"), "p + ", sup("0"), sub("−1"), "e + ", bar(v("ν")), sub("e")],
            speak: "a neutron becomes a proton, plus an electron, plus an electron antineutrino",
          },
        }),
      },
      {
        key: "beta-plus",
        sub: "radioactivity",
        kind: "qa",
        front: face("In β⁺ decay, what is emitted, and how do the nucleon and proton numbers change?"),
        back: face("A positron and an electron neutrino. A proton becomes a neutron, so A is unchanged and Z falls by 1."),
      },
      {
        key: "beta-quarks",
        sub: "radioactivity",
        kind: "qa",
        front: face("What happens to the quarks in β⁻ decay and in β⁺ decay?"),
        back: face("β⁻: a down quark becomes an up quark (udd → uud). β⁺: an up quark becomes a down quark (uud → udd)."),
      },
      {
        key: "beta-spectrum",
        sub: "radioactivity",
        kind: "fact",
        front: face("Why do β particles from one isotope have a continuous range of kinetic energies?"),
        back: face("The energy released is shared in varying proportions between the β particle and the (anti)neutrino. α particles from one decay have discrete energies."),
      },
      {
        key: "activity",
        sub: "half-life",
        kind: "formula",
        front: face("Write the equation linking activity, decay constant and the number of undecayed nuclei."),
        back: face(["Activity in becquerels (decays per second). λ is the probability per unit time that a nucleus decays, in ", m("s", sup("−1")), "."], {
          math: { c: [v("A"), " = ", v("λ"), v("N")], speak: "A equals lambda N" },
        }),
      },
      {
        key: "lambda-half-life",
        sub: "half-life",
        kind: "formula",
        front: face("How are the decay constant and the half-life related?"),
        back: face(["A longer half-life means a smaller decay constant. A half-life in seconds gives λ in ", m("s", sup("−1")), "."], {
          math: { c: [v("λ"), " = ", frac(["ln 2"], [v("t"), sub("½")])], speak: "lambda equals the natural log of 2, over t half" },
        }),
      },
      {
        key: "activity-calc",
        sub: "half-life",
        kind: "qa",
        front: face(["A source contains ", m("2.0 × 10", sup("10")), " undecayed nuclei and has a half-life of 8.0 days. What is its activity?"]),
        back: face([
          "About ",
          m("2.0 × 10", sup("4"), " Bq"),
          ": ",
          m(v("λ"), " = ln 2 ÷ (8.0 × 86 400 s) ≈ 1.0 × 10", sup("−6"), " s", sup("−1")),
          ", then ",
          m(v("A"), " = ", v("λ"), v("N")),
          ".",
        ]),
      },
      {
        key: "exponential",
        sub: "half-life",
        kind: "formula",
        front: face("Write the equation for the number of undecayed nuclei remaining after a time t."),
        back: face([m(v("N"), sub("0")), " is the number at ", m(v("t"), " = 0"), ". Activity falls in the same way: ", m(v("A"), " = ", v("A"), sub("0"), "e", sup("−", v("λ"), v("t"))), "."], {
          math: { c: [v("N"), " = ", v("N"), sub("0"), "e", sup("−", v("λ"), v("t"))], speak: "N equals N nought times e to the power minus lambda t" },
        }),
      },
    ]),
  ];
}
