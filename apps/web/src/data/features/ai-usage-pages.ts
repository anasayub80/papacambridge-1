import type { FeatureFaq, FeaturePageContent } from "./page-content";

/*
 * The AI usage levels' landing pages (owner brief, 19 Dec 2026, Phase 4; owner answers 5 and 6):
 * Enhanced AI Usage (Plus), Higher AI Usage Limits (Pro) and Near-Unlimited AI Usage (Ultra). Every
 * sentence restates the plans' own words (`data/student-plans.ts`: each level's line and the AI usage
 * footnote): the plans compare their limits with each other and state no numbers, so neither does
 * this copy. No quotas, multiples, providers or what happens at a limit (not decided).
 */

/** Every AI page's caution, from the plans' footnote on AI help. */
const AI_CHECK: FeatureFaq = {
  id: "ai-accuracy", q: "Is AI help always right?",
  a: "No. The AI tools give AI-generated help and estimated marks. Check answers against your syllabus and mark schemes.",
};

/** Where the AI tools are used. */
const WHERE: FeatureFaq = {
  id: "where", q: "Where do I use the AI tools?",
  a: "Mark My Answers marks your answers on interactive past papers. The Study Assistant opens beside past papers, notes and courses, so you can ask about what you’re studying.",
};

const DEMO = {
  title: "Compare AI across the plans",
  lede: "Choose a plan to see its AI usage level and which AI tools it includes.",
  note: "Built from the Student Plans’ own lists of benefits. The levels compare the plans with each other; no plan lists a number.",
} as const;

const ACROSS = {
  title: "Across the plans",
  items: [
    "Go: every plan has a limit on how much you can use PapaCambridge AI",
    "Plus: Enhanced AI Usage, a higher limit than Go",
    "Pro: Higher AI Usage Limits, a higher limit than Plus",
    "Ultra: Near-Unlimited AI Usage, the highest; near-unlimited, not unlimited",
  ],
} as const;

const MARKING = "Mark My Answers: full papers and single answers marked automatically, with feedback";
const ASSISTANT = "Study Assistant: ask questions about your syllabus and get written answers";

export const ENHANCED_AI_USAGE_PAGE: FeaturePageContent = {
  id: "enhanced-ai-usage",
  metaTitle: "Enhanced AI Usage: more AI help with Plus",
  metaDescription:
    "Enhanced AI Usage lets you use PapaCambridge’s AI marking and study tools more often than on Go. See how AI usage rises across the Student Plans.",
  hero: {
    title: ["More room", "for AI help."],
    lede: "Enhanced AI Usage raises how often you can use PapaCambridge’s AI marking and study tools, above the limit that comes with Go.",
  },
  demo: DEMO,
  benefits: {
    title: "What it changes",
    items: [
      { icon: "check-check", title: "More answers marked", text: "Have more of your answers marked by Mark My Answers before you reach your plan’s limit." },
      { icon: "message-circle", title: "More questions answered", text: "Ask the Study Assistant more about your syllabus on the days you revise hardest." },
      { icon: "gauge", title: "Same tools, more use", text: "Plus has the same AI tools as Go. Enhanced AI Usage changes how often you can use them." },
    ],
  },
  steps: {
    title: "How it works",
    items: [
      { title: "Choose Plus", text: "Enhanced AI Usage comes with Plus. Pro and Ultra go further with higher levels." },
      { title: "Use the AI tools as usual", text: "Mark My Answers and the Study Assistant work as they do on every plan." },
      { title: "Use them more often", text: "You can use them more often than on Go before you reach your plan’s AI usage limit." },
    ],
  },
  capabilities: {
    title: "What it covers",
    lede: "Enhanced AI Usage applies to the AI tools that come with every plan.",
    groups: [{ title: "AI tools it applies to", items: [MARKING, ASSISTANT] }, ACROSS],
  },
  access: {
    title: "Included from Plus",
    text: "Enhanced AI Usage comes with Plus. Pro and Ultra include higher levels in its place: Higher AI Usage Limits and Near-Unlimited AI Usage.",
  },
  faqs: [
    {
      id: "how-much", q: "How much more can I use AI with Enhanced AI Usage?",
      a: "Plus has a higher AI usage limit than Go. The Student Plans compare their limits with each other; no plan lists a number of uses.",
    },
    {
      id: "tools", q: "Does Plus add AI tools that Go doesn’t have?",
      a: "No. Go and Plus have the same AI tools: Mark My Answers and the Study Assistant. AI Instructor 24/7 Calling starts at Pro, and Ultra AI Reasoning comes with Ultra.",
    },
    WHERE,
    AI_CHECK,
    { id: "free", q: "Is Enhanced AI Usage free?", a: "No. It’s a Student Plan benefit, included in Plus, Pro and Ultra." },
  ],
  closing: {
    title: "More AI help with Plus",
    text: "Compare the Student Plans to see everything each one includes.",
  },
};

export const HIGHER_AI_USAGE_PAGE: FeaturePageContent = {
  id: "higher-ai-usage",
  metaTitle: "Higher AI Usage Limits: more AI help with Pro",
  metaDescription:
    "Higher AI Usage Limits let you use PapaCambridge’s AI marking and study tools more often than on Plus. Included in Pro and Ultra.",
  hero: {
    title: ["A higher limit", "for AI help."],
    lede: "Pro raises your AI usage limit above Plus, so you can have more work marked and ask the Study Assistant more on the way to your exams.",
  },
  demo: DEMO,
  benefits: {
    title: "What it changes",
    items: [
      { icon: "check-check", title: "Mark more of your work", text: "Have more full papers and answers marked by Mark My Answers than Plus allows." },
      { icon: "message-circle", title: "Ask the assistant more", text: "Keep asking the Study Assistant about your syllabus for longer." },
      { icon: "calendar", title: "Room for busy weeks", text: "A higher limit leaves more room in the weeks you revise most." },
    ],
  },
  steps: {
    title: "How it works",
    items: [
      { title: "Choose Pro", text: "Higher AI Usage Limits come with Pro, and Ultra goes further." },
      { title: "Use the AI tools as usual", text: "Mark My Answers and the Study Assistant work as they do on every plan." },
      { title: "Use them more often", text: "You can use them more often than on Plus before you reach your plan’s AI usage limit." },
    ],
  },
  capabilities: {
    title: "What it covers",
    lede: "Higher AI Usage Limits apply to the AI tools that come with every plan.",
    groups: [
      { title: "AI tools it applies to", items: [MARKING, ASSISTANT] },
      { title: "Pro also adds", items: ["AI Instructor 24/7 Calling: call an AI instructor at any hour for a guided lesson (coming soon)"] },
      ACROSS,
    ],
  },
  access: {
    title: "Included from Pro",
    text: "Higher AI Usage Limits come with Pro, in place of Plus’s Enhanced AI Usage. Ultra has the highest level: Near-Unlimited AI Usage.",
  },
  faqs: [
    {
      id: "compare", q: "How does it compare with Enhanced AI Usage?",
      a: "Plus’s Enhanced AI Usage is a higher limit than Go. Pro’s Higher AI Usage Limits go above Plus, so Pro’s plan card lists only the higher one.",
    },
    {
      id: "limit", q: "Is it unlimited?",
      a: "No. Every plan has a limit on how much you can use PapaCambridge AI. Ultra’s is the highest: near-unlimited, not unlimited.",
    },
    {
      id: "tools", q: "Does Pro add AI tools as well?",
      a: "Yes. Pro adds AI Instructor 24/7 Calling, which is coming soon. Mark My Answers and the Study Assistant come with every plan.",
    },
    WHERE,
    AI_CHECK,
    { id: "free", q: "Are Higher AI Usage Limits free?", a: "No. They’re a Student Plan benefit, included in Pro and Ultra." },
  ],
  closing: {
    title: "More AI help with Pro",
    text: "Compare the Student Plans to see everything each one includes.",
  },
};

export const NEAR_UNLIMITED_AI_USAGE_PAGE: FeaturePageContent = {
  id: "near-unlimited-ai-usage",
  metaTitle: "Near-Unlimited AI Usage: the most AI help, with Ultra",
  metaDescription:
    "Ultra has the highest AI usage limit of any Student Plan: near-unlimited, not unlimited. Use AI marking and study tools freely, even in intensive revision.",
  hero: {
    title: ["The highest limit", "for AI help."],
    lede: "Use PapaCambridge’s AI study and marking tools freely, even during intensive revision. Ultra’s limit is the highest of any plan: near-unlimited, not unlimited.",
  },
  demo: DEMO,
  benefits: {
    title: "What it changes",
    items: [
      { icon: "zap", title: "Made for intensive revision", text: "Ultra’s limit leaves the most room of any plan for marking and questions." },
      { icon: "check-check", title: "Mark more full papers", text: "Have more full papers and answers marked by Mark My Answers than on any other plan." },
      { icon: "brain-circuit", title: "With Ultra AI Reasoning", text: "Ultra also adds Ultra AI Reasoning, coming soon, for complex questions worked step by step." },
    ],
  },
  steps: {
    title: "How it works",
    items: [
      { title: "Choose Ultra", text: "Near-Unlimited AI Usage comes with Ultra only." },
      { title: "Use every AI tool", text: "Ultra includes all of PapaCambridge’s AI tools, from marking to step-by-step reasoning." },
      { title: "Keep going", text: "Ultra has the highest AI usage limit of any plan." },
    ],
  },
  capabilities: {
    title: "What it covers",
    lede: "Near-Unlimited AI Usage applies to PapaCambridge’s AI tools.",
    groups: [
      {
        title: "AI tools in Ultra",
        items: [
          MARKING,
          ASSISTANT,
          "AI Instructor 24/7 Calling: call an AI instructor at any hour for a guided lesson (coming soon)",
          "Ultra AI Reasoning: top-tier AI models work through complex questions step by step (coming soon)",
        ],
      },
      ACROSS,
    ],
  },
  access: {
    title: "Included in Ultra",
    text: "Near-Unlimited AI Usage comes with Ultra only, in place of Plus’s Enhanced AI Usage and Pro’s Higher AI Usage Limits.",
  },
  faqs: [
    { id: "limit", q: "Is it unlimited?", a: "No. It’s the highest AI usage limit of any Student Plan: near-unlimited, not unlimited." },
    {
      id: "compare", q: "How does it compare with the other plans?",
      a: "Every plan has a limit on how much you can use PapaCambridge AI. Plus has a higher limit than Go, Pro a higher one than Plus, and Ultra’s is the highest.",
    },
    {
      id: "tools", q: "Which AI tools does Ultra include?",
      a: "All of them: Mark My Answers, the Study Assistant, AI Instructor 24/7 Calling and Ultra AI Reasoning. AI Instructor 24/7 Calling and Ultra AI Reasoning are coming soon.",
    },
    WHERE,
    AI_CHECK,
    { id: "free", q: "Is Near-Unlimited AI Usage free?", a: "No. It’s a Student Plan benefit, included in Ultra only." },
  ],
  closing: {
    title: "The most AI help, with Ultra",
    text: "Compare the Student Plans to see everything each one includes.",
  },
};
