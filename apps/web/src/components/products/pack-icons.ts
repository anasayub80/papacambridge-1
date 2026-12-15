import { BookMarked, ClipboardCheck, Layers, ListTree, PenLine, Sparkles, type LucideIcon } from "lucide-react";

/** One icon per study-pack category, shared by the homepage carousel and My Library (1B.5). */
export const PACK_ICONS: Readonly<Record<string, LucideIcon>> = {
  "predicted-papers": Sparkles,
  "solved-papers": PenLine,
  "topical-papers": ListTree,
  "practice-papers": ClipboardCheck,
  "compiled-past-papers": Layers,
  "notes-and-books": BookMarked,
};
