import { b, callout, def, em, figure, frac, line, m, math, MS2, ol, p, step, sub, table, v, worked } from "../build";
import { LEARNING_CONTENT_VERSION, SYNTHETIC, type RevisionNote } from "../model";

/*
 * Physics 0625 sample revision notes (Phase 1B.4). ORIGINAL SYNTHETIC CONTENT written for the
 * prototype: accurate school physics, but not reviewed by an examiner or teacher and not claimed
 * to match any board's syllabus wording. Topic and subtopic ids come from the sample topic list
 * (`data/syllabus.ts`).
 */

const SUBJECT = "caie/igcse/physics-0625";
const SYLLABUS = "sample/physics/v1";

const motion: RevisionNote = {
  id: `note:${SUBJECT}:physics.motion`,
  version: LEARNING_CONTENT_VERSION,
  subjectKey: SUBJECT,
  syllabusVersion: SYLLABUS,
  topicId: "physics.motion",
  title: "Motion",
  intro: ["How fast something moves, how quickly its speed changes, and how graphs show both."],
  objectives: [
    ["Define speed and velocity and use ", m(v("v"), " = ", frac([v("s")], [v("t")])), "."],
    ["Define acceleration and calculate it from a change in velocity."],
    ["Read distance–time and speed–time graphs, using gradients and areas."],
  ],
  sections: [
    {
      id: "speed-and-velocity",
      subtopicId: "physics.motion.speed-and-velocity",
      title: "Speed and velocity",
      minutes: 4,
      blocks: [
        def("Speed", "The distance travelled per unit time."),
        def("Velocity", "Speed in a given direction. Velocity is a vector: it has a size and a direction."),
        math("speed equals distance divided by time", v("v"), " = ", frac([v("s")], [v("t")])),
        table(
          ["Quantity", "Symbol", "Unit"],
          [
            ["distance", [m(v("s"))], "metre (m)"],
            ["time", [m(v("t"))], "second (s)"],
            ["speed", [m(v("v"))], "metre per second (m/s)"],
          ],
          "The speed equation and its units",
        ),
        p(
          "When speed changes during a journey, the equation gives the ",
          b("average speed"),
          ": the total distance divided by the total time taken.",
        ),
        callout(
          "key",
          "Scalars and vectors",
          p("Speed and distance are scalars: they have size only. Velocity and displacement are vectors: they also have a direction."),
          p("Two cars at 20 m/s on opposite sides of a road have the same speed but different velocities."),
        ),
        worked(
          "Worked example: average speed",
          ["A cyclist travels 1.2 km in 4 minutes. Calculate the cyclist's average speed in m/s."],
          [
            step("Convert to metres and seconds", line("1.2 kilometres equals 1200 metres; 4 minutes equals 240 seconds", "1.2 km = 1200 m;  4 min = 240 s")),
            step("Write the equation", line("v equals s over t", v("v"), " = ", frac([v("s")], [v("t")]))),
            step("Substitute and calculate", line("v equals 1200 over 240, which is 5.0", v("v"), " = ", frac(["1200"], ["240"]), " = 5.0")),
          ],
          ["Average speed = ", b("5.0 m/s")],
        ),
        callout("mistake", "Common mistake", p("Dividing kilometres by minutes gives km/min, not m/s. Convert to metres and seconds before you substitute.")),
      ],
    },
    {
      id: "acceleration",
      subtopicId: "physics.motion.acceleration",
      title: "Acceleration",
      minutes: 4,
      blocks: [
        def("Acceleration", "The change in velocity per unit time."),
        math("a equals change in v over change in t", v("a"), " = ", frac(["Δ", v("v")], ["Δ", v("t")])),
        p(
          "Acceleration is measured in metres per second squared, ",
          m(...MS2),
          ". An acceleration of 2 ",
          m(...MS2),
          " means the velocity increases by 2 m/s every second.",
        ),
        p("A negative acceleration is a ", b("deceleration"), ": the object slows down."),
        worked(
          "Worked example: acceleration",
          ["A car speeds up from 4.0 m/s to 16 m/s in 6.0 s. Calculate its acceleration."],
          [
            step("Find the change in velocity", line("change in v equals 16 minus 4.0, which is 12 metres per second", "Δ", v("v"), " = 16 − 4.0 = 12 m/s")),
            step("Write the equation", line("a equals change in v over change in t", v("a"), " = ", frac(["Δ", v("v")], ["Δ", v("t")]))),
            step("Substitute and calculate", line("a equals 12 over 6.0, which is 2.0", v("a"), " = ", frac(["12"], ["6.0"]), " = 2.0")),
          ],
          ["Acceleration = ", b("2.0 "), m(...MS2)],
        ),
        callout(
          "fact",
          "Free fall",
          p(
            "Near the Earth's surface, an object falling with no air resistance accelerates at about ",
            m(v("g"), " = 9.8 ", ...MS2),
            ", whatever its mass.",
          ),
        ),
        callout("tip", "Exam technique", p("Write the equation, show the substitution, then give the answer with its unit. Method marks can be earned even if the final value is wrong.")),
      ],
    },
    {
      id: "motion-graphs",
      subtopicId: "physics.motion.motion-graphs",
      title: "Motion graphs",
      minutes: 6,
      blocks: [
        p("Two graphs describe motion along a straight line. What a gradient or an area means depends on which graph you are reading."),
        table(
          ["Graph", "Gradient", "Area under the line", "Horizontal line"],
          [
            ["distance–time", "speed", "no meaning", "at rest"],
            ["speed–time", "acceleration", "distance travelled", "constant speed"],
          ],
          "What each feature of a motion graph shows",
        ),
        figure(
          { kind: "graph", x: { label: "time / s", max: 10, step: 2 }, y: { label: "speed / (m/s)", max: 10, step: 2 }, series: [{ points: [[0, 0], [4, 8], [10, 8]] }] },
          "Speed–time graph. The line rises in a straight line from 0 m/s at 0 s to 8 m/s at 4 s, then stays horizontal at 8 m/s until 10 s.",
          "A trolley speeds up steadily for 4 s, then moves at a constant speed.",
          0.8,
        ),
        worked(
          "Worked example: reading the graph",
          ["Use the speed–time graph above. Find the acceleration in the first 4 s and the total distance travelled in 10 s."],
          [
            step("Acceleration is the gradient", line("a equals 8 over 4, which is 2.0 metres per second squared", v("a"), " = ", frac(["8"], ["4"]), " = 2.0 ", ...MS2)),
            step("Distance is the area: triangle for 0–4 s", line("one half times 4 times 8 equals 16 metres", frac(["1"], ["2"]), " × 4 × 8 = 16 m")),
            step("Rectangle for 4–10 s", line("6 times 8 equals 48 metres", "6 × 8 = 48 m")),
            step("Add the areas", line("16 plus 48 equals 64 metres", "16 + 48 = 64 m")),
          ],
          ["Acceleration = ", b("2.0 "), m(...MS2), "; distance = ", b("64 m")],
        ),
        callout("mistake", "Common mistake", p("The gradient of a ", em("distance"), "–time graph is speed, not acceleration. Check the axis labels before you calculate.")),
        callout("tip", "Exam technique", p("For an area under a sloping line, split the shape into triangles and rectangles, and draw them on the graph so the examiner can follow your working.")),
      ],
    },
  ],
  summary: [
    [m(v("v"), " = ", frac([v("s")], [v("t")])), ": average speed is total distance ÷ total time."],
    ["Velocity is speed in a given direction (a vector)."],
    [m(v("a"), " = ", frac(["Δ", v("v")], ["Δ", v("t")])), ", measured in ", m(...MS2), "; deceleration is negative acceleration."],
    ["Speed–time graphs: gradient = acceleration, area = distance."],
  ],
  related: [
    { topicId: "physics.forces", why: "Forces cause acceleration" },
    { topicId: "physics.energy", why: "Moving objects store kinetic energy" },
  ],
  video: null,
  editorial: SYNTHETIC,
};

const thermal: RevisionNote = {
  id: `note:${SUBJECT}:physics.thermal-physics`,
  version: LEARNING_CONTENT_VERSION,
  subjectKey: SUBJECT,
  syllabusVersion: SYLLABUS,
  topicId: "physics.thermal-physics",
  title: "Thermal physics",
  intro: ["How particles explain solids, liquids and gases, how much energy heating takes, and how thermal energy moves."],
  objectives: [
    ["Describe solids, liquids and gases with the particle model."],
    ["Use ", m("Δ", v("E"), " = ", v("m"), v("c"), "Δ", v("θ")), " to calculate thermal energy."],
    ["Explain conduction, convection and radiation."],
  ],
  sections: [
    {
      id: "kinetic-particle-model",
      subtopicId: "physics.thermal-physics.kinetic-particle-model",
      title: "Kinetic particle model",
      minutes: 5,
      blocks: [
        p("All matter is made of tiny particles that are always moving. How they are arranged and how they move explains the three states of matter."),
        table(
          ["State", "Arrangement", "Motion", "Separation"],
          [
            ["Solid", "regular pattern", "vibrate about fixed positions", "very close together"],
            ["Liquid", "irregular, touching", "slide past each other", "close together"],
            ["Gas", "random", "move quickly in all directions", "far apart"],
          ],
          "Particles in the three states of matter",
        ),
        def("Temperature", "A measure of the average kinetic energy of the particles. Hotter means faster particles on average."),
        callout(
          "key",
          "Gas pressure",
          p("Gas particles collide with the walls of their container. Each collision exerts a force, and the force per unit area is the pressure."),
          p("Heating a gas in a fixed volume makes the particles move faster, so they hit the walls more often and harder: the pressure rises."),
        ),
        p("For a fixed mass of gas at constant temperature, pressure and volume are inversely proportional:"),
        math("p times V is constant; p one V one equals p two V two", v("p"), sub("1"), v("V"), sub("1"), " = ", v("p"), sub("2"), v("V"), sub("2")),
        callout(
          "fact",
          "Evidence for moving particles",
          p("Smoke particles seen through a microscope jitter about at random. They are being hit by fast-moving air molecules too small to see."),
        ),
      ],
    },
    {
      id: "specific-heat-capacity",
      subtopicId: "physics.thermal-physics.specific-heat-capacity",
      title: "Specific heat capacity",
      minutes: 5,
      blocks: [
        def("Specific heat capacity", "The energy needed per unit mass to raise the temperature by one degree."),
        math("change in E equals m times c times change in theta", "Δ", v("E"), " = ", v("m"), v("c"), "Δ", v("θ")),
        table(
          ["Quantity", "Symbol", "Unit"],
          [
            ["energy transferred", [m("Δ", v("E"))], "joule (J)"],
            ["mass", [m(v("m"))], "kilogram (kg)"],
            ["specific heat capacity", [m(v("c"))], "J/(kg °C)"],
            ["temperature change", [m("Δ", v("θ"))], "°C"],
          ],
        ),
        worked(
          "Worked example: heating water",
          ["0.50 kg of water is heated from 20 °C to 60 °C. The specific heat capacity of water is 4200 J/(kg °C). Calculate the energy transferred."],
          [
            step("Find the temperature change", line("change in theta equals 60 minus 20, which is 40 degrees", "Δ", v("θ"), " = 60 − 20 = 40 °C")),
            step("Substitute into the equation", line("change in E equals 0.50 times 4200 times 40", "Δ", v("E"), " = 0.50 × 4200 × 40")),
            step("Calculate", line("change in E equals 84 000 joules", "Δ", v("E"), " = 84 000 J")),
          ],
          ["Energy transferred = ", b("84 000 J"), " (84 kJ)"],
        ),
        p("To measure it in the laboratory:"),
        ol(
          "Measure the mass of the block or liquid.",
          "Record the starting temperature.",
          "Heat it with an electric heater; find the energy from power × time (or a joulemeter).",
          "Record the final temperature and calculate c.",
        ),
        callout("mistake", "Common mistakes", p("Using the final temperature instead of the temperature change, or the mass in grams instead of kilograms.")),
      ],
    },
    {
      id: "thermal-transfer",
      subtopicId: "physics.thermal-physics.thermal-transfer",
      title: "Thermal transfer",
      minutes: 5,
      blocks: [
        table(
          ["Method", "Where it happens", "How"],
          [
            ["Conduction", "mainly solids", "vibrating particles pass energy to neighbours; in metals, free electrons also carry it"],
            ["Convection", "liquids and gases", "heated fluid expands, becomes less dense and rises; cooler fluid sinks"],
            ["Radiation", "anywhere, even a vacuum", "infrared waves; no medium is needed"],
          ],
          "The three ways thermal energy is transferred",
        ),
        callout(
          "key",
          "Convection currents",
          ol(
            "Fluid near the heater is heated.",
            "It expands, so its density decreases.",
            "The warmer, less dense fluid rises.",
            "Cooler, denser fluid sinks to take its place, and the cycle repeats.",
          ),
        ),
        callout(
          "fact",
          "Surfaces and radiation",
          p("Dull black surfaces are good absorbers and good emitters of infrared radiation. Shiny white or silver surfaces are poor absorbers and poor emitters."),
        ),
        callout("mistake", "Common mistake", p("Writing “heat rises”. Say that the warmer fluid rises because it is less dense.")),
        callout("tip", "Exam technique", p("When asked to explain using particles, describe what the particles do (move faster, spread out), not just what you see.")),
      ],
    },
  ],
  summary: [
    ["Solids vibrate in place, liquids slide past each other, gases move fast and far apart."],
    ["Temperature measures the average kinetic energy of the particles."],
    [m("Δ", v("E"), " = ", v("m"), v("c"), "Δ", v("θ")), ": use the temperature change and the mass in kg."],
    ["Conduction, convection and radiation transfer thermal energy; only radiation crosses a vacuum."],
  ],
  related: [
    { topicId: "physics.energy", why: "Energy stores and efficiency" },
    { topicId: "physics.waves", why: "Infrared is part of the electromagnetic spectrum" },
  ],
  video: null,
  editorial: SYNTHETIC,
};

export const PHYSICS_NOTES: readonly RevisionNote[] = [motion, thermal];
