import { face, frac, m, sup, sub, v } from "../build";
import type { FlashcardDeck } from "../model";
import { demoDeck, type DemoCard } from "./deck";

/*
 * Demo flashcards: Physics 0625 (IGCSE). ORIGINAL SYNTHETIC cards for reviewing the flashcards
 * feature, on the shared sample topic tree; not any exam board's content, not reviewed by a teacher
 * or examiner, and not endorsed by anyone. Motion and Thermal physics decks live in `physics/cards.ts`.
 */

const SUBJECT = "caie/igcse/physics-0625";
const deck = (topic: string, title: string, cards: readonly DemoCard[]) => demoDeck(SUBJECT, "physics", topic, title, cards);

export function physics0625Decks(): FlashcardDeck[] {
  return [
    deck("forces", "Forces", [
      {
        key: "resultant",
        sub: "resultant-forces",
        kind: "definition",
        front: face("What is a resultant force?"),
        back: face("The single force that would have the same effect on an object as all the forces acting on it together."),
      },
      {
        key: "f-ma",
        sub: "resultant-forces",
        kind: "formula",
        front: face("Write the equation linking resultant force, mass and acceleration."),
        back: face(["Force in newtons, mass in kilograms, acceleration in ", m("m/s", sup("2")), "."], {
          math: { c: [v("F"), " = ", v("m"), v("a")], speak: "F equals m a" },
        }),
      },
      {
        key: "balanced",
        sub: "resultant-forces",
        kind: "qa",
        front: face("The forces on an object are balanced. What can you say about its motion?"),
        back: face("The resultant force is zero, so it either stays at rest or keeps moving at a constant velocity."),
      },
      {
        key: "block-forces",
        sub: "resultant-forces",
        kind: "diagram",
        front: face("Two horizontal forces act on this block. What is the resultant force?", {
          figure: {
            fig: { kind: "forces", forces: [15, -6] },
            alt: "A block resting on the ground with a 15 N arrow pointing to the right and a 6 N arrow pointing to the left.",
          },
        }),
        back: face("9 N to the right: the forces act in opposite directions, so subtract them (15 N − 6 N)."),
      },
      {
        key: "trolley",
        sub: "resultant-forces",
        kind: "qa",
        front: face("A resultant force of 24 N acts on a 6.0 kg trolley. What is its acceleration?"),
        back: face(["4.0 ", m("m/s", sup("2")), ": ", m(v("a"), " = ", v("F"), " ÷ ", v("m"), " = 24 ÷ 6.0"), "."]),
      },
      {
        key: "momentum-eq",
        sub: "momentum",
        kind: "formula",
        front: face("Write the equation for the momentum of a moving object."),
        back: face("Momentum is a vector, measured in kg m/s.", { math: { c: [v("p"), " = ", v("m"), v("v")], speak: "p equals m v" } }),
      },
      {
        key: "car-momentum",
        sub: "momentum",
        kind: "qa",
        front: face("A 1200 kg car moves at 15 m/s. What is its momentum?"),
        back: face("18 000 kg m/s (1200 × 15), in the direction the car is moving."),
      },
      {
        key: "conservation",
        sub: "momentum",
        kind: "fact",
        front: face("What happens to the total momentum of objects in a collision or explosion?"),
        back: face("If no external force acts, the total momentum after is the same as the total momentum before."),
      },
      {
        key: "impulse",
        sub: "momentum",
        kind: "formula",
        front: face("How is impulse related to force and to change in momentum?"),
        back: face("Impulse is force × time, measured in N s, and it equals the change in momentum.", {
          math: { c: [v("F"), "Δ", v("t"), " = Δ(", v("m"), v("v"), ")"], speak: "F times change in t equals change in m v" },
        }),
      },
      {
        key: "crumple",
        sub: "momentum",
        kind: "qa",
        front: face("How does a car's crumple zone reduce the force on passengers in a crash?"),
        back: face("It makes the car take longer to stop, so the same change in momentum happens with a smaller force."),
      },
      {
        key: "pressure-eq",
        sub: "pressure",
        kind: "formula",
        front: face("Write the equation for the pressure a force exerts on a surface."),
        back: face(["Pressure in pascals (1 Pa = 1 N/", m("m", sup("2")), "), force in newtons, area in ", m("m", sup("2")), "."], {
          math: { c: [v("p"), " = ", frac([v("F")], [v("A")])], speak: "p equals F over A" },
        }),
      },
      {
        key: "pressure-calc",
        sub: "pressure",
        kind: "qa",
        front: face(["A force of 600 N acts on an area of 0.20 ", m("m", sup("2")), ". What pressure does it exert?"]),
        back: face("3000 Pa (600 ÷ 0.20)."),
      },
      {
        key: "liquid-pressure",
        sub: "pressure",
        kind: "formula",
        front: face("How does the pressure in a liquid change with depth?"),
        back: face("It increases with depth and with the density of the liquid.", {
          math: { c: ["Δ", v("p"), " = ", v("ρ"), v("g"), "Δ", v("h")], speak: "change in p equals rho g change in h" },
        }),
      },
    ]),
    deck("electricity", "Electricity", [
      { key: "current", sub: "current-and-charge", kind: "definition", front: face("What is electric current?"), back: face("The rate at which electric charge flows past a point in a circuit.") },
      {
        key: "q-it",
        sub: "current-and-charge",
        kind: "formula",
        front: face("Write the equation linking charge, current and time."),
        back: face("Charge in coulombs, current in amperes, time in seconds.", { math: { c: [v("Q"), " = ", v("I"), v("t")], speak: "Q equals I t" } }),
      },
      {
        key: "charge-calc",
        sub: "current-and-charge",
        kind: "qa",
        front: face("A current of 0.50 A flows for 2 minutes. How much charge passes?"),
        back: face("60 C: 2 minutes is 120 s, and 0.50 × 120 = 60."),
      },
      {
        key: "conventional",
        sub: "current-and-charge",
        kind: "fact",
        front: face("Which way does conventional current flow around a circuit?"),
        back: face("From the positive terminal to the negative terminal. Electrons in the wires drift the opposite way."),
      },
      {
        key: "pd",
        sub: "current-and-charge",
        kind: "definition",
        front: face("What does the potential difference (p.d.) across a component measure?"),
        back: face("The energy transferred per unit charge passing through it. One volt is one joule per coulomb."),
      },
      {
        key: "r-vi",
        sub: "resistance",
        kind: "formula",
        front: face("Write the equation for resistance in terms of p.d. and current."),
        back: face("Resistance in ohms (Ω), p.d. in volts, current in amperes.", { math: { c: [v("R"), " = ", frac([v("V")], [v("I")])], speak: "R equals V over I" } }),
      },
      {
        key: "lamp-resistance",
        sub: "resistance",
        kind: "qa",
        front: face("A lamp draws 0.25 A from a 6.0 V supply. What is its resistance?"),
        back: face("24 Ω (6.0 ÷ 0.25)."),
      },
      {
        key: "wire",
        sub: "resistance",
        kind: "fact",
        front: face("How does the resistance of a wire depend on its length and its cross-sectional area?"),
        back: face("It is directly proportional to the length and inversely proportional to the cross-sectional area."),
      },
      {
        key: "filament",
        sub: "resistance",
        kind: "qa",
        front: face("Why does the resistance of a filament lamp increase as the current through it increases?"),
        back: face("The filament gets hotter, and the resistance of the metal rises with temperature."),
      },
      {
        key: "series-circuit",
        sub: "circuits",
        kind: "diagram",
        front: face("What does the ammeter in this series circuit read?", {
          figure: {
            fig: { kind: "circuit", supply: "9.0 V", resistors: ["2.0 Ω", "4.0 Ω"], ammeter: true },
            alt: "A series circuit: a 9.0 V cell, a 2.0 Ω resistor, a 4.0 Ω resistor and an ammeter connected in a single loop.",
          },
        }),
        back: face("1.5 A: the total resistance is 2.0 + 4.0 = 6.0 Ω, and 9.0 ÷ 6.0 = 1.5."),
      },
      {
        key: "series-rules",
        sub: "circuits",
        kind: "fact",
        front: face("In a series circuit, how do the current and the p.d. behave?"),
        back: face("The current is the same at every point; the supply p.d. is shared between the components."),
      },
      {
        key: "parallel-eq",
        sub: "circuits",
        kind: "formula",
        front: face("How do you find the combined resistance of two resistors in parallel?"),
        back: face("The combined resistance is always less than either resistor on its own.", {
          math: {
            c: [frac(["1"], [v("R")]), " = ", frac(["1"], [v("R"), sub("1")]), " + ", frac(["1"], [v("R"), sub("2")])],
            speak: "one over R equals one over R one plus one over R two",
          },
        }),
      },
      {
        key: "parallel-calc",
        sub: "circuits",
        kind: "qa",
        front: face("A 6.0 Ω resistor and a 3.0 Ω resistor are connected in parallel. What is their combined resistance?"),
        back: face(["2.0 Ω: ", m("1/", v("R"), " = 1/6 + 2/6 = 1/2"), ", so ", m(v("R"), " = 2.0 Ω"), "."]),
      },
      {
        key: "power",
        sub: "circuits",
        kind: "formula",
        front: face("Write the equation for electrical power in terms of current and p.d."),
        back: face("Power in watts, current in amperes, p.d. in volts.", { math: { c: [v("P"), " = ", v("I"), v("V")], speak: "P equals I V" } }),
      },
    ]),
    deck("waves", "Waves", [
      {
        key: "transverse",
        sub: "properties-of-waves",
        kind: "definition",
        front: face("What is a transverse wave?"),
        back: face("A wave in which the vibrations are at right angles to the direction the wave travels, such as light."),
      },
      {
        key: "longitudinal",
        sub: "properties-of-waves",
        kind: "definition",
        front: face("What is a longitudinal wave?"),
        back: face("A wave in which the vibrations are parallel to the direction the wave travels, such as sound."),
      },
      {
        key: "wave-eq",
        sub: "properties-of-waves",
        kind: "formula",
        front: face("Write the equation linking wave speed, frequency and wavelength."),
        back: face("Speed in m/s, frequency in hertz, wavelength in metres.", { math: { c: [v("v"), " = ", v("f"), v("λ")], speak: "v equals f lambda" } }),
      },
      {
        key: "wave-graph",
        sub: "properties-of-waves",
        kind: "diagram",
        front: face("This graph shows a wave at one instant. What are its amplitude and wavelength?", {
          figure: {
            fig: {
              kind: "graph",
              x: { label: "distance / m", max: 4, step: 0.5, labelStep: 1 },
              y: { label: "displacement / cm", min: -3, max: 3, step: 1 },
              series: [
                {
                  style: "smooth",
                  points: [
                    [0, 0],
                    [0.25, 1.41],
                    [0.5, 2],
                    [0.75, 1.41],
                    [1, 0],
                    [1.25, -1.41],
                    [1.5, -2],
                    [1.75, -1.41],
                    [2, 0],
                    [2.25, 1.41],
                    [2.5, 2],
                    [2.75, 1.41],
                    [3, 0],
                    [3.25, -1.41],
                    [3.5, -2],
                    [3.75, -1.41],
                    [4, 0],
                  ],
                },
              ],
            },
            alt: "Displacement–distance graph of a wave from 0 to 4 m. Peaks at 2 cm occur at 0.5 m and 2.5 m, and troughs at −2 cm at 1.5 m and 3.5 m.",
          },
        }),
        back: face("Amplitude 2 cm (from the middle to a peak); wavelength 2.0 m (from one peak to the next)."),
      },
      { key: "reflection", sub: "light", kind: "fact", front: face("State the law of reflection."), back: face("The angle of incidence equals the angle of reflection, both measured from the normal.") },
      {
        key: "refraction",
        sub: "light",
        kind: "qa",
        front: face("Why does light bend towards the normal when it passes from air into glass at an angle?"),
        back: face("It slows down as it enters the glass, which is optically denser than air."),
      },
      {
        key: "refractive-index",
        sub: "light",
        kind: "formula",
        front: face("Write the equation for refractive index in terms of the angles of incidence and refraction."),
        back: face("The angle of incidence i is measured in air, the angle of refraction r in the material.", {
          math: { c: [v("n"), " = ", frac(["sin ", v("i")], ["sin ", v("r")])], speak: "n equals sine i over sine r" },
        }),
      },
      {
        key: "tir",
        sub: "light",
        kind: "qa",
        front: face("What two conditions are needed for total internal reflection?"),
        back: face("Light must travel from a denser into a less dense medium, and hit the boundary at more than the critical angle."),
      },
      { key: "vacuum", sub: "sound", kind: "fact", front: face("Why can sound not travel through a vacuum?"), back: face("Sound is a vibration passed on by particles, so it needs a medium.") },
      {
        key: "pitch-loudness",
        sub: "sound",
        kind: "qa",
        front: face("Which property of a sound wave sets its pitch, and which sets its loudness?"),
        back: face("Pitch depends on frequency; loudness depends on amplitude."),
      },
      {
        key: "echo",
        sub: "sound",
        kind: "qa",
        front: face("An echo is heard 0.60 s after a clap. Sound travels at 340 m/s. How far away is the wall?"),
        back: face("102 m: the sound travels 340 × 0.60 = 204 m there and back, so halve it."),
      },
      {
        key: "em-order",
        sub: "electromagnetic-spectrum",
        kind: "fact",
        front: face("List the regions of the electromagnetic spectrum in order of increasing frequency."),
        back: face("Radio waves, microwaves, infrared, visible light, ultraviolet, X-rays, gamma rays."),
      },
      {
        key: "em-speed",
        sub: "electromagnetic-spectrum",
        kind: "fact",
        front: face("What do all electromagnetic waves have in common in a vacuum?"),
        back: face(["They are transverse and travel at the same speed, about ", m("3.0 × 10", sup("8"), " m/s"), "."]),
      },
      {
        key: "em-uses",
        sub: "electromagnetic-spectrum",
        kind: "qa",
        front: face("Give one use of microwaves and one use of X-rays."),
        back: face("Microwaves: heating food or satellite communication. X-rays: imaging bones or security scanning."),
      },
    ]),
  ];
}
