"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

/*
 * A basic four-function calculator (Phase 1B.3), shown only when the paper's conditions allow one.
 * A small state machine, never `eval`: entry, stored value and pending operator. Results are
 * rounded to 10 significant figures so 0.1 + 0.2 shows 0.3. Non-modal: the question stays usable.
 */

type Op = "+" | "−" | "×" | "÷";

export interface CalcState {
  readonly display: string;
  readonly stored: number | null;
  readonly op: Op | null;
  /** The next digit starts a new number. */
  readonly fresh: boolean;
  readonly error: boolean;
}

export const CALC_START: CalcState = { display: "0", stored: null, op: null, fresh: true, error: false };

const tidy = (value: number): string => {
  if (!Number.isFinite(value)) return "Error";
  const rounded = Number(value.toPrecision(10));
  const text = Math.abs(rounded) >= 1e12 || (rounded !== 0 && Math.abs(rounded) < 1e-9) ? rounded.toExponential(6) : String(rounded);
  return text.replace("-", "−");
};
const parse = (text: string) => Number(text.replace("−", "-"));

function apply(a: number, b: number, op: Op): number {
  switch (op) {
    case "+":
      return a + b;
    case "−":
      return a - b;
    case "×":
      return a * b;
    case "÷":
      return b === 0 ? Number.NaN : a / b;
  }
}

export function calcPress(state: CalcState, key: string): CalcState {
  if (key === "C") return CALC_START;
  if (state.error) return key >= "0" && key <= "9" ? { ...CALC_START, display: key, fresh: false } : state;
  if (/^[0-9]$/.test(key)) {
    if (state.fresh) return { ...state, display: key, fresh: false };
    if (state.display.replace(/[−.]/g, "").length >= 12) return state;
    return { ...state, display: state.display === "0" ? key : state.display + key };
  }
  if (key === ".") {
    if (state.fresh) return { ...state, display: "0.", fresh: false };
    return state.display.includes(".") ? state : { ...state, display: `${state.display}.` };
  }
  if (key === "⌫") {
    if (state.fresh) return state;
    const next = state.display.slice(0, -1);
    return { ...state, display: next && next !== "−" ? next : "0" };
  }
  if (key === "±") {
    if (state.display === "0") return state;
    return { ...state, display: state.display.startsWith("−") ? state.display.slice(1) : `−${state.display}` };
  }
  if (key === "+" || key === "−" || key === "×" || key === "÷") {
    const value = parse(state.display);
    if (state.op && state.stored !== null && !state.fresh) {
      const result = apply(state.stored, value, state.op);
      const shown = tidy(result);
      return shown === "Error" ? { ...CALC_START, display: "Error", error: true } : { display: shown, stored: result, op: key, fresh: true, error: false };
    }
    return { ...state, stored: value, op: key, fresh: true };
  }
  if (key === "=") {
    if (!state.op || state.stored === null) return { ...state, fresh: true };
    const result = apply(state.stored, parse(state.display), state.op);
    const shown = tidy(result);
    return shown === "Error" ? { ...CALC_START, display: "Error", error: true } : { display: shown, stored: null, op: null, fresh: true, error: false };
  }
  return state;
}

const KEYS: readonly (readonly string[])[] = [
  ["C", "±", "⌫", "÷"],
  ["7", "8", "9", "×"],
  ["4", "5", "6", "−"],
  ["1", "2", "3", "+"],
  ["0", ".", "="],
];

const NAMES: Record<string, string> = { C: "Clear", "±": "Change sign", "⌫": "Delete last digit", "÷": "Divide", "×": "Multiply", "−": "Subtract", "+": "Add", "=": "Equals", ".": "Decimal point" };

const FROM_KEYBOARD: Record<string, string> = { "/": "÷", "*": "×", x: "×", "-": "−", "+": "+", Enter: "=", "=": "=", Backspace: "⌫", Escape: "", Delete: "C", c: "C", ".": ".", ",": "." };

export function Calculator({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState<CalcState>(CALC_START);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    rootRef.current?.querySelector<HTMLElement>(".mqcalc__display")?.focus();
  }, []);
  const press = (key: string) => setState((current) => calcPress(current, key));
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    const key = /^[0-9]$/.test(event.key) ? event.key : FROM_KEYBOARD[event.key];
    if (!key) return;
    // Enter on a focused button presses that button; elsewhere it means equals.
    if (event.key === "Enter" && (event.target as HTMLElement).tagName === "BUTTON") return;
    event.preventDefault();
    event.stopPropagation();
    press(key);
  };
  return (
    <div ref={rootRef} className="mqcalc" role="dialog" aria-modal="false" aria-label="Calculator" onKeyDown={onKeyDown}>
      <div className="mqcalc__head">
        <span className="mqcalc__title">Calculator</span>
        <button type="button" className="mq-ibtn" aria-label="Close calculator" onClick={onClose}>
          <X width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <output className="mqcalc__display" tabIndex={0} aria-live="polite" aria-label={`Display: ${state.display}`}>
        <span className="mqcalc__op" aria-hidden="true">
          {state.op ?? ""}
        </span>
        {state.display}
      </output>
      <div className="mqcalc__keys">
        {KEYS.flat().map((key) => (
          <button
            key={key}
            type="button"
            className="mqcalc__key"
            data-kind={/[0-9.]/.test(key) ? "digit" : key === "=" ? "equals" : "op"}
            aria-label={NAMES[key] ?? key}
            onClick={() => press(key)}
          >
            {key}
          </button>
        ))}
      </div>
    </div>
  );
}
