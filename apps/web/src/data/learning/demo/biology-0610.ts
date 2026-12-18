import { face, sub } from "../build";
import type { FlashcardDeck } from "../model";
import { demoDeck, type DemoCard } from "./deck";

/*
 * Demo flashcards: Biology 0610 (IGCSE). ORIGINAL SYNTHETIC cards for reviewing the flashcards
 * feature, on the shared sample topic tree; not any exam board's content, not reviewed by a teacher
 * or examiner, and not endorsed by anyone. Cells and Movement in and out of cells already have
 * sample decks (`../biology/cards.ts`), so this file covers only the other topics.
 */

const SUBJECT = "caie/igcse/biology-0610";
const deck = (topic: string, title: string, cards: readonly DemoCard[]) => demoDeck(SUBJECT, "biology", topic, title, cards);

export function biology0610Decks(): FlashcardDeck[] {
  return [
    deck("enzymes", "Enzymes", [
      { key: "catalyst", sub: "how-enzymes-work", kind: "definition", front: face("What is a catalyst?"), back: face("A substance that speeds up a chemical reaction without being changed or used up by it.") },
      { key: "enzyme", sub: "how-enzymes-work", kind: "definition", front: face("What is an enzyme?"), back: face("A protein that acts as a biological catalyst, speeding up a specific reaction in a living organism.") },
      { key: "active-site", sub: "how-enzymes-work", kind: "definition", front: face("What is the active site of an enzyme?"), back: face("The part of the enzyme's surface where the substrate binds and the reaction takes place.") },
      { key: "specific", sub: "how-enzymes-work", kind: "qa", front: face("Why can each enzyme catalyse only one kind of reaction?"), back: face("Its active site has a particular shape that only one substrate fits: the two shapes are complementary.") },
      {
        key: "es-complex",
        sub: "how-enzymes-work",
        kind: "qa",
        front: face("What happens, step by step, when an enzyme meets its substrate?"),
        back: face("The substrate binds to the active site, forming an enzyme–substrate complex. The reaction happens, the products leave, and the unchanged enzyme can be used again."),
      },
      { key: "why-enzymes", sub: "how-enzymes-work", kind: "fact", front: face("Why do living organisms need enzymes?"), back: face("Without them, reactions such as respiration and digestion would be far too slow at body temperature to keep cells alive.") },
      {
        key: "cold",
        sub: "temperature-and-ph",
        kind: "qa",
        front: face("Why is an enzyme-controlled reaction slow at low temperatures?"),
        back: face("The molecules have little kinetic energy, so substrate meets the active site less often and fewer enzyme–substrate complexes form."),
      },
      { key: "optimum", sub: "temperature-and-ph", kind: "definition", front: face("What is an enzyme's optimum temperature?"), back: face("The temperature at which the enzyme works fastest. Many enzymes in the human body work best at about 37 °C.") },
      {
        key: "denatured",
        sub: "temperature-and-ph",
        kind: "definition",
        front: face("What does it mean when an enzyme is denatured?"),
        back: face("Its shape, including the active site, has changed permanently, so the substrate no longer fits and the enzyme stops working."),
      },
      {
        key: "rate-temperature-graph",
        sub: "temperature-and-ph",
        kind: "diagram",
        front: face("Why does the rate of this enzyme-controlled reaction fall steeply above about 40 °C?", {
          figure: {
            fig: {
              kind: "graph",
              x: { label: "temperature / °C", max: 70, step: 10 },
              y: { label: "rate / arbitrary units", max: 10, step: 2 },
              series: [
                {
                  points: [
                    [0, 0.4],
                    [10, 1.6],
                    [20, 3.4],
                    [30, 6],
                    [40, 9],
                    [45, 8],
                    [50, 4.5],
                    [55, 1.6],
                    [60, 0.3],
                    [65, 0],
                    [70, 0],
                  ],
                  style: "smooth",
                },
              ],
            },
            alt: "Graph of rate in arbitrary units against temperature from 0 to 70 °C. The rate rises gradually from near zero to a peak at about 40 °C, then falls steeply to zero by about 60 °C.",
          },
        }),
        back: face("Above the optimum the enzyme is being denatured: its active site changes shape, so fewer and fewer substrate molecules can bind."),
      },
      {
        key: "ph",
        sub: "temperature-and-ph",
        kind: "qa",
        front: face("What happens to an enzyme if the pH moves far from its optimum?"),
        back: face("The shape of the active site changes, so the substrate fits less well and the rate drops; at an extreme pH the enzyme is denatured."),
      },
      { key: "stomach-protease", sub: "temperature-and-ph", kind: "fact", front: face("Pepsin is a protease that works in the stomach. Roughly what pH suits it best?"), back: face("A strongly acidic pH of about 2, matching the hydrochloric acid in the stomach.") },
    ]),
    deck("nutrition", "Nutrition", [
      {
        key: "photosynthesis",
        sub: "photosynthesis",
        kind: "definition",
        front: face("What is photosynthesis?"),
        back: face("The process in which plants use light energy, absorbed by chlorophyll, to make carbohydrates such as glucose from carbon dioxide and water."),
      },
      {
        key: "word-equation",
        sub: "photosynthesis",
        kind: "formula",
        front: face("Write the word equation for photosynthesis."),
        back: face("Light provides the energy; chlorophyll absorbs it.", { math: { c: ["carbon dioxide + water → glucose + oxygen"], speak: "carbon dioxide plus water gives glucose plus oxygen" } }),
      },
      {
        key: "symbol-equation",
        sub: "photosynthesis",
        kind: "formula",
        front: face("Write the balanced symbol equation for photosynthesis."),
        back: face("Light energy is absorbed by chlorophyll in the chloroplasts.", {
          math: {
            c: ["6CO", sub("2"), " + 6H", sub("2"), "O → C", sub("6"), "H", sub("12"), "O", sub("6"), " + 6O", sub("2")],
            speak: "6 C O 2 plus 6 H 2 O gives C 6 H 12 O 6 plus 6 O 2",
          },
        }),
      },
      {
        key: "light-graph",
        sub: "photosynthesis",
        kind: "diagram",
        front: face("The graph shows the rate of photosynthesis at different light intensities. Why does the rate stop rising above about 6 units?", {
          figure: {
            fig: {
              kind: "graph",
              x: { label: "light intensity / arbitrary units", max: 10, step: 2 },
              y: { label: "rate / arbitrary units", max: 10, step: 2 },
              series: [
                {
                  points: [
                    [0, 0],
                    [1, 2.4],
                    [2, 4.6],
                    [3, 6.4],
                    [4, 7.6],
                    [5, 8.2],
                    [6, 8.5],
                    [8, 8.6],
                    [10, 8.6],
                  ],
                  style: "smooth",
                },
              ],
            },
            alt: "Graph of rate of photosynthesis against light intensity from 0 to 10 units. The rate rises steeply from zero, then levels off at about 6 units of light intensity and stays constant up to 10.",
          },
        }),
        back: face("Light is no longer the limiting factor. Something else, such as the carbon dioxide concentration or the temperature, now limits the rate."),
      },
      {
        key: "mineral-ions",
        sub: "photosynthesis",
        kind: "fact",
        front: face("Why does a plant need magnesium ions and nitrate ions?"),
        back: face("Magnesium is needed to make chlorophyll. Nitrate supplies the nitrogen used to make amino acids, and so proteins."),
      },
      {
        key: "balanced-diet",
        sub: "human-diet",
        kind: "definition",
        front: face("What is a balanced diet?"),
        back: face("One that supplies every nutrient, plus fibre and water, in the right proportions, with enough energy for the person's age and activity."),
      },
      { key: "scurvy", sub: "human-diet", kind: "qa", front: face("Which disease can a lack of vitamin C cause?"), back: face("Scurvy, which causes bleeding gums and wounds that heal slowly.") },
      {
        key: "fibre",
        sub: "human-diet",
        kind: "qa",
        front: face("Why should a diet contain plenty of fibre?"),
        back: face("Fibre gives the gut contents bulk, so the muscles of the gut wall can push food along by peristalsis; this helps prevent constipation."),
      },
      {
        key: "iron",
        sub: "human-diet",
        kind: "fact",
        front: face("Why does the body need iron, and what can a shortage cause?"),
        back: face("Iron is used to make haemoglobin in red blood cells. Too little can cause anaemia, leaving a person tired and short of breath."),
      },
      {
        key: "chemical-digestion",
        sub: "digestion",
        kind: "definition",
        front: face("How does chemical digestion differ from mechanical digestion?"),
        back: face("Chemical digestion uses enzymes to break large, insoluble molecules into small, soluble ones. Mechanical digestion only breaks food into smaller pieces, e.g. by chewing."),
      },
      { key: "amylase", sub: "digestion", kind: "qa", front: face("Where is amylase produced, and what does it do?"), back: face("In the salivary glands and the pancreas. It breaks starch down into simpler sugars such as maltose.") },
      {
        key: "stomach-acid",
        sub: "digestion",
        kind: "qa",
        front: face("Give two roles of hydrochloric acid in the stomach."),
        back: face("It kills many of the microorganisms swallowed with food, and it gives the acidic pH that the stomach's protease needs."),
      },
      {
        key: "bile",
        sub: "digestion",
        kind: "qa",
        front: face("What two jobs does bile do in the small intestine?"),
        back: face("It neutralises the acid in food arriving from the stomach, and it emulsifies fats into tiny droplets, giving lipase a larger surface area to act on."),
      },
      {
        key: "villi",
        sub: "digestion",
        kind: "qa",
        front: face("How do villi help the small intestine absorb digested food?"),
        back: face("They greatly increase the surface area; their walls are one cell thick, a short diffusion distance; and dense capillaries carry absorbed nutrients away."),
      },
    ]),
    deck("transport", "Transport", [
      {
        key: "xylem-phloem",
        sub: "transport-in-plants",
        kind: "qa",
        front: face("What does xylem carry, and what does phloem carry?"),
        back: face("Xylem carries water and mineral ions up from the roots. Phloem carries sucrose and amino acids to the parts of the plant that need them."),
      },
      {
        key: "transpiration",
        sub: "transport-in-plants",
        kind: "definition",
        front: face("What is transpiration?"),
        back: face("The loss of water vapour from a plant's leaves: water evaporates from mesophyll cell surfaces into the air spaces and diffuses out through the stomata."),
      },
      {
        key: "transpiration-rate",
        sub: "transport-in-plants",
        kind: "qa",
        front: face("How do a rise in temperature and a stronger wind affect transpiration?"),
        back: face("Both increase it. Warmth speeds up evaporation and diffusion; wind carries water vapour away from the leaf, keeping the concentration gradient steep."),
      },
      {
        key: "water-pathway",
        sub: "transport-in-plants",
        kind: "qa",
        front: face("Trace the path of water from the soil to the air around a leaf."),
        back: face("Root hair cell → root cortex cells → xylem in the root, stem and leaf → mesophyll cells → evaporation into air spaces → out through the stomata."),
      },
      {
        key: "translocation",
        sub: "transport-in-plants",
        kind: "definition",
        front: face("What is translocation?"),
        back: face("The movement of sucrose and amino acids in the phloem, from where they are made or stored (sources) to where they are used or stored (sinks)."),
      },
      {
        key: "double-circulation",
        sub: "the-heart",
        kind: "definition",
        front: face("What is meant by a double circulation?"),
        back: face("Blood passes through the heart twice in each complete trip round the body: once on its way to the lungs and once on its way to the rest of the body."),
      },
      {
        key: "left-ventricle",
        sub: "the-heart",
        kind: "qa",
        front: face("Why does the left ventricle have a thicker muscular wall than the right ventricle?"),
        back: face("It pumps blood at high pressure all round the body, while the right ventricle only pumps blood a short distance to the lungs."),
      },
      {
        key: "heart-valves",
        sub: "the-heart",
        kind: "qa",
        front: face("What is the role of the valves in the heart?"),
        back: face("They close to stop blood flowing backwards, so blood moves in one direction only: from atria to ventricles to arteries."),
      },
      {
        key: "chd-risks",
        sub: "the-heart",
        kind: "fact",
        front: face("Give four risk factors for coronary heart disease."),
        back: face("Any four of: a diet high in saturated fat, smoking, lack of exercise, stress, obesity, increasing age, being male, genetic factors."),
      },
      {
        key: "red-cells",
        sub: "blood-and-vessels",
        kind: "qa",
        front: face("How are red blood cells suited to carrying oxygen?"),
        back: face("They are packed with haemoglobin, which binds oxygen; they have no nucleus, leaving more room; and their biconcave shape gives a large surface area."),
      },
      {
        key: "arteries",
        sub: "blood-and-vessels",
        kind: "qa",
        front: face("Why do arteries have thick walls containing muscle and elastic tissue?"),
        back: face("They carry blood away from the heart at high pressure. The thick wall withstands it, and the elastic tissue stretches and recoils to even out each surge."),
      },
      {
        key: "capillaries",
        sub: "blood-and-vessels",
        kind: "qa",
        front: face("How are capillaries suited to exchanging substances with tissues?"),
        back: face("Their walls are only one cell thick, giving a short diffusion distance, and they branch into networks that pass close to almost every cell."),
      },
      {
        key: "white-cells",
        sub: "blood-and-vessels",
        kind: "fact",
        front: face("What do phagocytes and lymphocytes do?"),
        back: face("Phagocytes engulf and digest pathogens (phagocytosis). Lymphocytes make antibodies, which help to destroy pathogens."),
      },
    ]),
  ];
}
