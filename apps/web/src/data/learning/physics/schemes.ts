import { b, frac, line, m, MS2, p, step, sub, v, worked } from "../build";
import { LEARNING_CONTENT_VERSION, type QuestionScheme } from "../model";

/*
 * Mark schemes, worked solutions and common mistakes for the Physics sample topical questions
 * (Phase 1B.4). Written for these ORIGINAL SYNTHETIC questions only: they are not any board's
 * marking rules. Loaded on demand when a student reviews an answer; in production they come from
 * the server only after the student asks to see them (BLUEPRINT §3).
 */

const V = LEARNING_CONTENT_VERSION;

export const PHYSICS_SCHEMES: readonly QuestionScheme[] = [
  {
    questionId: "tq:physics.motion:01",
    version: V,
    parts: [
      {
        partId: "a",
        max: 1,
        points: [
          {
            id: "a1",
            marks: 1,
            c: ["Velocity has a direction (speed does not)."],
            accept: [["velocity is a vector and speed is a scalar"], ["velocity is speed in a given direction"]],
            reject: [["velocity is faster than speed"]],
          },
        ],
        answer: ["Velocity is speed in a given direction."],
      },
    ],
    explanation: [p("Speed tells you how fast; velocity tells you how fast and which way. That makes velocity a vector quantity.")],
    worked: [],
    mistakes: [["Saying velocity is “speed with a unit” or “a faster speed”: the difference is direction."]],
    hint: ["Think about what an arrow on a diagram would add."],
  },
  {
    questionId: "tq:physics.motion:02",
    version: V,
    parts: [
      {
        partId: "a",
        max: 2,
        points: [
          { id: "a1", marks: 1, c: [m(v("v"), " = ", frac([v("s")], [v("t")])), " or 400 ÷ 52"] },
          { id: "a2", marks: 1, c: ["7.7 m/s"], accept: [["7.69 m/s"]] },
        ],
        answer: ["7.7 m/s"],
      },
      {
        partId: "b",
        max: 1,
        points: [
          {
            id: "b1",
            marks: 1,
            c: ["The answer to (a) is an average: the runner's speed changes during the race."],
            accept: [["the runner speeds up or slows down at different points"]],
          },
        ],
      },
    ],
    explanation: [p("Average speed uses the total distance and the total time, so it hides the changes in speed during the race.")],
    worked: [
      worked(
        "Worked solution",
        ["Average speed of a runner who covers 400 m in 52 s."],
        [
          step("Write the equation", line("v equals s over t", v("v"), " = ", frac([v("s")], [v("t")]))),
          step("Substitute", line("v equals 400 over 52", v("v"), " = ", frac(["400"], ["52"]))),
          step("Calculate and round", line("v equals 7.69, which is 7.7 metres per second to 2 significant figures", v("v"), " = 7.69… ≈ 7.7 m/s")),
        ],
        ["Speed = ", b("7.7 m/s")],
      ),
    ],
    mistakes: [["Dividing time by distance (52 ÷ 400)."], ["Leaving out the unit, or giving km/h without converting."]],
    hint: ["Average speed = total distance ÷ total time."],
  },
  {
    questionId: "tq:physics.motion:03",
    version: V,
    parts: [
      {
        partId: "a",
        max: 1,
        points: [{ id: "a1", marks: 1, c: ["Constant speed (of 10 m/s)."], accept: [["steady speed"], ["not accelerating"]], reject: [["at rest"]] }],
      },
      {
        partId: "b",
        max: 2,
        points: [
          { id: "b1", marks: 1, c: [m(v("a"), " = ", frac(["Δ", v("v")], ["Δ", v("t")])), " or 10 ÷ 5"] },
          { id: "b2", marks: 1, c: ["2.0 ", m(...MS2)], accept: [["2 ", m(...MS2)]] },
        ],
        answer: ["2.0 ", m(...MS2)],
      },
      {
        partId: "c",
        max: 3,
        points: [
          { id: "c1", marks: 1, c: ["Distance is the area under the graph (or the area is used)."] },
          { id: "c2", marks: 1, c: ["25 + 100 + 25, or the correct area of any one section"] },
          { id: "c3", marks: 1, c: ["150 m"] },
        ],
        answer: ["150 m"],
      },
    ],
    explanation: [p("On a speed–time graph the gradient gives the acceleration and the area gives the distance travelled.")],
    worked: [
      worked(
        "Worked solution",
        ["Acceleration in the first 5 s, and the total distance."],
        [
          step("(b) Gradient of the first section", line("a equals 10 over 5, which is 2.0 metres per second squared", v("a"), " = ", frac(["10"], ["5"]), " = 2.0 ", ...MS2)),
          step("(c) Triangle, 0–5 s", line("one half times 5 times 10 equals 25 metres", frac(["1"], ["2"]), " × 5 × 10 = 25 m")),
          step("Rectangle, 5–15 s", line("10 times 10 equals 100 metres", "10 × 10 = 100 m")),
          step("Triangle, 15–20 s", line("one half times 5 times 10 equals 25 metres", frac(["1"], ["2"]), " × 5 × 10 = 25 m")),
          step("Total", line("25 plus 100 plus 25 equals 150 metres", "25 + 100 + 25 = 150 m")),
        ],
        ["Acceleration = ", b("2.0 "), m(...MS2), "; distance = ", b("150 m")],
      ),
    ],
    mistakes: [["Describing the flat section as “stopped”: on a speed–time graph a flat line means constant speed."], ["Multiplying 20 × 10 for the distance, which counts the triangles as rectangles."]],
    hint: ["Which feature of a speed–time graph gives distance?"],
  },
  {
    questionId: "tq:physics.motion:04",
    version: V,
    parts: [
      {
        partId: "a",
        max: 2,
        points: [
          { id: "a1", marks: 1, c: ["A straight line sloping upwards from the origin (constant speed)."] },
          { id: "a2", marks: 1, c: ["Followed by a horizontal line (stopped)."] },
        ],
        answer: ["A straight rising line, then a flat line."],
      },
    ],
    explanation: [p("On a distance–time graph the gradient is the speed: a constant speed is a straight sloping line, and a stationary object is a horizontal line.")],
    worked: [],
    mistakes: [["Drawing the line going back down to zero: distance travelled can't decrease when the object stops."]],
  },
  {
    questionId: "tq:physics.motion:05",
    version: V,
    parts: [
      {
        partId: "a",
        max: 4,
        anyOf: 4,
        points: [
          { id: "a1", marks: 1, c: ["Measure the length of the ramp (the distance travelled) with a metre rule or tape measure."] },
          { id: "a2", marks: 1, c: ["Measure the time to roll down with a stopwatch."], accept: [["light gates and a data logger"]] },
          { id: "a3", marks: 1, c: ["Calculate average speed = distance ÷ time."] },
          { id: "a4", marks: 1, c: ["Repeat and calculate a mean time."] },
          { id: "a5", marks: 1, c: ["Release the trolley from the same point each time, without pushing it."] },
        ],
      },
    ],
    explanation: [p("A full answer names both measurements and their instruments, gives the equation, and says how to make the result reliable.")],
    worked: [],
    mistakes: [["Naming the equipment but not saying what is measured with it."], ["Forgetting to say how speed is calculated from the measurements."]],
    hint: ["Speed needs two measurements. What are they, and how is each one taken?"],
  },
  {
    questionId: "tq:physics.thermal-physics:01",
    version: V,
    parts: [
      {
        partId: "a",
        max: 2,
        points: [
          { id: "a1", marks: 1, c: ["Arrangement: far apart, randomly arranged."] },
          { id: "a2", marks: 1, c: ["Motion: move quickly in random directions."], accept: [["move freely at high speed"]], reject: [["vibrate about fixed positions"]] },
        ],
      },
    ],
    explanation: [p("Gas particles are far apart compared with their size and move rapidly and randomly, colliding with each other and the walls.")],
    worked: [],
    mistakes: [["Describing a liquid (particles touching) or a solid (vibrating in place)."]],
  },
  {
    questionId: "tq:physics.thermal-physics:02",
    version: V,
    parts: [
      {
        partId: "a",
        max: 2,
        points: [
          { id: "a1", marks: 1, c: ["energy = power × time, or 50 × 300"] },
          { id: "a2", marks: 1, c: ["15 000 J"] },
        ],
        answer: ["15 000 J"],
      },
      {
        partId: "b",
        max: 2,
        points: [
          { id: "b1", marks: 1, c: [m(v("c"), " = ", frac(["Δ", v("E")], [v("m"), "Δ", v("θ")])), " or 15 000 ÷ (0.80 × 20)"] },
          { id: "b2", marks: 1, c: ["940 J/(kg °C)"], accept: [["937.5 J/(kg °C)"], ["938 J/(kg °C)"]] },
        ],
        answer: ["940 J/(kg °C)"],
      },
    ],
    explanation: [p("The heater's energy is power × time. Rearranging ΔE = mcΔθ gives c, using the temperature change (20 °C), not the final temperature.")],
    worked: [
      worked(
        "Worked solution",
        ["Energy supplied, then the specific heat capacity."],
        [
          step("(a) Energy from the heater", line("E equals 50 times 300, which is 15 000 joules", v("E"), " = 50 × 300 = 15 000 J")),
          step("(b) Temperature change", line("change in theta equals 40 minus 20, which is 20 degrees", "Δ", v("θ"), " = 40 − 20 = 20 °C")),
          step("Rearrange and substitute", line("c equals 15 000 over 0.80 times 20", v("c"), " = ", frac(["15 000"], ["0.80 × 20"]))),
          step("Calculate", line("c equals 937.5, about 940", v("c"), " = 937.5 ≈ 940 J/(kg °C)")),
        ],
        ["c = ", b("940 J/(kg °C)")],
      ),
    ],
    mistakes: [["Using 40 °C (the final temperature) instead of the 20 °C rise."], ["Using the mass in grams (800) instead of kilograms."]],
    hint: ["Find the energy first, then rearrange ΔE = mcΔθ."],
  },
  {
    questionId: "tq:physics.thermal-physics:03",
    version: V,
    parts: [
      {
        partId: "a",
        max: 2,
        points: [
          { id: "a1", marks: 1, c: ["Some energy from the heater is lost to the surroundings."], accept: [["thermal energy escapes to the air or the bench"]] },
          { id: "a2", marks: 1, c: ["So the energy used in the calculation is more than the energy that heated the block."], accept: [["so the temperature rise is smaller than expected for the energy supplied"]] },
        ],
      },
      {
        partId: "b",
        max: 1,
        points: [
          { id: "b1", marks: 1, c: ["Insulate the block."], accept: [["wrap it in an insulating layer"], ["put oil in the thermometer hole for better thermal contact"]] },
        ],
      },
    ],
    explanation: [p("The calculation assumes all of the heater's energy stays in the block. Energy lost to the surroundings makes ΔE too large for the measured temperature rise, so c comes out too high.")],
    worked: [],
    mistakes: [["Writing “heat loss” without saying how it changes the result."], ["Suggesting “repeat the experiment”: that improves reliability, not this error."]],
  },
  {
    questionId: "tq:physics.thermal-physics:04",
    version: V,
    parts: [
      {
        partId: "a",
        max: 4,
        points: [
          { id: "a1", marks: 1, c: ["Air near the heater is heated (its particles gain kinetic energy)."] },
          { id: "a2", marks: 1, c: ["The air expands: its particles move further apart."] },
          { id: "a3", marks: 1, c: ["Its density decreases, so the warm air rises."], reject: [["heat rises"]] },
          { id: "a4", marks: 1, c: ["Cooler, denser air sinks to take its place, forming a current."] },
        ],
      },
    ],
    explanation: [p("Convection is a flow of the fluid itself: density differences make warm fluid rise and cool fluid sink in a continuous loop.")],
    worked: [],
    mistakes: [["Writing “heat rises”: it is the warmer, less dense air that rises."], ["Saying the particles get bigger: they move further apart."]],
    hint: ["Link temperature, density and which way the air moves."],
  },
  {
    questionId: "tq:physics.thermal-physics:05",
    version: V,
    parts: [
      {
        partId: "a",
        max: 2,
        points: [
          { id: "a1", marks: 1, c: [m(v("p"), sub("1"), v("V"), sub("1"), " = ", v("p"), sub("2"), v("V"), sub("2")), " or 100 × 200 = ", m(v("p"), sub("2")), " × 80"] },
          { id: "a2", marks: 1, c: ["250 kPa"] },
        ],
        answer: ["250 kPa"],
      },
      {
        partId: "b",
        max: 2,
        points: [
          { id: "b1", marks: 1, c: ["The particles have less space, so they hit the walls more often (more frequent collisions)."] },
          { id: "b2", marks: 1, c: ["More force on each unit area of the walls, so the pressure is higher."] },
        ],
      },
    ],
    explanation: [p("At constant temperature the particles keep the same average speed, so a smaller volume means more collisions with the walls each second.")],
    worked: [
      worked(
        "Worked solution",
        ["New pressure after compression at constant temperature."],
        [
          step("Write the relationship", line("p one V one equals p two V two", v("p"), sub("1"), v("V"), sub("1"), " = ", v("p"), sub("2"), v("V"), sub("2"))),
          step("Substitute", line("100 times 200 equals p two times 80", "100 × 200 = ", v("p"), sub("2"), " × 80")),
          step("Rearrange", line("p two equals 20 000 over 80, which is 250 kilopascals", v("p"), sub("2"), " = ", frac(["20 000"], ["80"]), " = 250 kPa")),
        ],
        ["Pressure = ", b("250 kPa")],
      ),
    ],
    mistakes: [["Saying the particles move faster: the temperature, and so their average speed, doesn't change."], ["Dividing the wrong way and getting 40 kPa: a smaller volume must give a larger pressure."]],
  },
];
