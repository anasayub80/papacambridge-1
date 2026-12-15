/*
 * Sample product previews: synthetic mock screens drawn in HTML (no images), sized in container
 * units so they stay sharp from a 180px hero tile to the full-screen lightbox, and themed by the
 * same tokens as the page. They are decorative (aria-hidden): a visible "Sample" tag marks each
 * one, and the surrounding control or caption says what it shows. None of them is a built feature.
 */

import { BRAND_MANIFEST } from "@papacambridge/theme";
import { PLAN_ACCESS_UNTIL } from "@/data/student-plans";

export type PreviewName = "finder" | "compare" | "resources" | "course" | "pro" | "assistant" | "questions" | "mcq";

export const PREVIEW_INFO: Record<PreviewName, { label: string; caption: string }> = {
  finder: {
    label: "Past paper finder",
    caption: "Past papers for one subject, filtered by year, session and paper",
  },
  compare: {
    label: "Question paper and mark scheme",
    caption: "A question paper beside its mark scheme, with a pen and highlighter",
  },
  resources: {
    label: "Study resources",
    caption: "Syllabuses, timetables and products for one subject",
  },
  course: {
    label: "Video course",
    caption: "A past-paper solving course with its lesson list",
  },
  pro: {
    label: "Student Plan",
    caption: "A study workspace with the plan's last day of access always visible",
  },
  assistant: {
    label: "Study assistant",
    caption: "A question paper with the study assistant prototype beside it",
  },
  questions: {
    label: "Topical questions",
    caption: "A past-paper question by syllabus topic, with its mark scheme and worked answer",
  },
  mcq: {
    label: "MCQ solver",
    caption: "A multiple-choice paper answered online and marked as you go",
  },
};

function Bar({ path }: { path: string }) {
  return (
    <div className="pv__bar">
      <span className="pv__dots">
        <i />
        <i />
        <i />
      </span>
      <span className="pv__url">papacambridge · {path}</span>
      <span className="pv__tag">Sample</span>
    </div>
  );
}

function Side({ active }: { active: number }) {
  // "Plans", not the retired Pro pass (Batch 4B, owner decision D8).
  const items = ["Past papers", "Resources", "Courses", "Plans"];
  return (
    <div className="pv__side">
      <span className="pv__brand">
        {[BRAND_MANIFEST.wordmark, BRAND_MANIFEST.wordmarkDark].map((logo, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={logo.src}
            className={i ? "logo--dark" : "logo--light"}
            src={logo.src}
            alt=""
            width={logo.width}
            height={logo.height}
            loading="lazy"
            decoding="async"
          />
        ))}
      </span>
      {items.map((item, i) => (
        <span key={item} className={`pv__nav${i === active ? " is-on" : ""}`}>
          <b />
          {item}
        </span>
      ))}
    </div>
  );
}

function Finder() {
  const rows = [
    ["Paper 4 · Variant 2", "May/June · Question paper", "QP"],
    ["Paper 4 · Variant 2", "May/June · Mark scheme", "MS"],
    ["Paper 2 · Variant 1", "May/June · Question paper", "QP"],
    ["Paper 6 · Variant 3", "Oct/Nov · Question paper", "QP"],
    ["Paper 6 · Variant 3", "Oct/Nov · Mark scheme", "MS"],
  ];
  return (
    <>
      <Bar path="caie / igcse / biology-0610" />
      <div className="pv__body">
        <Side active={0} />
        <div className="pv__main">
          <span className="pv__h">Biology 0610</span>
          <span className="pv__sub">Cambridge IGCSE · Past papers</span>
          <div className="pv__chips">
            <span className="pv__chip is-on">2025</span>
            <span className="pv__chip">2024</span>
            <span className="pv__chip is-on">May/June</span>
            <span className="pv__chip">Paper 4</span>
            <span className="pv__chip">Mark schemes</span>
          </div>
          <div className="pv__rows">
            {rows.map(([title, sub, kind], i) => (
              <span className="pv__row" key={i}>
                <b>{title}</b>
                <span>{sub}</span>
                <span className={`pv__pill${kind === "MS" ? " pv__pill--green" : ""}`}>{kind}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function Doc({ title, marks }: { title: string; marks?: boolean }) {
  return (
    <div className="pv__doc">
      <span className="pv__doc-h">
        {title}
        <span className={`pv__pill${marks ? " pv__pill--green" : ""}`}>{marks ? "MS" : "QP"}</span>
      </span>
      {[1, 2, 3].map((q) => (
        <span key={q} style={{ display: "flex", flexDirection: "column", gap: "0.8cqw" }}>
          <span className="pv__q">
            <b>{q}</b>
            <span className={`pv__ln w${9 - q} ${!marks && q === 2 ? "pv__hl" : ""}`} style={{ marginTop: "0.4cqw" }} />
          </span>
          <span className="pv__ln w7" />
          {marks ? (
            <span className="pv__mark">
              <i /> {q === 2 ? "2 marks" : "1 mark"}
            </span>
          ) : (
            <span className="pv__ln w5" />
          )}
        </span>
      ))}
    </div>
  );
}

function Compare() {
  return (
    <>
      <Bar path="0610 / 42 / may-june / compare" />
      <div className="pv__body">
        <div className="pv__main" style={{ paddingBottom: "8cqw" }}>
          <span className="pv__h">Paper 4 · Variant 2</span>
          <div className="pv__docs">
            <Doc title="Question paper" />
            <Doc title="Mark scheme" marks />
          </div>
        </div>
        <span className="pv__tool">
          <i className="is-on" />
          <i />
          <i />
          <i />
        </span>
      </div>
    </>
  );
}

function Resources() {
  const cards: [string, string, string][] = [
    ["Past papers", "Question papers and mark schemes", "red"],
    ["Syllabus", "Content and assessment overview", "navy"],
    ["Exam timetable", "Session dates", "green"],
    ["Topical papers", "Questions by topic", "red"],
    ["Solved papers", "Worked answers", "navy"],
    ["Predicted papers", "Practice for the next session", "green"],
  ];
  return (
    <>
      <Bar path="caie / igcse / physics-0625" />
      <div className="pv__body">
        <Side active={1} />
        <div className="pv__main">
          <span className="pv__h">Physics 0625</span>
          <span className="pv__sub">Cambridge IGCSE · Study resources</span>
          <div className="pv__grid">
            {cards.map(([title, sub, tone]) => (
              <span className="pv__card" key={title}>
                <span className={`pv__icon ${tone}`} />
                <b>{title}</b>
                <span>{sub}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function Course() {
  const lessons: [string, string, string][] = [
    ["Course introduction", "done", "4 min"],
    ["Paper 2 · Question 1", "done", "Preview"],
    ["Paper 2 · Question 2", "", ""],
    ["Paper 2 · Question 3", "lock", ""],
    ["Paper 4 · Question 1", "lock", ""],
    ["Paper 4 · Question 2", "lock", ""],
  ];
  return (
    <>
      <Bar path="courses / mathematics-0580" />
      <div className="pv__body">
        <div className="pv__main">
          <span className="pv__h">Mathematics 0580: past-paper solving</span>
          <div className="pv__video">
            <span className="pv__play" />
            <span className="pv__prog">
              <i />
            </span>
          </div>
        </div>
        <div className="pv__lessons">
          <span className="pv__sub" style={{ marginTop: 0, marginBottom: "0.8cqw", fontWeight: 600 }}>
            Lessons
          </span>
          {lessons.map(([title, state, meta], i) => (
            <span key={title} className={`pv__lesson${i === 2 ? " is-on" : ""}`}>
              <i className={state} />
              {title}
              {meta ? <em>{meta}</em> : null}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}

function Pro() {
  return (
    <>
      <Bar path="workspace" />
      <div className="pv__body">
        <Side active={3} />
        <div className="pv__main">
          <span className="pv__h">Chemistry 0620 · Paper 4</span>
          <div className="pv__docs" style={{ gridTemplateColumns: "1fr" }}>
            <Doc title="Question paper" />
          </div>
        </div>
        <div className="pv__panel">
          <span className="pv__access">
            <span className="pv__pill pv__pill--navy" style={{ alignSelf: "flex-start" }}>
              Student Plan
            </span>
            <b>Access until {PLAN_ACCESS_UNTIL}</b>
            <span>One payment · No automatic renewal</span>
            <span className="pv__meter">
              <i />
            </span>
          </span>
          <span className="pv__flash">
            Topic video
            <small>Rates of reaction · beside the notes</small>
          </span>
        </div>
      </div>
    </>
  );
}

/** The reader with the study assistant prototype open beside the paper (Phase 1A.6). */
function Assistant() {
  return (
    <>
      <Bar path="0580 / 42 / may-june / assistant" />
      <div className="pv__body">
        <div className="pv__main">
          <span className="pv__h">Mathematics 0580 · Paper 4</span>
          <div className="pv__docs" style={{ gridTemplateColumns: "1fr" }}>
            <Doc title="Question paper" />
          </div>
        </div>
        <div className="pv__panel pv__chat">
          <span className="pv__chat-h">
            Study assistant
            <span className="pv__pill">Prototype</span>
          </span>
          <span className="pv__ctx">Mathematics 0580 · Question paper</span>
          <span className="pv__msg pv__msg--you">How should I approach this paper?</span>
          <span className="pv__msg">
            <span className="pv__ln w9" />
            <span className="pv__ln w8" />
            <span className="pv__ln w6" />
          </span>
          <span className="pv__compose">
            Ask about this paper
            <i />
          </span>
        </div>
      </div>
    </>
  );
}

/** Interactive topical questions (Pro, planned for Phase 1B.4): one question, its mark scheme and worked answer. */
function Questions() {
  return (
    <>
      <Bar path="0580 / topics / algebra / questions" />
      <div className="pv__body">
        <div className="pv__main">
          <span className="pv__h">Algebra · Question 3 of 12</span>
          <span className="pv__sub">A past-paper question, by syllabus topic</span>
          <span className="pv__msg">
            <span className="pv__ln w9" />
            <span className="pv__ln w8" />
            <span className="pv__ln w5" />
          </span>
          <span className="pv__compose">
            Your answer
            <i />
          </span>
        </div>
        <div className="pv__panel pv__chat">
          <span className="pv__chat-h">
            Mark scheme
            <span className="pv__pill pv__pill--navy">Pro</span>
          </span>
          <span className="pv__msg">
            <span className="pv__ln w8" />
            <span className="pv__ln w6" />
          </span>
          <span className="pv__chat-h">Worked answer</span>
          <span className="pv__msg">
            <span className="pv__ln w9" />
            <span className="pv__ln w7" />
            <span className="pv__ln w4" />
          </span>
        </div>
      </div>
    </>
  );
}

/** The MCQ solver (free, Phase 1B.3): a multiple-choice question and the running mark. */
function Mcq() {
  const options: [string, string][] = [
    ["A", ""],
    ["B", "done"],
    ["C", ""],
    ["D", ""],
  ];
  return (
    <>
      <Bar path="0580 / paper-1 / mcq" />
      <div className="pv__body">
        <div className="pv__main">
          <span className="pv__h">Multiple choice · Question 7 of 40</span>
          <span className="pv__msg">
            <span className="pv__ln w9" />
            <span className="pv__ln w6" />
          </span>
          <span style={{ display: "flex", flexDirection: "column", gap: ".4cqw" }}>
            {options.map(([letter, state]) => (
              <span key={letter} className={`pv__lesson${state ? " is-on" : ""}`}>
                <i className={state} />
                {letter}
                <span className="pv__ln w5" style={{ flex: 1 }} />
              </span>
            ))}
          </span>
        </div>
        <div className="pv__panel">
          <span className="pv__access">
            <span className="pv__pill pv__pill--green" style={{ alignSelf: "flex-start" }}>
              Free
            </span>
            <b>6 of 7 correct</b>
            <span>Marked as you go</span>
            <span className="pv__meter">
              <i />
            </span>
          </span>
        </div>
      </div>
    </>
  );
}

const SCREENS: Record<PreviewName, () => React.JSX.Element> = {
  finder: Finder,
  compare: Compare,
  resources: Resources,
  course: Course,
  pro: Pro,
  assistant: Assistant,
  questions: Questions,
  mcq: Mcq,
};

export function ProductPreview({ name }: { name: PreviewName }) {
  const Screen = SCREENS[name];
  return (
    <div className="pv" aria-hidden="true">
      <Screen />
    </div>
  );
}
