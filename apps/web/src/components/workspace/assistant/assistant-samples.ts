import type { AssistantContext, ChatMessage, PromptId } from "./assistant-store";

/*
 * Prewritten sample replies for the study assistant prototype. They are general study advice that
 * holds for any paper (the papers are synthetic), never answers, marks or claims about a real exam,
 * and every reply is labelled "Sample reply · written in advance" on screen.
 */

export const PROMPTS: ReadonlyArray<{ id: PromptId; label: string }> = [
  { id: "approach", label: "How should I approach this paper?" },
  { id: "marks", label: "What does the mark scheme look for?" },
  { id: "plan", label: "Make a revision plan from this paper" },
];

export function promptFor(text: string): PromptId | null {
  const clean = text.trim().toLowerCase();
  return PROMPTS.find((prompt) => prompt.label.toLowerCase() === clean)?.id ?? null;
}

export function sampleReply(context: AssistantContext, prompt: PromptId | null): Pick<ChatMessage, "text" | "steps"> {
  switch (prompt) {
    case "approach":
      return {
        text: `One way to work through ${context.subject}, ${context.paper}:`,
        steps: [
          "Skim the whole paper first and note how many marks each question carries.",
          "Start with the questions you feel surest about, then come back to the rest.",
          "Show your working: marks are often given for the method, not only the answer.",
          "Afterwards, check each answer against the mark scheme and note what it rewards.",
        ],
      };
    case "marks":
      return {
        text: "A mark scheme lists the points or steps that earn marks. Open Split view to read it beside the question paper, then compare your answer line by line:",
        steps: [
          "the method or reasoning it expects",
          "the final answer, with any units or form the question asks for",
          "notes on answers that are accepted or not accepted",
        ],
      };
    case "plan":
      return {
        text: `A short plan built around this ${context.subject} paper:`,
        steps: [
          "Mark the paper with its mark scheme and list the questions where you lost marks.",
          "Group those questions by topic, then practise each topic with its topical papers.",
          "Finish with another full paper under timed conditions.",
        ],
      };
    default:
      return {
        text: "This prototype can't read or answer your question yet: its replies are written in advance to show the design. Try a suggested question to see a longer sample.",
      };
  }
}
