import type { FlashcardDeck } from "../model";
import { biology0610Decks } from "./biology-0610";
import { biology5090Decks } from "./biology-5090";
import { biology9700Decks } from "./biology-9700";
import { chemistry0620Decks } from "./chemistry-0620";
import { chemistry5070Decks } from "./chemistry-5070";
import { chemistry9701Decks } from "./chemistry-9701";
import { maths0580Decks } from "./maths-0580";
import { maths4024Decks } from "./maths-4024";
import { maths9709Decks } from "./maths-9709";
import { physics0625Decks } from "./physics-0625";
import { physics5054Decks } from "./physics-5054";
import { physics9702Decks } from "./physics-9702";

/*
 * The demo flashcard decks by subject key (owner brief, 17 Dec 2026). Synthetic review content: the
 * literal check below keeps it out of a default production build (the minifier drops the branch and
 * with it every demo module), while `pnpm dev`, `pnpm dev:fixtures`, tests and the owner's test
 * deployment include it. `data/learning/flashcard-subjects.ts` lists the same subjects for search.
 */
export function demoFlashcardDecks(): Readonly<Record<string, readonly FlashcardDeck[]>> {
  if (!(process.env.NODE_ENV !== "production" || process.env.PC_FIXTURES === "1")) return {};
  return {
    "caie/igcse/mathematics-0580": maths0580Decks(),
    "caie/igcse/biology-0610": biology0610Decks(),
    "caie/igcse/chemistry-0620": chemistry0620Decks(),
    "caie/igcse/physics-0625": physics0625Decks(),
    "caie/o-level/mathematics-syllabus-d-4024": maths4024Decks(),
    "caie/o-level/biology-5090": biology5090Decks(),
    "caie/o-level/chemistry-5070": chemistry5070Decks(),
    "caie/o-level/physics-5054": physics5054Decks(),
    "caie/as-a-level/mathematics-9709": maths9709Decks(),
    "caie/as-a-level/biology-9700": biology9700Decks(),
    "caie/as-a-level/chemistry-9701": chemistry9701Decks(),
    "caie/as-a-level/physics-9702": physics9702Decks(),
  };
}
