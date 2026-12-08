export interface Cue {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

function seconds(stamp: string): number {
  const parts = stamp.trim().split(":").map(Number);
  return parts.reduce((total, part) => total * 60 + part, 0);
}

/** Minimal WebVTT reader for transcripts: cue timings and text (tags stripped; NOTE and STYLE blocks skipped). */
export function parseVtt(source: string): Cue[] {
  const cues: Cue[] = [];
  const blocks = source.replace(/\r\n?/g, "\n").split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split("\n").filter(Boolean);
    const timing = lines.findIndex((line) => line.includes("-->"));
    if (timing === -1) continue;
    const [from, to] = lines[timing]!.split("-->");
    if (!from || !to) continue;
    const text = lines
      .slice(timing + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .trim();
    if (text) cues.push({ start: seconds(from), end: seconds(to.trim().split(/\s+/)[0]!), text });
  }
  return cues;
}
