/**
 * Reads a DOCX package without Word: checks it is safe to import, then returns its paragraphs as
 * plain data (text runs, Office Math trees, image references). Macros are refused and external
 * relationships (links, linked images, remote templates) are reported but never followed.
 */
import { openZip } from "./zip.mjs";
import { descendants, kid, kids, parseXml, textOf } from "./xml.mjs";

/** Opens and checks a DOCX. Throws when the package is unsafe to import. */
export function openDocx(buffer) {
  const zip = openZip(buffer);
  // Macros and ActiveX controls are refused outright. Embedded OLE objects are listed, never opened.
  const macros = zip.names.filter((n) => /vbaProject|activeX/i.test(n));
  if (macros.length) throw new Error(`DOCX contains macros or ActiveX controls (${macros.join(", ")}): refused.`);
  if (!zip.names.includes("word/document.xml")) throw new Error("Not a Word document (no word/document.xml).");

  const relsXml = zip.text("word/_rels/document.xml.rels");
  const rels = new Map();
  const external = [];
  if (relsXml) {
    for (const rel of kids(kid(parseXml(relsXml), "Relationships") ?? { children: [] }, "Relationship")) {
      const { Id, Type, Target, TargetMode } = rel.attrs;
      if (TargetMode === "External") external.push({ id: Id, type: Type.split("/").pop(), target: Target });
      else rels.set(Id, { type: Type.split("/").pop(), target: Target });
    }
  }
  for (const name of zip.names.filter((n) => n.endsWith(".rels"))) {
    for (const m of (zip.text(name) ?? "").matchAll(/<Relationship\b[^>]*TargetMode="External"[^>]*>/g)) {
      if (!external.some((e) => m[0].includes(`Id="${e.id}"`))) external.push({ id: null, type: "other", target: m[0], part: name });
    }
  }

  const document = parseXml(zip.text("word/document.xml"));
  const core = zip.text("docProps/core.xml") ?? "";
  const meta = (tag) => core.match(new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`))?.[1] ?? null;

  return {
    zip,
    rels,
    external,
    document,
    core: { creator: meta("dc:creator"), lastModifiedBy: meta("cp:lastModifiedBy"), created: meta("dcterms:created"), modified: meta("dcterms:modified") },
    media: zip.names.filter((n) => n.startsWith("word/media/")).map((n) => ({ name: n, bytes: zip.entries.get(n).uncompressed })),
    oleObjects: zip.names.filter((n) => n.startsWith("word/embeddings/")),
  };
}

/** Counts used by the inventory. */
export function docxStats(doc) {
  const body = kid(kid(doc.document, "w:document"), "w:body");
  return {
    paragraphs: descendants(body, "w:p").length,
    equations: descendants(body, "m:oMath").length,
    tables: descendants(body, "w:tbl").length,
    images: descendants(body, "a:blip").length,
    vmlShapes: descendants(body, "w:pict").length,
    words: textOf(body).split(/\s+/).filter(Boolean).length,
  };
}

/**
 * The body as paragraphs. Each run is { t: "text", text, b, i } | { t: "math", node } (the raw
 * m:oMath tree, converted later) | { t: "image", rid, target } | { t: "tab" } | { t: "break" } | { t: "rule" }.
 */
export function readParagraphs(doc) {
  const body = kid(kid(doc.document, "w:document"), "w:body");
  const out = [];
  for (const p of descendants(body, "w:p")) {
    const pPr = kid(p, "w:pPr");
    const style = pPr ? kid(pPr, "w:pStyle")?.attrs["w:val"] ?? null : null;
    const numPr = pPr ? kid(pPr, "w:numPr") : null;
    const list = numPr ? { numId: kid(numPr, "w:numId")?.attrs["w:val"] ?? null, level: Number(kid(numPr, "w:ilvl")?.attrs["w:val"] ?? 0) } : null;
    const runs = [];
    walk(p, runs, doc);
    out.push({ style, list, runs });
  }
  return out;
}

function walk(node, runs, doc) {
  for (const child of node.children) {
    if (typeof child !== "object") continue;
    switch (child.name) {
      case "m:oMath":
        runs.push({ t: "math", node: child });
        break;
      case "m:oMathPara":
        for (const m of kids(child, "m:oMath")) runs.push({ t: "math", node: m, display: true });
        break;
      case "w:r": {
        const rPr = kid(child, "w:rPr");
        const b = !!rPr && !!kid(rPr, "w:b") && kid(rPr, "w:b").attrs["w:val"] !== "0";
        const i = !!rPr && !!kid(rPr, "w:i") && kid(rPr, "w:i").attrs["w:val"] !== "0";
        for (const r of child.children) {
          if (typeof r !== "object") continue;
          if (r.name === "w:t") runs.push({ t: "text", text: textOf(r), b, i });
          else if (r.name === "w:tab") runs.push({ t: "tab" });
          else if (r.name === "w:br") runs.push({ t: "break" });
          else if (r.name === "w:drawing") {
            for (const blip of descendants(r, "a:blip")) {
              const rid = blip.attrs["r:embed"];
              runs.push({ t: "image", rid, target: doc.rels.get(rid)?.target ?? null });
            }
          } else if (r.name === "w:pict") {
            const isRule = descendants(r, "v:rect").some((v) => v.attrs["o:hr"] === "t") || descendants(r, "v:line").length > 0;
            runs.push(isRule ? { t: "rule" } : { t: "shape" });
          }
        }
        break;
      }
      case "w:hyperlink":
      case "w:ins":
      case "w:smartTag":
      case "w:sdt":
      case "w:sdtContent":
        walk(child, runs, doc);
        break;
      default:
        break;
    }
  }
}
