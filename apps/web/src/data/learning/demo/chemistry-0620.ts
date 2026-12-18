import { face, frac, m, sub, sup, v } from "../build";
import type { FlashcardDeck } from "../model";
import { demoDeck, type DemoCard } from "./deck";

/*
 * Demo flashcards: Chemistry 0620 (IGCSE). ORIGINAL SYNTHETIC cards for reviewing the
 * flashcards feature, on the shared sample topic tree; not any exam board's content, not reviewed
 * by a teacher or examiner, and not endorsed by anyone.
 */

const SUBJECT = "caie/igcse/chemistry-0620";
const deck = (topic: string, title: string, cards: readonly DemoCard[]) => demoDeck(SUBJECT, "chemistry", topic, title, cards);

export function chemistry0620Decks(): FlashcardDeck[] {
  return [
    deck("states-of-matter", "States of matter", [
      {
        key: "solid",
        sub: "particle-model",
        kind: "qa",
        front: face("How are the particles in a solid arranged, and how do they move?"),
        back: face("Tightly packed in a regular pattern. They vibrate about fixed positions but do not move from place to place."),
      },
      {
        key: "liquid",
        sub: "particle-model",
        kind: "qa",
        front: face("How are the particles in a liquid arranged, and how do they move?"),
        back: face("Close together but irregularly arranged. They move around and slide past one another."),
      },
      {
        key: "gas",
        sub: "particle-model",
        kind: "qa",
        front: face("Describe the spacing and motion of the particles in a gas."),
        back: face("Widely spaced with no pattern. They move rapidly and randomly in all directions."),
      },
      {
        key: "no-fixed-volume",
        sub: "particle-model",
        kind: "fact",
        front: face("Which state of matter has no fixed shape and no fixed volume?"),
        back: face("A gas. Its particles spread out to fill any container, and it is easily compressed."),
      },
      {
        key: "melting",
        sub: "changes-of-state",
        kind: "definition",
        front: face("What is melting?"),
        back: face("The change from solid to liquid at the melting point, when the particles gain enough energy to break free of their fixed positions."),
      },
      {
        key: "evaporation-boiling",
        sub: "changes-of-state",
        kind: "qa",
        front: face("How is evaporation different from boiling?"),
        back: face("Evaporation happens only at the surface of a liquid, below its boiling point. Boiling happens throughout the liquid, at the boiling point."),
      },
      {
        key: "condensation",
        sub: "changes-of-state",
        kind: "definition",
        front: face("What is condensation?"),
        back: face("The change from gas to liquid, when a gas cools and its particles lose energy and move closer together."),
      },
      {
        key: "sublimation",
        sub: "changes-of-state",
        kind: "fact",
        front: face("What is it called when a solid turns straight into a gas, without melting?"),
        back: face(["Sublimation. Solid carbon dioxide, ", m("CO", sub("2"), "(s)"), ", does this as it warms up at normal air pressure."]),
      },
      {
        key: "heating-curve",
        sub: "changes-of-state",
        kind: "diagram",
        front: face("This is the heating curve of a pure substance. What is happening between 3 and 7 minutes?", {
          figure: {
            fig: {
              kind: "graph",
              x: { label: "time / min", max: 20, step: 2 },
              y: { label: "temperature / °C", max: 240, step: 40 },
              series: [
                {
                  points: [
                    [0, 20],
                    [3, 80],
                    [7, 80],
                    [12, 200],
                    [18, 200],
                    [20, 230],
                  ],
                },
              ],
            },
            alt: "Graph of temperature in °C against time in minutes. The temperature rises from 20 °C to 80 °C in the first 3 minutes, stays at 80 °C from 3 to 7 minutes, rises to 200 °C at 12 minutes, stays at 200 °C until 18 minutes, then rises to 230 °C at 20 minutes.",
          },
        }),
        back: face("It is melting at 80 °C. The energy supplied overcomes the forces between particles, so the temperature stays constant until all of it is liquid."),
      },
      {
        key: "diffusion",
        sub: "diffusion",
        kind: "definition",
        front: face("What is diffusion?"),
        back: face("The net movement of particles from a region of higher concentration to a region of lower concentration, caused by their random motion."),
      },
      {
        key: "ammonia-hcl",
        sub: "diffusion",
        kind: "qa",
        front: face(["Ammonia and hydrogen chloride diffuse towards each other along a tube. Why does the white ring form nearer the ", m("HCl"), " end?"]),
        back: face([
          m("NH", sub("3")),
          " (",
          m(v("M"), sub("r")),
          " 17) is lighter than ",
          m("HCl"),
          " (",
          m(v("M"), sub("r")),
          " 36.5), so its molecules move faster and travel further before the two gases meet.",
        ]),
      },
      {
        key: "diffusion-temperature",
        sub: "diffusion",
        kind: "fact",
        front: face("How does raising the temperature affect the rate of diffusion?"),
        back: face("Diffusion gets faster, because the particles have more kinetic energy and move more quickly."),
      },
      {
        key: "gas-vs-liquid",
        sub: "diffusion",
        kind: "qa",
        front: face("Why does a gas diffuse faster than a liquid?"),
        back: face("Gas particles move faster and have much more space between them, so they spread out and mix more quickly."),
      },
    ]),
    deck("atoms-and-bonding", "Atoms and bonding", [
      {
        key: "subatomic",
        sub: "atomic-structure",
        kind: "fact",
        front: face("Give the relative mass and relative charge of a proton, a neutron and an electron."),
        back: face("Proton: mass 1, charge +1. Neutron: mass 1, charge 0. Electron: negligible mass, charge −1."),
      },
      {
        key: "numbers",
        sub: "atomic-structure",
        kind: "definition",
        front: face("What do the proton number and the nucleon number of an atom tell you?"),
        back: face("Proton number: the number of protons in the nucleus. Nucleon number: the total number of protons and neutrons in the nucleus."),
      },
      {
        key: "isotopes",
        sub: "atomic-structure",
        kind: "definition",
        front: face("What are isotopes?"),
        back: face("Atoms of the same element with the same number of protons but different numbers of neutrons."),
      },
      {
        key: "neutron-count",
        sub: "atomic-structure",
        kind: "qa",
        front: face("A potassium atom has proton number 19 and nucleon number 39. How many neutrons does it have?"),
        back: face("39 − 19 = 20 neutrons."),
      },
      {
        key: "sodium-shells",
        sub: "atomic-structure",
        kind: "qa",
        front: face("What is the electronic configuration of a sodium atom (proton number 11)?"),
        back: face("2,8,1. It has one electron in its outer shell, so sodium is in Group I."),
      },
      {
        key: "ionic-bond",
        sub: "ionic-bonding",
        kind: "definition",
        front: face("What is an ionic bond?"),
        back: face("The strong electrostatic attraction between oppositely charged ions."),
      },
      {
        key: "magnesium-ion",
        sub: "ionic-bonding",
        kind: "formula",
        front: face("Write the equation for a magnesium atom forming its ion."),
        back: face("The atom loses its two outer electrons, leaving a full outer shell.", {
          math: { c: ["Mg → Mg", sup("2+"), " + 2e", sup("−")], speak: "magnesium gives a magnesium two plus ion plus two electrons" },
        }),
      },
      {
        key: "ionic-conduct",
        sub: "ionic-bonding",
        kind: "qa",
        front: face("Why does an ionic compound conduct electricity when molten but not when solid?"),
        back: face("When molten or dissolved, its ions are free to move and carry charge. In the solid they are held in fixed positions in the lattice."),
      },
      {
        key: "covalent-bond",
        sub: "covalent-bonding",
        kind: "definition",
        front: face("What is a covalent bond?"),
        back: face("A pair of electrons shared between two atoms."),
      },
      {
        key: "simple-molecular",
        sub: "covalent-bonding",
        kind: "qa",
        front: face("Why do simple molecular substances have low melting and boiling points?"),
        back: face("The forces between molecules are weak and need little energy to overcome. The covalent bonds inside the molecules do not break."),
      },
      {
        key: "graphite-diamond",
        sub: "covalent-bonding",
        kind: "fact",
        front: face("Why does graphite conduct electricity but diamond does not?"),
        back: face("In graphite each carbon atom bonds to three others, leaving one delocalised electron per atom free to move. In diamond all four outer electrons are in bonds."),
      },
      {
        key: "metallic-bond",
        sub: "metallic-bonding",
        kind: "definition",
        front: face("What is metallic bonding?"),
        back: face("The electrostatic attraction between a lattice of positive metal ions and a sea of delocalised electrons."),
      },
      {
        key: "malleable",
        sub: "metallic-bonding",
        kind: "qa",
        front: face("Why can metals be hammered into shape without breaking?"),
        back: face("The layers of positive ions can slide over one another, while the delocalised electrons keep holding them together."),
      },
      {
        key: "metal-conduct",
        sub: "metallic-bonding",
        kind: "qa",
        front: face("Why do metals conduct electricity, even when solid?"),
        back: face("Their delocalised electrons can move through the structure, carrying charge."),
      },
    ]),
    deck("stoichiometry", "Stoichiometry", [
      {
        key: "aluminium-oxide",
        sub: "formulae-and-equations",
        kind: "qa",
        front: face(["Aluminium forms ", m("Al", sup("3+")), " ions and oxygen forms ", m("O", sup("2−")), " ions. What is the formula of aluminium oxide?"]),
        back: face([m("Al", sub("2"), "O", sub("3")), ". Two ", m("Al", sup("3+")), " ions (total +6) balance three ", m("O", sup("2−")), " ions (total −6)."]),
      },
      {
        key: "balance-magnesium",
        sub: "formulae-and-equations",
        kind: "formula",
        front: face(["Balance this equation: ", m("Mg + O", sub("2"), " → MgO")]),
        back: face("Two magnesium atoms are needed for each oxygen molecule.", {
          math: { c: ["2Mg(s) + O", sub("2"), "(g) → 2MgO(s)"], speak: "two magnesium plus oxygen gives two magnesium oxide" },
        }),
      },
      {
        key: "state-symbols",
        sub: "formulae-and-equations",
        kind: "fact",
        front: face("What do the state symbols (s), (l), (g) and (aq) stand for?"),
        back: face("Solid, liquid, gas and aqueous (dissolved in water)."),
      },
      {
        key: "conservation",
        sub: "formulae-and-equations",
        kind: "fact",
        front: face("Why must a chemical equation be balanced?"),
        back: face("Atoms are neither created nor destroyed in a reaction, so each side must have the same number of atoms of each element."),
      },
      {
        key: "relative-formula-mass",
        sub: "the-mole",
        kind: "definition",
        front: face(["What is relative formula mass, ", m(v("M"), sub("r")), "?"]),
        back: face("The sum of the relative atomic masses of all the atoms shown in the formula."),
      },
      {
        key: "mr-calcium-carbonate",
        sub: "the-mole",
        kind: "qa",
        front: face(["Calculate ", m(v("M"), sub("r")), " for calcium carbonate, ", m("CaCO", sub("3")), ". (Ca = 40, C = 12, O = 16)"]),
        back: face("40 + 12 + (3 × 16) = 100"),
      },
      {
        key: "mole",
        sub: "the-mole",
        kind: "definition",
        front: face("What is one mole of a substance?"),
        back: face(["The amount that contains ", m("6.02 × 10", sup("23")), " particles. Its mass in grams is numerically equal to the relative atomic or formula mass."]),
      },
      {
        key: "moles-equation",
        sub: "the-mole",
        kind: "formula",
        front: face("Write the equation linking number of moles, mass and molar mass."),
        back: face("Mass in grams; molar mass in g/mol, numerically equal to the relative formula mass.", {
          math: { c: ["moles = ", frac(["mass"], ["molar mass"])], speak: "moles equals mass divided by molar mass" },
        }),
      },
      {
        key: "moles-carbon-dioxide",
        sub: "the-mole",
        kind: "qa",
        front: face(["How many moles are in 11 g of carbon dioxide, ", m("CO", sub("2")), "? (C = 12, O = 16)"]),
        back: face([m(v("M"), sub("r")), " = 44, so 11 ÷ 44 = 0.25 mol."]),
      },
      {
        key: "gas-volume",
        sub: "the-mole",
        kind: "formula",
        front: face("How do you find the volume of a gas at room temperature and pressure from the number of moles?"),
        back: face("One mole of any gas occupies 24 dm³ at room temperature and pressure.", {
          math: { c: ["volume (dm", sup("3"), ") = moles × 24"], speak: "volume in cubic decimetres equals moles times twenty-four" },
        }),
      },
      {
        key: "magnesium-oxide-mass",
        sub: "reacting-masses",
        kind: "qa",
        front: face("What mass of magnesium oxide forms when 6.0 g of magnesium burns completely? (Mg = 24, O = 16)"),
        back: face(["6.0 ÷ 24 = 0.25 mol Mg, which makes 0.25 mol MgO. ", m(v("M"), sub("r")), " of MgO = 40, so 0.25 × 40 = 10 g."]),
      },
      {
        key: "limiting-reactant",
        sub: "reacting-masses",
        kind: "definition",
        front: face("What is the limiting reactant in a reaction?"),
        back: face("The reactant that is used up first. It decides the maximum amount of product; the other reactant is in excess."),
      },
      {
        key: "yield-equation",
        sub: "reacting-masses",
        kind: "formula",
        front: face("How is percentage yield calculated?"),
        back: face("Compare the mass actually collected with the maximum mass the equation predicts.", {
          math: {
            c: ["percentage yield = ", frac(["actual yield"], ["theoretical yield"]), " × 100"],
            speak: "percentage yield equals actual yield divided by theoretical yield, times one hundred",
          },
        }),
      },
      {
        key: "yield-calculation",
        sub: "reacting-masses",
        kind: "qa",
        front: face("A reaction should make 8.0 g of product, but only 6.0 g is collected. What is the percentage yield?"),
        back: face("6.0 ÷ 8.0 × 100 = 75%"),
      },
    ]),
    deck("acids-bases-and-salts", "Acids, bases and salts", [
      {
        key: "acid",
        sub: "properties-of-acids-and-bases",
        kind: "definition",
        front: face("What is an acid, in terms of protons?"),
        back: face(["A proton donor. In water, acids release hydrogen ions, ", m("H", sup("+"), "(aq)"), "."]),
      },
      {
        key: "base-alkali",
        sub: "properties-of-acids-and-bases",
        kind: "definition",
        front: face("What is the difference between a base and an alkali?"),
        back: face(["A base is a proton acceptor, such as a metal oxide or hydroxide. An alkali is a base that dissolves in water, giving ", m("OH", sup("−"), "(aq)"), " ions."]),
      },
      {
        key: "ph-scale",
        sub: "properties-of-acids-and-bases",
        kind: "fact",
        front: face("Which pH values show an acidic, a neutral and an alkaline solution?"),
        back: face(["Below 7 is acidic, 7 is neutral and above 7 is alkaline. The lower the pH, the higher the concentration of ", m("H", sup("+")), " ions."]),
      },
      {
        key: "acid-metal",
        sub: "properties-of-acids-and-bases",
        kind: "formula",
        front: face("What forms when a dilute acid reacts with a metal such as zinc?"),
        back: face("A salt and hydrogen gas.", {
          math: {
            c: ["Zn(s) + 2HCl(aq) → ZnCl", sub("2"), "(aq) + H", sub("2"), "(g)"],
            speak: "zinc plus two hydrochloric acid gives zinc chloride plus hydrogen",
          },
        }),
      },
      {
        key: "acid-carbonate",
        sub: "properties-of-acids-and-bases",
        kind: "qa",
        front: face("What forms when an acid reacts with a metal carbonate?"),
        back: face("A salt, water and carbon dioxide, so the mixture fizzes."),
      },
      {
        key: "neutralisation",
        sub: "properties-of-acids-and-bases",
        kind: "formula",
        front: face("Write the ionic equation for neutralisation."),
        back: face("Hydrogen ions from the acid react with hydroxide ions from the alkali.", {
          math: {
            c: ["H", sup("+"), "(aq) + OH", sup("−"), "(aq) → H", sub("2"), "O(l)"],
            speak: "aqueous hydrogen ion plus aqueous hydroxide ion gives liquid water",
          },
        }),
      },
      {
        key: "copper-sulfate-crystals",
        sub: "preparing-salts",
        kind: "qa",
        front: face("Outline how to make copper(II) sulfate crystals from copper(II) oxide."),
        back: face("Stir excess copper(II) oxide into warm dilute sulfuric acid. Filter off the excess, heat the filtrate until crystals start to form, cool, then filter and dry."),
      },
      {
        key: "excess-base",
        sub: "preparing-salts",
        kind: "qa",
        front: face("Why is an insoluble base added in excess when making a salt?"),
        back: face("So that all of the acid reacts. The unreacted solid is then easy to remove by filtration."),
      },
      {
        key: "precipitation",
        sub: "preparing-salts",
        kind: "qa",
        front: face("How is an insoluble salt such as barium sulfate made?"),
        back: face("By precipitation: mix solutions of two soluble salts, such as barium chloride and sodium sulfate, then filter, wash the solid with distilled water and dry it."),
      },
      {
        key: "barium-sulfate",
        sub: "preparing-salts",
        kind: "formula",
        front: face("Write the ionic equation for the precipitation of barium sulfate."),
        back: face("Only the ions that form the solid appear; the others are spectator ions.", {
          math: {
            c: ["Ba", sup("2+"), "(aq) + SO", sub("4"), sup("2−"), "(aq) → BaSO", sub("4"), "(s)"],
            speak: "aqueous barium ion plus aqueous sulfate ion gives solid barium sulfate",
          },
        }),
      },
      {
        key: "titration-method",
        sub: "titrations",
        kind: "qa",
        front: face("When is titration the right method for making a salt?"),
        back: face("When the acid reacts with a soluble base or carbonate, such as sodium hydroxide, so there is no excess solid to filter off."),
      },
      {
        key: "end-point",
        sub: "titrations",
        kind: "fact",
        front: face("What does the indicator show in an acid–alkali titration?"),
        back: face("The end-point, when the alkali has just been neutralised. For example, thymolphthalein in the alkali turns from blue to colourless."),
      },
      {
        key: "concentration-equation",
        sub: "titrations",
        kind: "formula",
        front: face("Write the equation linking concentration, number of moles and volume of a solution."),
        back: face("Concentration in mol/dm³; volume in dm³ (divide a volume in cm³ by 1000).", {
          math: { c: ["concentration = ", frac(["moles"], ["volume"])], speak: "concentration equals moles divided by volume" },
        }),
      },
      {
        key: "titration-calculation",
        sub: "titrations",
        kind: "qa",
        front: face("25.0 cm³ of 0.100 mol/dm³ NaOH is neutralised by 20.0 cm³ of HCl. What is the concentration of the acid?"),
        back: face("Moles NaOH = 0.0250 × 0.100 = 0.00250. They react 1 : 1, so moles HCl = 0.00250, and 0.00250 ÷ 0.0200 = 0.125 mol/dm³."),
      },
    ]),
    deck("organic-chemistry", "Organic chemistry", [
      {
        key: "hydrocarbon",
        sub: "hydrocarbons",
        kind: "definition",
        front: face("What is a hydrocarbon?"),
        back: face("A compound made of carbon and hydrogen atoms only."),
      },
      {
        key: "homologous-series",
        sub: "hydrocarbons",
        kind: "definition",
        front: face("What is a homologous series?"),
        back: face("A family of compounds with the same general formula and functional group, similar chemical properties and a gradual trend in physical properties."),
      },
      {
        key: "alkane-formula",
        sub: "hydrocarbons",
        kind: "formula",
        front: face("What is the general formula of the alkanes?"),
        back: face(["For example, propane (", m(v("n"), " = 3"), ") is ", m("C", sub("3"), "H", sub("8")), "."], {
          math: { c: ["C", sub(v("n")), "H", sub("2", v("n"), "+2")], speak: "C n H two n plus two" },
        }),
      },
      {
        key: "bromine-water",
        sub: "hydrocarbons",
        kind: "qa",
        front: face("How can bromine water tell an alkene from an alkane?"),
        back: face("An alkene decolourises it, from orange to colourless. With an alkane it stays orange."),
      },
      {
        key: "cracking",
        sub: "hydrocarbons",
        kind: "fact",
        front: face("What is cracking, and why is it useful?"),
        back: face("Breaking large alkane molecules into smaller alkanes and alkenes, using heat and a catalyst. It turns less useful fractions into fuels and supplies alkenes."),
      },
      {
        key: "ethanol",
        sub: "alcohols",
        kind: "fact",
        front: face("Give the formula of ethanol and name its functional group."),
        back: face([m("C", sub("2"), "H", sub("5"), "OH"), ". Its functional group is the hydroxyl group, –OH."]),
      },
      {
        key: "fermentation",
        sub: "alcohols",
        kind: "formula",
        front: face("Write the equation for making ethanol by fermenting glucose."),
        back: face("Yeast is added and the mixture is kept warm (about 25–35 °C) with no air.", {
          math: {
            c: ["C", sub("6"), "H", sub("12"), "O", sub("6"), "(aq) → 2C", sub("2"), "H", sub("5"), "OH(aq) + 2CO", sub("2"), "(g)"],
            speak: "glucose gives two ethanol plus two carbon dioxide",
          },
        }),
      },
      {
        key: "hydration",
        sub: "alcohols",
        kind: "qa",
        front: face("How is ethanol made from ethene?"),
        back: face("Ethene reacts with steam at about 300 °C and a high pressure (around 6000 kPa), with a phosphoric acid catalyst."),
      },
      {
        key: "burning-ethanol",
        sub: "alcohols",
        kind: "formula",
        front: face("Write the balanced equation for ethanol burning completely in oxygen."),
        back: face("Carbon dioxide and water are the only products.", {
          math: {
            c: ["C", sub("2"), "H", sub("5"), "OH + 3O", sub("2"), " → 2CO", sub("2"), " + 3H", sub("2"), "O"],
            speak: "ethanol plus three oxygen gives two carbon dioxide plus three water",
          },
        }),
      },
      {
        key: "addition-polymerisation",
        sub: "polymers",
        kind: "definition",
        front: face("What is addition polymerisation?"),
        back: face("Many small alkene molecules (monomers) join into one long chain. Their double bonds open up and no other product forms."),
      },
      {
        key: "poly-ethene",
        sub: "polymers",
        kind: "qa",
        front: face("Which monomer is used to make poly(ethene)?"),
        back: face(["Ethene, ", m("CH", sub("2"), "=CH", sub("2")), ". The C=C bond in each molecule opens so that the molecules link into a chain."]),
      },
      {
        key: "condensation-polymerisation",
        sub: "polymers",
        kind: "qa",
        front: face("How is condensation polymerisation different from addition polymerisation?"),
        back: face("Each monomer has two functional groups, and a small molecule such as water is given off every time two monomers join."),
      },
      {
        key: "plastic-waste",
        sub: "polymers",
        kind: "fact",
        front: face("Why is disposing of plastics a problem?"),
        back: face("Most are non-biodegradable, so they build up in landfill sites and the oceans, and burning them can release toxic gases."),
      },
    ]),
  ];
}
