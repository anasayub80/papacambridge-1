import type { Subject } from "./curriculum";
import { getPastPapers, type PastPaper, type PastPaperCollection } from "./past-papers";

/**
 * Synthetic topic lists for the Phase 1A.4 prototype (topical papers, revision notes, syllabus
 * outlines). They are broad school topics picked per subject family, not any board's syllabus
 * structure: the real topic tree comes from each syllabus once content is inventoried and approved.
 * Every page that shows them says so.
 */

export interface SampleTopic {
  readonly slug: string;
  readonly name: string;
  readonly subtopics: readonly string[];
}

type TopicFamily =
  | "maths"
  | "biology"
  | "chemistry"
  | "physics"
  | "combined-science"
  | "computing"
  | "economics"
  | "business"
  | "accounting"
  | "geography"
  | "history"
  | "english"
  | "literature"
  | "modern-language"
  | "social-science"
  | "religion";

type RawTopic = readonly [string, readonly string[]];

const FAMILIES: Readonly<Record<TopicFamily, readonly RawTopic[]>> = {
  maths: [
    ["Number", ["Types of number", "Fractions, decimals and percentages", "Standard form", "Ratio and proportion"]],
    ["Algebra", ["Expressions and formulae", "Equations", "Inequalities", "Sequences"]],
    ["Functions and graphs", ["Function notation", "Straight-line graphs", "Quadratic graphs", "Gradients and areas"]],
    ["Coordinate geometry", ["Distance and midpoint", "Equation of a line", "Parallel and perpendicular lines"]],
    ["Geometry", ["Angles", "Properties of shapes", "Circle theorems", "Similarity and congruence"]],
    ["Mensuration", ["Perimeter and area", "Surface area", "Volume"]],
    ["Trigonometry", ["Right-angled triangles", "Sine and cosine rules", "Bearings"]],
    ["Vectors and transformations", ["Vector notation", "Translations and reflections", "Rotations and enlargements"]],
    ["Probability", ["Single events", "Combined events", "Tree diagrams"]],
    ["Statistics", ["Averages and spread", "Charts and diagrams", "Cumulative frequency"]],
  ],
  biology: [
    ["Cells", ["Cell structure", "Specialised cells", "Magnification"]],
    ["Movement in and out of cells", ["Diffusion", "Osmosis", "Active transport"]],
    ["Biological molecules", ["Carbohydrates", "Proteins", "Lipids", "Food tests"]],
    ["Enzymes", ["How enzymes work", "Temperature and pH"]],
    ["Nutrition", ["Photosynthesis", "Human diet", "Digestion"]],
    ["Transport", ["Transport in plants", "The heart", "Blood and vessels"]],
    ["Respiration and gas exchange", ["Aerobic respiration", "Anaerobic respiration", "Gas exchange in humans"]],
    ["Coordination and response", ["The nervous system", "Hormones", "Homeostasis"]],
    ["Reproduction and inheritance", ["Reproduction in plants", "Reproduction in humans", "Genetics", "Variation"]],
    ["Ecology", ["Food chains and webs", "Nutrient cycles", "Human impact"]],
  ],
  chemistry: [
    ["States of matter", ["Particle model", "Changes of state", "Diffusion"]],
    ["Atoms and bonding", ["Atomic structure", "Ionic bonding", "Covalent bonding", "Metallic bonding"]],
    ["Stoichiometry", ["Formulae and equations", "The mole", "Reacting masses"]],
    ["Electrochemistry", ["Electrolysis", "Cells and batteries"]],
    ["Energetics", ["Exothermic and endothermic reactions", "Bond energies"]],
    ["Rates and equilibrium", ["Rates of reaction", "Reversible reactions"]],
    ["Acids, bases and salts", ["Properties of acids and bases", "Preparing salts", "Titrations"]],
    ["The periodic table", ["Groups and periods", "Group trends", "Transition elements"]],
    ["Metals", ["Reactivity series", "Extraction", "Corrosion"]],
    ["Organic chemistry", ["Hydrocarbons", "Alcohols", "Polymers"]],
  ],
  physics: [
    ["Motion", ["Speed and velocity", "Acceleration", "Motion graphs"]],
    ["Forces", ["Resultant forces", "Momentum", "Pressure"]],
    ["Energy", ["Energy stores", "Work and power", "Efficiency"]],
    ["Thermal physics", ["Kinetic particle model", "Specific heat capacity", "Thermal transfer"]],
    ["Waves", ["Properties of waves", "Light", "Sound", "Electromagnetic spectrum"]],
    ["Electricity", ["Current and charge", "Resistance", "Circuits"]],
    ["Magnetism", ["Magnetic fields", "Electromagnetic induction", "Transformers"]],
    ["Nuclear physics", ["Atomic model", "Radioactivity", "Half-life"]],
    ["Space physics", ["The solar system", "Stars and the universe"]],
  ],
  "combined-science": [
    ["Cells and organisms", ["Cell structure", "Diffusion and osmosis", "Enzymes"]],
    ["Human biology", ["Nutrition", "Transport", "Respiration"]],
    ["Plants and ecology", ["Photosynthesis", "Food webs"]],
    ["Atoms and bonding", ["Atomic structure", "Ionic and covalent bonding"]],
    ["Chemical reactions", ["Equations", "Rates of reaction", "Acids and salts"]],
    ["Materials", ["Metals", "Organic chemistry"]],
    ["Forces and motion", ["Speed and acceleration", "Forces"]],
    ["Energy and waves", ["Energy transfers", "Waves and light"]],
    ["Electricity and magnetism", ["Circuits", "Magnetic effects"]],
  ],
  computing: [
    ["Data representation", ["Number systems", "Text, sound and images", "Compression"]],
    ["Hardware", ["Processor architecture", "Input and output", "Storage"]],
    ["Networks", ["Network types", "Protocols", "The internet"]],
    ["Security", ["Threats", "Protection methods"]],
    ["Algorithms", ["Searching and sorting", "Pseudocode", "Flowcharts"]],
    ["Programming", ["Variables and data types", "Selection and iteration", "Subroutines"]],
    ["Databases", ["Tables and records", "Queries"]],
    ["Logic", ["Logic gates", "Truth tables"]],
  ],
  economics: [
    ["The basic economic problem", ["Scarcity and choice", "Opportunity cost", "Factors of production"]],
    ["Markets", ["Demand and supply", "Price elasticity", "Market failure"]],
    ["Firms and workers", ["Costs and revenue", "Market structures", "Labour markets"]],
    ["Government and the economy", ["Fiscal policy", "Monetary policy", "Inflation and unemployment"]],
    ["Development", ["Living standards", "Population"]],
    ["International trade", ["Specialisation", "Exchange rates", "Balance of payments"]],
  ],
  business: [
    ["Business activity", ["Purpose of business", "Types of organisation", "Objectives"]],
    ["People in business", ["Motivation", "Organisation structure", "Recruitment"]],
    ["Marketing", ["Market research", "The marketing mix"]],
    ["Operations", ["Production methods", "Quality", "Location"]],
    ["Finance", ["Sources of finance", "Cash flow", "Financial statements"]],
    ["External influences", ["Economic factors", "Environmental and ethical issues"]],
  ],
  accounting: [
    ["Fundamentals", ["The accounting equation", "Double entry"]],
    ["Sources and recording of data", ["Books of prime entry", "Ledgers"]],
    ["Verification", ["Trial balance", "Bank reconciliation", "Control accounts"]],
    ["Accounting procedures", ["Depreciation", "Accruals and prepayments"]],
    ["Financial statements", ["Income statements", "Statements of financial position"]],
    ["Analysis and interpretation", ["Ratios", "Interpreting results"]],
  ],
  geography: [
    ["Population", ["Population change", "Migration", "Population structure"]],
    ["Settlement", ["Urbanisation", "Urban problems"]],
    ["Natural hazards", ["Earthquakes and volcanoes", "Tropical storms"]],
    ["Rivers and coasts", ["River processes", "Coastal processes", "Flooding"]],
    ["Weather and climate", ["Weather measurement", "Climate change"]],
    ["Development and resources", ["Measuring development", "Energy and water"]],
  ],
  history: [
    ["Source skills", ["Reading sources", "Comparing sources", "Reliability"]],
    ["Causes and consequences", ["Long-term causes", "Short-term triggers", "Effects"]],
    ["Change and continuity", ["Turning points", "Continuity"]],
    ["Significance", ["Judging significance", "Interpretations"]],
    ["Extended writing", ["Planning an answer", "Reaching a judgement"]],
  ],
  english: [
    ["Reading for meaning", ["Explicit and implicit ideas", "Selecting evidence"]],
    ["Language analysis", ["Word choice", "Structure", "Effects on the reader"]],
    ["Summary writing", ["Selecting points", "Writing concisely"]],
    ["Directed writing", ["Audience and purpose", "Letters, articles and speeches"]],
    ["Composition", ["Descriptive writing", "Narrative writing"]],
    ["Accuracy", ["Spelling and punctuation", "Sentence variety"]],
  ],
  literature: [
    ["Poetry", ["Form and structure", "Imagery", "Comparison"]],
    ["Prose", ["Narrative voice", "Characterisation", "Setting"]],
    ["Drama", ["Dramatic techniques", "Staging"]],
    ["Unseen texts", ["First reading", "Planning a response"]],
    ["Essay writing", ["Building an argument", "Using quotations"]],
  ],
  "modern-language": [
    ["Listening", ["Gist and detail", "Inference"]],
    ["Reading", ["Comprehension", "Translation into English"]],
    ["Writing", ["Short messages", "Extended writing", "Translation from English"]],
    ["Speaking", ["Role play", "Conversation"]],
    ["Grammar", ["Tenses", "Agreement", "Word order"]],
    ["Vocabulary", ["Everyday life", "Education and work", "The wider world"]],
  ],
  "social-science": [
    ["Key concepts", ["Core terms", "Theories"]],
    ["Research methods", ["Types of data", "Sampling", "Ethics"]],
    ["Applied topics", ["Case studies", "Evaluating evidence"]],
    ["Extended writing", ["Planning an answer", "Evaluation"]],
  ],
  religion: [
    ["Beliefs and teachings", ["Core beliefs", "Sources of authority"]],
    ["Practices", ["Worship", "Festivals"]],
    ["Ethics", ["Moral reasoning", "Applied issues"]],
    ["History and culture", ["Key events", "Influence today"]],
    ["Extended writing", ["Planning an answer", "Evaluation"]],
  ],
};

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** The sample topic family a subject uses (shared by every subject of that kind). */
export function topicFamily(subject: Subject): TopicFamily {
  return familyFor(subject);
}

export type { TopicFamily };

/** A URL-safe slug, shared with the syllabus ids so a subtopic's slug never drifts. */
export function topicSlug(value: string): string {
  return slug(value);
}

function familyFor(subject: Subject): TopicFamily {
  const name = subject.name.toLowerCase();
  if (name.includes("math")) return "maths";
  if (name.includes("combined") || name.includes("co-ordinated") || name === "sciences") return "combined-science";
  if (name.includes("biology")) return "biology";
  if (name.includes("chemistry")) return "chemistry";
  if (name.includes("physics")) return "physics";
  if (name.includes("computer") || name.includes("computing") || name.includes("information")) return "computing";
  if (name.includes("economics")) return "economics";
  if (name.includes("accounting")) return "accounting";
  if (name.includes("business")) return "business";
  if (name.includes("geography")) return "geography";
  if (name.includes("history") || name.includes("pakistan") || name.includes("classical")) return "history";
  if (name.includes("literature")) return "literature";
  if (name.includes("english") || name.includes("welsh") || name.includes("irish")) return "english";
  if (name.includes("french") || name.includes("spanish") || name.includes("german")) return "modern-language";
  if (name.includes("relig") || name.includes("islamiyat")) return "religion";
  switch (subject.group) {
    case "mathematics":
      return "maths";
    case "sciences":
      return "combined-science";
    case "languages":
      return "english";
    case "business-computing":
      return "business";
    default:
      return "social-science";
  }
}

const TOPICS_BY_FAMILY = new Map<TopicFamily, SampleTopic[]>(
  (Object.entries(FAMILIES) as Array<[TopicFamily, readonly RawTopic[]]>).map(([family, raw]) => [
    family,
    raw.map(([name, subtopics]) => ({ slug: slug(name), name, subtopics })),
  ]),
);

/** The sample topic list for a subject (never empty). */
export function getTopics(subject: Subject): readonly SampleTopic[] {
  return TOPICS_BY_FAMILY.get(familyFor(subject)) ?? [];
}

export function getTopic(subject: Subject, topicSlug: string): SampleTopic | undefined {
  return getTopics(subject).find((topic) => topic.slug === topicSlug);
}

/** Previous and next topic, for the notes reading order. */
export function neighbourTopics(subject: Subject, topicSlug: string) {
  const topics = getTopics(subject);
  const index = topics.findIndex((topic) => topic.slug === topicSlug);
  return { previous: index > 0 ? topics[index - 1] : undefined, next: index >= 0 ? topics[index + 1] : undefined };
}

// ---------------------------------------------------------------------------
// Topical questions: each sample paper's questions, spread over the sample topics
// ---------------------------------------------------------------------------

export interface TopicalQuestion {
  /** Question number in the paper. */
  readonly number: number;
  readonly topic: string;
  readonly subtopic: string;
  readonly paper: PastPaper;
}

/** Small deterministic hash (FNV-1a), so the same paper always maps to the same topics. */
function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const QUESTIONS_CACHE = new WeakMap<PastPaperCollection, TopicalQuestion[]>();

/**
 * Every sample paper gets 6–11 questions, each placed in one sample topic and subtopic. Question
 * numbers and their topics are synthetic: they show how topical browsing works, not what any paper
 * contains.
 */
export function getTopicalQuestions(collection: PastPaperCollection): readonly TopicalQuestion[] {
  const cached = QUESTIONS_CACHE.get(collection);
  if (cached) return cached;
  const topics = getTopics(collection.subject);
  const questions: TopicalQuestion[] = [];
  for (const paper of collection.papers) {
    const count = 6 + (hash(paper.slug) % 6);
    for (let number = 1; number <= count; number += 1) {
      const h = hash(`${paper.slug}#${number}`);
      const topic = topics[h % topics.length]!;
      const subtopic = topic.subtopics[(h >>> 8) % topic.subtopics.length]!;
      questions.push({ number, topic: topic.slug, subtopic, paper });
    }
  }
  QUESTIONS_CACHE.set(collection, questions);
  return questions;
}

/** Topical papers need sample papers to draw questions from, and the subject must list the category. */
export function hasTopicalPapers(subject: Subject): boolean {
  return subject.resources.includes("topical-papers") && getPastPapers(subject) !== null;
}

export function countQuestionsByTopic(collection: PastPaperCollection): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const question of getTopicalQuestions(collection)) {
    counts.set(question.topic, (counts.get(question.topic) ?? 0) + 1);
  }
  return counts;
}

/** Revision notes and the syllabus outline follow the subject's applicable categories. */
export function hasRevisionNotes(subject: Subject): boolean {
  return subject.resources.includes("revision-notes");
}

export function hasSyllabusPage(subject: Subject): boolean {
  return subject.resources.includes("syllabus");
}
