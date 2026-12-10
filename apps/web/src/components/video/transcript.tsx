"use client";

import { clockTime } from "@/lib/media-time";
import { parseVtt, type Cue } from "@/lib/vtt";
import { Search } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";

/**
 * A video's timed captions as a transcript (shared by the course player and every 1B.6 video
 * surface). Built only from the real WebVTT file, never invented: the line playing now is
 * highlighted, a line plays from its start, and a search narrows the lines. The file loads when the
 * transcript is first shown, not with the page.
 */
export function Transcript({
  src,
  time,
  onSeek,
  searchable = true,
  note = "Synthetic captions for a sample clip: they describe planned narration, not a real lesson.",
}: {
  src: string;
  /** The playing position, or -1 before playback. */
  time: number;
  onSeek: (at: number) => void;
  searchable?: boolean;
  note?: string | null;
}) {
  const searchId = useId();
  const [loaded, setLoaded] = useState<{ src: string; cues: readonly Cue[] | "error" } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  useEffect(() => {
    let cancelled = false;
    fetch(src)
      .then((response) => (response.ok ? response.text() : Promise.reject(new Error(String(response.status)))))
      .then((text) => {
        if (!cancelled) setLoaded({ src, cues: parseVtt(text) });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ src, cues: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [src, attempt]);
  const cues = loaded?.src === src ? loaded.cues : null;
  const needle = query.trim().toLowerCase();
  const shown = useMemo(() => (Array.isArray(cues) && needle ? cues.filter((cue) => cue.text.toLowerCase().includes(needle)) : cues), [cues, needle]);

  if (cues === null) {
    return (
      <p className="vtr-empty" role="status">
        Loading the transcript…
      </p>
    );
  }
  if (cues === "error") {
    return (
      <div className="vtr-empty" role="alert">
        <p>The transcript couldn&rsquo;t load.</p>
        <button type="button" className="btn btn--sm btn--neutral" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </button>
      </div>
    );
  }
  if (!cues.length) return <p className="vtr-empty">This video has no transcript.</p>;
  return (
    <div className="vtr">
      {note ? <p className="sample-note">{note}</p> : null}
      {searchable ? (
        <div className="vtr__search">
          <label htmlFor={searchId} className="sr-only">
            Search the transcript
          </label>
          <Search className="vtr__search-ic" width={16} height={16} strokeWidth={2} aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            className="vtr__field"
            placeholder="Search the transcript"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      ) : null}
      {needle ? (
        <p className="vtr__count" role="status">
          {shown!.length ? `${shown!.length} of ${cues.length} lines` : "No lines match."}
        </p>
      ) : null}
      <ol className="vtr__list">
        {(shown as readonly Cue[]).map((cue) => {
          const isNow = time >= cue.start && time < cue.end;
          return (
            <li key={`${cue.start}-${cue.text}`}>
              <button
                type="button"
                className="vtr__cue"
                aria-current={isNow ? "true" : undefined}
                aria-label={`${clockTime(cue.start)} ${cue.text}`}
                onClick={() => onSeek(cue.start)}
              >
                <span className="vtr__at pc-tabular">{clockTime(cue.start)}</span>
                <span className="vtr__t">{cue.text}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
