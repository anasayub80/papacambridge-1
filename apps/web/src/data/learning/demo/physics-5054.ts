import { face, frac, m, sqrt, sub, sup, v } from "../build";
import type { FlashcardDeck } from "../model";
import { demoDeck, type DemoCard } from "./deck";

/*
 * Demo flashcards: Physics 5054 (O Level). ORIGINAL SYNTHETIC cards for reviewing the flashcards
 * feature, on the shared sample topic tree; not any exam board's content, not reviewed by a teacher
 * or examiner, and not endorsed by anyone.
 */

const SUBJECT = "caie/o-level/physics-5054";
const deck = (topic: string, title: string, cards: readonly DemoCard[]) => demoDeck(SUBJECT, "physics", topic, title, cards);

export function physics5054Decks(): FlashcardDeck[] {
  return [
    deck("motion", "Motion", [
      {
        key: "scalar-vector",
        sub: "speed-and-velocity",
        kind: "definition",
        front: face("What is the difference between a scalar and a vector quantity?"),
        back: face("A scalar has size (magnitude) only, like speed; a vector has both size and direction, like velocity."),
      },
      {
        key: "displacement",
        sub: "speed-and-velocity",
        kind: "qa",
        front: face("How is displacement different from distance travelled?"),
        back: face("Distance is the total length of the path. Displacement is the straight-line distance from start to finish, in a stated direction."),
      },
      {
        key: "cyclist",
        sub: "speed-and-velocity",
        kind: "qa",
        front: face("A cyclist covers 2.4 km in 8.0 minutes. What is her average speed in m/s?"),
        back: face("5.0 m/s: 2400 m ÷ 480 s."),
      },
      {
        key: "bend",
        sub: "speed-and-velocity",
        kind: "fact",
        front: face("A car goes round a bend at a steady 20 m/s. Is its velocity constant?"),
        back: face("No. Its direction keeps changing, so its velocity changes even though its speed stays the same."),
      },
      {
        key: "a-uvt",
        sub: "acceleration",
        kind: "formula",
        front: face("Write the acceleration in terms of initial velocity u, final velocity v and time t."),
        back: face(["Acceleration is measured in ", m("m/s", sup("2")), "."], {
          math: { c: [v("a"), " = ", frac([v("v"), " − ", v("u")], [v("t")])], speak: "a equals v minus u, all over t" },
        }),
      },
      {
        key: "bus",
        sub: "acceleration",
        kind: "qa",
        front: face("A bus speeds up from 4.0 m/s to 16 m/s in 6.0 s. What is its acceleration?"),
        back: face(["2.0 ", m("m/s", sup("2")), ": (16 − 4.0) ÷ 6.0."]),
      },
      {
        key: "free-fall",
        sub: "acceleration",
        kind: "fact",
        front: face("What is the acceleration of a freely falling object near the Earth's surface, with no air resistance?"),
        back: face(["About 9.8 ", m("m/s", sup("2")), " downwards, the same for every mass."]),
      },
      {
        key: "skydiver",
        sub: "acceleration",
        kind: "qa",
        front: face("Why does a falling skydiver eventually stop accelerating?"),
        back: face("Air resistance grows with speed until it equals her weight. The resultant force is then zero, so she falls at terminal velocity."),
      },
      {
        key: "vt-area",
        sub: "motion-graphs",
        kind: "diagram",
        front: face("Use this speed–time graph. How far does the object travel in the 10 s shown?", {
          figure: {
            fig: {
              kind: "graph",
              x: { label: "time / s", max: 10, step: 1, labelStep: 2 },
              y: { label: "speed / (m/s)", max: 10, step: 2 },
              series: [
                {
                  points: [
                    [0, 0],
                    [4, 8],
                    [10, 8],
                  ],
                },
              ],
            },
            alt: "Speed–time graph: a straight line rising from 0 m/s at 0 s to 8 m/s at 4 s, then a horizontal line at 8 m/s until 10 s.",
          },
        }),
        back: face("64 m: the area under the line is a triangle (½ × 4 × 8 = 16 m) plus a rectangle (6 × 8 = 48 m)."),
      },
      {
        key: "dt-steeper",
        sub: "motion-graphs",
        kind: "qa",
        front: face("On a distance–time graph, what does a line that keeps getting steeper show?"),
        back: face("The speed is increasing: the object is accelerating."),
      },
      {
        key: "dt-horizontal",
        sub: "motion-graphs",
        kind: "qa",
        front: face("What does a horizontal line on a distance–time graph tell you?"),
        back: face("The distance is not changing, so the object is stationary."),
      },
      {
        key: "vt-down",
        sub: "motion-graphs",
        kind: "qa",
        front: face("What does a straight line sloping down to the time axis on a speed–time graph show?"),
        back: face("Constant deceleration until the object stops. A steeper line means a greater deceleration."),
      },
    ]),
    deck("forces", "Forces", [
      {
        key: "first-law",
        sub: "resultant-forces",
        kind: "definition",
        front: face("State Newton's first law of motion."),
        back: face("An object stays at rest, or keeps moving at a constant velocity, unless a resultant force acts on it."),
      },
      {
        key: "weight-eq",
        sub: "resultant-forces",
        kind: "formula",
        front: face("Write the equation for the weight of an object."),
        back: face("Weight in newtons, mass in kilograms, g (gravitational field strength) in N/kg.", { math: { c: [v("W"), " = ", v("m"), v("g")], speak: "W equals m g" } }),
      },
      {
        key: "mass-weight",
        sub: "resultant-forces",
        kind: "qa",
        front: face("How is mass different from weight?"),
        back: face("Mass is the amount of matter in an object (kg) and does not change from place to place. Weight is the gravitational force on it (N)."),
      },
      {
        key: "box-forces",
        sub: "resultant-forces",
        kind: "diagram",
        front: face("These horizontal forces act on a 4.0 kg box. What is its acceleration?", {
          figure: {
            fig: { kind: "forces", forces: [20, -8, -4] },
            alt: "A box on the ground with a 20 N arrow pointing to the right and two arrows pointing to the left, of 8 N and 4 N.",
          },
        }),
        back: face(["2.0 ", m("m/s", sup("2")), " to the right: the resultant is 20 − 8 − 4 = 8 N, and 8 ÷ 4.0 = 2.0."]),
      },
      {
        key: "lift",
        sub: "resultant-forces",
        kind: "qa",
        front: face("A lift rises at a steady speed. How does the cable tension compare with the lift's weight?"),
        back: face("They are equal. Constant velocity means the resultant force on the lift is zero."),
      },
      {
        key: "momentum-def",
        sub: "momentum",
        kind: "definition",
        front: face("Define momentum."),
        back: face("The product of an object's mass and its velocity. It is a vector, measured in kg m/s."),
      },
      {
        key: "force-rate",
        sub: "momentum",
        kind: "formula",
        front: face("How is resultant force related to momentum?"),
        back: face("Resultant force equals the change in momentum per unit time.", {
          math: { c: [v("F"), " = ", frac(["Δ", v("p")], ["Δ", v("t")])], speak: "F equals change in p over change in t" },
        }),
      },
      {
        key: "stick-together",
        sub: "momentum",
        kind: "qa",
        front: face("A 2.0 kg trolley at 3.0 m/s hits a stationary 1.0 kg trolley and they stick together. How fast do they move?"),
        back: face("2.0 m/s: total momentum 2.0 × 3.0 = 6.0 kg m/s is shared by 3.0 kg."),
      },
      {
        key: "catch",
        sub: "momentum",
        kind: "qa",
        front: face("A 0.15 kg ball moving at 20 m/s is caught and stopped. What impulse acts on it?"),
        back: face("3.0 N s, opposite to its motion: the change in momentum is 0.15 × 20."),
      },
      {
        key: "recoil",
        sub: "momentum",
        kind: "fact",
        front: face("Why does a gun move backwards when it fires a bullet?"),
        back: face("Total momentum was zero before firing, so the gun gains backward momentum equal in size to the bullet's forward momentum."),
      },
      {
        key: "pressure-def",
        sub: "pressure",
        kind: "definition",
        front: face("Define pressure."),
        back: face("The force acting at right angles to a surface per unit area of that surface."),
      },
      {
        key: "pool",
        sub: "pressure",
        kind: "qa",
        front: face(["What is the pressure due to the water 5.0 m below the surface? (density 1000 kg/", m("m", sup("3")), ", g = 9.8 N/kg)"]),
        back: face(["49 000 Pa (49 kPa): ", m(v("p"), " = ", v("ρ"), v("g"), v("h"), " = 1000 × 9.8 × 5.0"), "."]),
      },
      {
        key: "knife",
        sub: "pressure",
        kind: "qa",
        front: face("Why does a sharp knife cut more easily than a blunt one?"),
        back: face("Its edge has a much smaller area, so the same force produces a greater pressure."),
      },
      {
        key: "all-directions",
        sub: "pressure",
        kind: "fact",
        front: face("At a given point in a liquid, in which directions does the pressure act?"),
        back: face("Equally in all directions."),
      },
    ]),
    deck("energy", "Energy", [
      {
        key: "stores",
        sub: "energy-stores",
        kind: "fact",
        front: face("Name four stores of energy."),
        back: face("Any four of: kinetic, gravitational potential, chemical, elastic (strain), nuclear, electrostatic, internal (thermal), magnetic."),
      },
      {
        key: "ke-eq",
        sub: "energy-stores",
        kind: "formula",
        front: face("Write the equation for kinetic energy."),
        back: face("Energy in joules, mass in kilograms, speed in m/s.", {
          math: { c: [v("E"), sub("k"), " = ", frac(["1"], ["2"]), v("m"), v("v"), sup("2")], speak: "E k equals one half m v squared" },
        }),
      },
      {
        key: "gpe-eq",
        sub: "energy-stores",
        kind: "formula",
        front: face("Write the equation for the change in gravitational potential energy."),
        back: face("Δh is the change in height, in metres.", {
          math: { c: ["Δ", v("E"), sub("p"), " = ", v("m"), v("g"), "Δ", v("h")], speak: "change in E p equals m g change in h" },
        }),
      },
      {
        key: "runner",
        sub: "energy-stores",
        kind: "qa",
        front: face("What is the kinetic energy of a 60 kg runner moving at 5.0 m/s?"),
        back: face(["750 J: ", m("½ × 60 × 5.0", sup("2")), " = 30 × 25."]),
      },
      {
        key: "conservation",
        sub: "energy-stores",
        kind: "definition",
        front: face("State the principle of conservation of energy."),
        back: face("Energy cannot be created or destroyed, only transferred from one store to another, so the total stays constant."),
      },
      {
        key: "falling-ball",
        sub: "energy-stores",
        kind: "qa",
        front: face(["A ball is dropped from rest and falls 5.0 m. Ignoring air resistance, how fast is it moving? (g = 9.8 ", m("m/s", sup("2")), ")"]),
        back: face(["About 9.9 m/s: ", m(v("m"), v("g"), v("h"), " = ½", v("m"), v("v"), sup("2")), ", so ", m(v("v"), " = ", sqrt(["2 × 9.8 × 5.0"])), "."]),
      },
      {
        key: "work-eq",
        sub: "work-and-power",
        kind: "formula",
        front: face("Write the equation for the work done by a force."),
        back: face("Work in joules; d is the distance moved in the direction of the force.", { math: { c: [v("W"), " = ", v("F"), v("d")], speak: "W equals F d" } }),
      },
      {
        key: "joule",
        sub: "work-and-power",
        kind: "definition",
        front: face("What is one joule of work?"),
        back: face("The work done when a force of 1 N moves an object 1 m in the direction of the force."),
      },
      {
        key: "power-eq",
        sub: "work-and-power",
        kind: "formula",
        front: face("Write the equation for power in terms of work done and time."),
        back: face("Power in watts: one watt is one joule per second.", { math: { c: [v("P"), " = ", frac([v("W")], [v("t")])], speak: "P equals W over t" } }),
      },
      {
        key: "motor",
        sub: "work-and-power",
        kind: "qa",
        front: face("A motor lifts a 50 kg load through 3.0 m in 6.0 s. What useful power does it give? (g = 9.8 N/kg)"),
        back: face(["245 W: ", m(v("m"), v("g"), v("h"), " = 50 × 9.8 × 3.0 = 1470 J"), ", and 1470 ÷ 6.0 = 245."]),
      },
      {
        key: "efficiency-eq",
        sub: "efficiency",
        kind: "formula",
        front: face("Write the equation for the efficiency of a device."),
        back: face("Efficiency can also be calculated with useful power output and total power input.", {
          math: {
            c: ["efficiency = ", frac(["useful energy output"], ["total energy input"]), " × 100%"],
            speak: "efficiency equals useful energy output over total energy input, times one hundred percent",
          },
        }),
      },
      {
        key: "kettle",
        sub: "efficiency",
        kind: "qa",
        front: face("A kettle takes in 2000 J and transfers 1600 J usefully to the water. What is its efficiency?"),
        back: face("80% (1600 ÷ 2000 × 100%)."),
      },
      {
        key: "wasted",
        sub: "efficiency",
        kind: "qa",
        front: face("Where does wasted energy usually end up?"),
        back: face("Mostly in the internal (thermal) store of the surroundings, which warm up very slightly and spread the energy out."),
      },
    ]),
    deck("electricity", "Electricity", [
      {
        key: "coulomb",
        sub: "current-and-charge",
        kind: "definition",
        front: face("What is one coulomb of charge?"),
        back: face("The charge that passes a point when a current of 1 A flows for 1 s."),
      },
      {
        key: "carriers",
        sub: "current-and-charge",
        kind: "fact",
        front: face("In a metal wire, what actually moves to carry the current?"),
        back: face("Free electrons, drifting from the negative end of the circuit towards the positive end."),
      },
      {
        key: "how-long",
        sub: "current-and-charge",
        kind: "qa",
        front: face("How long does it take for 90 C to pass a point when the current is 1.5 A?"),
        back: face(["60 s: ", m(v("t"), " = ", v("Q"), " ÷ ", v("I"), " = 90 ÷ 1.5"), "."]),
      },
      {
        key: "emf",
        sub: "current-and-charge",
        kind: "definition",
        front: face("What is the electromotive force (e.m.f.) of a cell?"),
        back: face("The energy the cell transfers to each unit of charge it drives around the complete circuit, measured in volts."),
      },
      {
        key: "w-qv",
        sub: "current-and-charge",
        kind: "formula",
        front: face("Write the equation linking energy transferred, charge and p.d."),
        back: face("Energy in joules, charge in coulombs, p.d. in volts.", { math: { c: [v("W"), " = ", v("Q"), v("V")], speak: "W equals Q V" } }),
      },
      {
        key: "ohms-law",
        sub: "resistance",
        kind: "definition",
        front: face("State Ohm's law."),
        back: face("For a metal conductor at constant temperature, the current through it is directly proportional to the p.d. across it."),
      },
      {
        key: "iv-line",
        sub: "resistance",
        kind: "diagram",
        front: face("This current–p.d. graph is for a resistor. What is its resistance?", {
          figure: {
            fig: {
              kind: "graph",
              x: { label: "p.d. / V", max: 6, step: 1 },
              y: { label: "current / A", max: 0.6, step: 0.1 },
              series: [
                {
                  points: [
                    [0, 0],
                    [6, 0.5],
                  ],
                },
              ],
            },
            alt: "Graph of current against potential difference: a straight line through the origin that reaches 0.5 A at 6 V.",
          },
        }),
        back: face("12 Ω: the line is straight through the origin, so R = V ÷ I = 6 ÷ 0.5 at any point."),
      },
      {
        key: "pd-needed",
        sub: "resistance",
        kind: "qa",
        front: face("What p.d. is needed to drive a current of 0.40 A through a 15 Ω resistor?"),
        back: face(["6.0 V: ", m(v("V"), " = ", v("I"), v("R"), " = 0.40 × 15"), "."]),
      },
      {
        key: "sensors",
        sub: "resistance",
        kind: "qa",
        front: face("How does the resistance of an NTC thermistor change when it warms, and of an LDR when light gets brighter?"),
        back: face("Both decrease: the thermistor's resistance falls as temperature rises, the LDR's as light intensity rises."),
      },
      {
        key: "diode",
        sub: "resistance",
        kind: "fact",
        front: face("What does a diode do in a circuit?"),
        back: face("It lets current pass in one direction only: in the reverse direction its resistance is very high."),
      },
      {
        key: "parallel-rules",
        sub: "circuits",
        kind: "fact",
        front: face("In a parallel circuit, how do the p.d. and the current behave?"),
        back: face("Each branch has the same p.d. as the supply; the branch currents add up to the current from the supply."),
      },
      {
        key: "three-series",
        sub: "circuits",
        kind: "qa",
        front: face("Resistors of 3.0 Ω, 5.0 Ω and 4.0 Ω are in series with a 6.0 V battery. What current flows?"),
        back: face("0.50 A: the total resistance is 12 Ω, and 6.0 ÷ 12 = 0.50."),
      },
      {
        key: "p-i2r",
        sub: "circuits",
        kind: "formula",
        front: face("Write electrical power in terms of current and resistance."),
        back: face("Power in watts, current in amperes, resistance in ohms.", { math: { c: [v("P"), " = ", v("I"), sup("2"), v("R")], speak: "P equals I squared R" } }),
      },
      {
        key: "kwh",
        sub: "circuits",
        kind: "qa",
        front: face("How much energy, in kilowatt-hours, does a 2.0 kW heater use in 3.0 hours?"),
        back: face("6.0 kWh: energy = power × time = 2.0 kW × 3.0 h."),
      },
    ]),
    deck("nuclear-physics", "Nuclear physics", [
      {
        key: "structure",
        sub: "atomic-model",
        kind: "qa",
        front: face("Describe the structure of an atom."),
        back: face("A tiny, dense, positively charged nucleus of protons and neutrons, with negative electrons orbiting around it."),
      },
      {
        key: "notation",
        sub: "atomic-model",
        kind: "qa",
        front: face("In this symbol for a carbon nucleus, what do the numbers 14 and 6 stand for?", {
          math: { c: [sup("14"), sub("6"), "C"], speak: "C, with 14 written above and 6 written below on its left" },
        }),
        back: face("14 is the nucleon number (protons + neutrons); 6 is the proton number. So the nucleus has 8 neutrons."),
      },
      {
        key: "u238",
        sub: "atomic-model",
        kind: "qa",
        front: face("How many neutrons are in a nucleus of uranium-238? (proton number 92)"),
        back: face("146 (238 − 92)."),
      },
      {
        key: "isotopes",
        sub: "atomic-model",
        kind: "definition",
        front: face("What are isotopes?"),
        back: face("Atoms of the same element, with the same number of protons but different numbers of neutrons."),
      },
      {
        key: "gold-foil",
        sub: "atomic-model",
        kind: "qa",
        front: face("What did firing alpha particles at thin gold foil reveal about atoms?"),
        back: face("Most went straight through, so atoms are mostly empty space; a few bounced back, so there is a tiny, dense, positive nucleus."),
      },
      {
        key: "radiations",
        sub: "radioactivity",
        kind: "fact",
        front: face("What is each of alpha, beta and gamma radiation?"),
        back: face("Alpha: a helium nucleus (2 protons, 2 neutrons). Beta: a fast electron from the nucleus. Gamma: electromagnetic radiation."),
      },
      {
        key: "absorbers",
        sub: "radioactivity",
        kind: "qa",
        front: face("What will absorb alpha, beta and gamma radiation?"),
        back: face("Alpha: a sheet of paper or a few cm of air. Beta: a few mm of aluminium. Gamma: only reduced, by thick lead or concrete."),
      },
      {
        key: "ionising",
        sub: "radioactivity",
        kind: "qa",
        front: face("Which radiation is the most strongly ionising, and why?"),
        back: face("Alpha: its particles are large and carry a +2 charge, so they interact strongly with the atoms they pass."),
      },
      {
        key: "alpha-decay",
        sub: "radioactivity",
        kind: "formula",
        front: face("How do the nucleon and proton numbers change in alpha decay?"),
        back: face("The nucleon number falls by 4 and the proton number by 2.", {
          math: {
            c: [sup("226"), sub("88"), "Ra → ", sup("222"), sub("86"), "Rn + ", sup("4"), sub("2"), "He"],
            speak: "radium 226 decays to radon 222 plus an alpha particle, helium 4",
          },
        }),
      },
      {
        key: "background",
        sub: "radioactivity",
        kind: "definition",
        front: face("What is background radiation?"),
        back: face("Low-level ionising radiation that is always present, from natural sources such as rocks, radon gas and cosmic rays, and from medical uses."),
      },
      {
        key: "half-life",
        sub: "half-life",
        kind: "definition",
        front: face("Define the half-life of a radioactive isotope."),
        back: face("The time taken for half of the unstable nuclei in a sample to decay, so that its activity halves."),
      },
      {
        key: "nine-days",
        sub: "half-life",
        kind: "qa",
        front: face("A source has an activity of 800 Bq and a half-life of 3 days. What is its activity after 9 days?"),
        back: face("100 Bq: 9 days is three half-lives, 800 → 400 → 200 → 100."),
      },
      {
        key: "random",
        sub: "half-life",
        kind: "fact",
        front: face("Can you predict when one particular nucleus will decay?"),
        back: face("No. Decay is random; only the fraction of a large sample that decays in a given time can be predicted."),
      },
      {
        key: "find-half-life",
        sub: "half-life",
        kind: "qa",
        front: face("A count rate falls from 640 to 80 counts per minute in 30 minutes. What is the half-life?"),
        back: face("10 minutes: 640 → 320 → 160 → 80 is three half-lives in 30 minutes."),
      },
    ]),
  ];
}
