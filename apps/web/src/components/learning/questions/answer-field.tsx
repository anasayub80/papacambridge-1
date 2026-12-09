"use client";

import type { QuestionPart } from "@/data/learning/model";
import { Omega } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

/*
 * Typed answers for topical questions (Phase 1B.4): a text box sized to the expected answer, the
 * exam answer line's label and unit, and a small toolbar for what keyboards lack: superscript and
 * subscript typing (digits, signs and letters become ² ₂ …), and science and maths symbols.
 * Everything stays plain Unicode text, so answers copy, read aloud and save as they look.
 * Typing is saved after a short pause and when the box loses focus.
 */

const SUP: Readonly<Record<string, string>> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
  "+": "⁺", "-": "⁻", "=": "⁼", "(": "⁽", ")": "⁾", n: "ⁿ", i: "ⁱ", x: "ˣ",
};
const SUB: Readonly<Record<string, string>> = {
  "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
  "+": "₊", "-": "₋", "=": "₌", "(": "₍", ")": "₎", a: "ₐ", e: "ₑ", o: "ₒ", x: "ₓ",
};

export const SYMBOLS: readonly { readonly char: string; readonly name: string }[] = [
  { char: "°", name: "degree" },
  { char: "×", name: "times" },
  { char: "÷", name: "divide" },
  { char: "±", name: "plus or minus" },
  { char: "√", name: "square root" },
  { char: "π", name: "pi" },
  { char: "Δ", name: "delta (change in)" },
  { char: "θ", name: "theta" },
  { char: "λ", name: "lambda" },
  { char: "µ", name: "micro" },
  { char: "Ω", name: "ohm" },
  { char: "→", name: "arrow" },
  { char: "⇌", name: "reversible arrow" },
  { char: "≈", name: "approximately" },
  { char: "≠", name: "not equal" },
  { char: "≤", name: "less than or equal" },
  { char: "≥", name: "greater than or equal" },
  { char: "∝", name: "proportional to" },
  { char: "²", name: "squared" },
  { char: "³", name: "cubed" },
  { char: "⁻¹", name: "to the power minus one" },
];

export const MAX_ANSWER = 4000;

/** Converts typed characters while superscript or subscript typing is on. */
export function scriptChar(char: string, mode: "sup" | "sub" | null): string {
  if (!mode) return char;
  return (mode === "sup" ? SUP : SUB)[char] ?? char;
}

/**
 * The text after an edit, with the characters just inserted converted to superscript or subscript
 * (where a script form exists), and where the caret should go if anything changed.
 */
export function convertInserted(before: string, after: string, mode: "sup" | "sub" | null): { text: string; caret: number | null } {
  if (!mode || after === before) return { text: after, caret: null };
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let endBefore = before.length;
  let endAfter = after.length;
  while (endBefore > start && endAfter > start && before[endBefore - 1] === after[endAfter - 1]) {
    endBefore--;
    endAfter--;
  }
  const inserted = after.slice(start, endAfter);
  const converted = Array.from(inserted, (char) => scriptChar(char, mode)).join("");
  if (!inserted || converted === inserted) return { text: after, caret: null };
  return { text: after.slice(0, start) + converted + after.slice(endAfter), caret: start + converted.length };
}

export function AnswerField({
  part,
  value,
  readOnly,
  label,
  onCommit,
}: {
  part: QuestionPart;
  value: string;
  readOnly: boolean;
  /** "Answer to question 3 (b)(i)". */
  label: string;
  onCommit: (text: string) => void;
}) {
  const id = useId();
  const toolbarId = useId();
  const ref = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);
  const [mode, setMode] = useState<"sup" | "sub" | null>(null);
  const [symbols, setSymbols] = useState(false);
  if (value !== synced) {
    setSynced(value);
    setDraft(value);
  }
  useEffect(() => {
    if (draft === value || readOnly) return;
    const timer = setTimeout(() => onCommit(draft), 450);
    return () => clearTimeout(timer);
  }, [draft, value, readOnly, onCommit]);

  const insert = (text: string) => {
    const el = ref.current;
    if (!el || readOnly) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    el.setRangeText(text, start, end, "end");
    setDraft(el.value.slice(0, MAX_ANSWER));
    el.focus();
  };

  const single = part.response === "numeric";
  const line = part.answerLine;
  const common = {
    id,
    ref,
    className: single ? "lpa__input" : "lpa__text",
    value: draft,
    readOnly,
    maxLength: MAX_ANSWER,
    spellCheck: !single,
    "aria-label": label,
    "aria-describedby": readOnly ? undefined : toolbarId,
    // Superscript/subscript typing converts what was just inserted, whatever the keyboard or
    // input method (virtual keyboards don't send usable key events).
    onChange: (event: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      const el = event.target;
      const { text, caret } = convertInserted(draft, el.value, mode);
      setDraft(text.slice(0, MAX_ANSWER));
      if (caret !== null) requestAnimationFrame(() => el.setSelectionRange(caret, caret));
    },
    onBlur: () => draft !== value && !readOnly && onCommit(draft),
  };
  const toggle = (next: "sup" | "sub") => {
    setMode(mode === next ? null : next);
    ref.current?.focus();
  };

  return (
    <div className="lpa" data-readonly={readOnly ? "" : undefined}>
      <div className="lpa__line">
        {line?.label ? (
          <label className="lpa__label" htmlFor={id}>
            {line.label} =
          </label>
        ) : null}
        {line?.prefix ? (
          <span className="lpa__prefix" aria-hidden="true">
            {line.prefix}
          </span>
        ) : null}
        {single ? (
          <input {...common} type="text" inputMode="text" autoComplete="off" />
        ) : (
          <textarea {...common} rows={part.lines ?? (part.response === "long-text" ? 6 : 3)} />
        )}
        {line?.unit ? <span className="lpa__unit">{line.unit}</span> : null}
      </div>
      {!readOnly ? (
        <div className="lpa__tools" id={toolbarId} role="toolbar" aria-label="Typing tools">
          <button
            type="button"
            className="lpa__tool"
            aria-pressed={mode === "sup"}
            title="Superscript typing: 2 becomes ²"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => toggle("sup")}
          >
            x<sup>2</sup>
            <span className="sr-only">Superscript typing</span>
          </button>
          <button
            type="button"
            className="lpa__tool"
            aria-pressed={mode === "sub"}
            title="Subscript typing: 2 becomes ₂"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => toggle("sub")}
          >
            x<sub>2</sub>
            <span className="sr-only">Subscript typing</span>
          </button>
          <button type="button" className="lpa__tool" aria-expanded={symbols} onClick={() => setSymbols(!symbols)}>
            <Omega width={16} height={16} strokeWidth={2} aria-hidden="true" />
            Symbols
          </button>
          {mode ? (
            <span className="lpa__mode" role="status">
              {mode === "sup" ? "Superscript" : "Subscript"} typing on
            </span>
          ) : null}
          {symbols ? (
            <div className="lpa__symbols" role="group" aria-label="Insert a symbol">
              {SYMBOLS.map((symbol) => (
                <button key={symbol.char} type="button" className="lpa__sym" aria-label={`Insert ${symbol.name}`} title={symbol.name} onClick={() => insert(symbol.char)}>
                  {symbol.char}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
