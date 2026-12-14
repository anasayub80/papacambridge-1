"use client";

import { ErrorSummary, focusSoon, SelectField, TextareaField, TextField, type FormErrorItem } from "@/components/forms/fields";
import { demoEmailError } from "@/data/commerce";
import { HELP_CATEGORIES } from "@/data/help";
import { useDemoAccount } from "@/lib/demo-state";
import { routes } from "@/lib/routes";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

export const CONTACT_TOPICS: readonly { value: string; label: string }[] = [
  ...HELP_CATEGORIES.map((category) => ({ value: category.topic, label: category.title })),
  { value: "other", label: "Something else" },
];

/** The field starts on "Choose a topic", which stays a choice in the list, as before. */
const TOPIC_OPTIONS = [{ value: "", label: "Choose a topic" }, ...CONTACT_TOPICS];

export const MESSAGE_MIN = 20;
export const MESSAGE_MAX = 2000;
const SEND_MS = 700;

const isTopic = (value: string | null): value is string => CONTACT_TOPICS.some((topic) => topic.value === value);

/**
 * Contact support form prototype (Phase 1A.7D): topic, example email and message, validated
 * locally. Nothing is transmitted: "Send" shows a labelled demo result. No attachments and no
 * order numbers are asked for, and no support channel or response time is promised. The page passes
 * the topic from the URL (`?topic=`), so the form renders on the server with it already chosen.
 */
export function ContactForm({ initialTopic = null }: { readonly initialTopic?: string | null }) {
  const account = useDemoAccount();
  const [topic, setTopic] = useState(isTopic(initialTopic) ? initialTopic : "");
  const [email, setEmail] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [phase, setPhase] = useState<"idle" | "pending" | "done">("idle");
  const summaryRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  // The demo account's address fills the field until the student types their own.
  const emailValue = email ?? account?.email ?? "";
  const errors: FormErrorItem[] = [];
  if (submitted) {
    if (!topic) errors.push({ id: "ct-topic", message: "Choose what your question is about." });
    const emailError = demoEmailError(emailValue);
    if (emailError) errors.push({ id: "ct-email", message: emailError });
    const length = message.trim().length;
    if (!length) errors.push({ id: "ct-message", message: "Write your question." });
    else if (length < MESSAGE_MIN) errors.push({ id: "ct-message", message: `Add a little more detail: at least ${MESSAGE_MIN} characters.` });
  }
  const errorFor = (id: string) => errors.find((error) => error.id === id)?.message ?? null;
  const pending = phase === "pending";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setSubmitted(true);
    const invalid = !topic || demoEmailError(emailValue) !== null || message.trim().length < MESSAGE_MIN;
    if (invalid) {
      focusSoon(() => summaryRef.current);
      return;
    }
    setPhase("pending");
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setPhase("done");
      focusSoon(() => document.getElementById("ct-done"));
    }, SEND_MS);
  }

  if (phase === "done") {
    const label = CONTACT_TOPICS.find((entry) => entry.value === topic)?.label ?? "Something else";
    return (
      <div className="ctf ctf--done">
        <CircleCheck width={40} height={40} strokeWidth={1.6} aria-hidden="true" />
        <h2 className="pg-h2" id="ct-done" tabIndex={-1}>
          Demo: your message was not sent
        </h2>
        <p>
          This form is a prototype, so nothing left your browser. In the live service a <b>{label}</b> question would go
          to support with a reply to <b>{emailValue}</b>. How support works and how quickly it replies is not decided.
        </p>
        <div className="ph__ctas">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              setMessage("");
              setSubmitted(false);
              setPhase("idle");
              focusSoon(() => document.getElementById("ct-topic"));
            }}
          >
            Write another message
          </button>
          <Link className="btn btn--outline" href={routes.help()}>
            Back to the help centre
          </Link>
        </div>
      </div>
    );
  }

  const length = message.trim().length;
  return (
    <form className="ctf" noValidate onSubmit={submit} aria-labelledby="ct-h">
      <h2 className="pg-h2" id="ct-h">
        Send a question
      </h2>
      <ErrorSummary ref={summaryRef} errors={errors} />
      <SelectField
        id="ct-topic"
        label="What is it about?"
        value={topic}
        onValueChange={setTopic}
        options={TOPIC_OPTIONS}
        error={errorFor("ct-topic")}
        disabled={pending}
      />
      <TextField
        id="ct-email"
        label="Email for the reply"
        type="email"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        hint="Example addresses only in this demo, such as student@example.com."
        value={emailValue}
        onChange={(event) => setEmail(event.target.value)}
        error={errorFor("ct-email")}
        disabled={pending}
        maxLength={120}
      />
      <TextareaField
        id="ct-message"
        label="Your question"
        hint="Include the board, subject and page if it helps. Please don't include passwords, payment details or other personal information."
        rows={6}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        error={errorFor("ct-message")}
        disabled={pending}
        maxLength={MESSAGE_MAX}
      />
      <p className="ctf__count pc-tabular" aria-live="polite">
        {length > MESSAGE_MAX - 200 ? `${MESSAGE_MAX - length} characters left` : ""}
      </p>
      <button type="submit" className="btn btn--primary ctf__submit" aria-disabled={pending || undefined}>
        {pending ? "Sending…" : "Send (demo)"}
      </button>
      <p className="sr-only" role="status">
        {pending ? "Demo: nothing is being sent." : ""}
      </p>
    </form>
  );
}
