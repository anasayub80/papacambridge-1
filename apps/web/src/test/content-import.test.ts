/**
 * The content importer's readers (apps/web/scripts/content/lib). Every input here is synthetic and
 * built in the test: the owner's source files never enter Git or the test suite.
 */
import { crc32, deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { docxStats, openDocx, readParagraphs } from "../../scripts/content/lib/docx.mjs";
import { questionIndex, type PdfHeading } from "../../scripts/content/lib/pdf.mjs";
import { descendants, parseXml, textOf } from "../../scripts/content/lib/xml.mjs";
import { openZip } from "../../scripts/content/lib/zip.mjs";

type Entry = { name: string; data: string | Buffer; deflate?: boolean; declaredSize?: number };

/** A minimal ZIP writer: local headers, central directory, end record. */
function zip(entries: readonly Entry[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const raw = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, "utf8");
    const body = entry.deflate ? deflateRawSync(raw) : raw;
    const name = Buffer.from(entry.name, "utf8");
    const size = entry.declaredSize ?? raw.length;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(entry.deflate ? 8 : 0, 8);
    local.writeUInt32LE(crc32(raw), 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(size, 22);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(entry.deflate ? 8 : 0, 10);
    central.writeUInt32LE(crc32(raw), 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(size, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, body);
    centrals.push(central, name);
    offset += local.length + name.length + body.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

const NS =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
  'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

const DOCUMENT = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document ${NS}><w:body>
  <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>Sample topic</w:t></w:r></w:p>
  <w:p><w:r><w:t xml:space="preserve">Simplify </w:t></w:r><m:oMath><m:r><m:t>x+1</m:t></m:r></m:oMath><w:r><w:t xml:space="preserve"> &amp; check.</w:t></w:r></w:p>
  <w:p><w:pPr><w:numPr><w:ilvl w:val="1"/><w:numId w:val="4"/></w:numPr></w:pPr>
    <w:hyperlink r:id="rIdLink"><w:r><w:t>Linked words</w:t></w:r></w:hyperlink></w:p>
  <w:p><m:oMathPara><m:oMath><m:r><m:t>y=2</m:t></m:r></m:oMath></m:oMathPara></w:p>
</w:body></w:document>`;

const RELS = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdLink" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.invalid/" TargetMode="External"/>
  <Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/>
</Relationships>`;

const CORE = `<cp:coreProperties xmlns:cp="c" xmlns:dc="d" xmlns:dcterms="t"><dc:creator>Synthetic</dc:creator><dcterms:created>2026-01-01T00:00:00Z</dcterms:created></cp:coreProperties>`;

function docx(extra: readonly Entry[] = []): Buffer {
  return zip([
    { name: "word/document.xml", data: DOCUMENT, deflate: true },
    { name: "word/_rels/document.xml.rels", data: RELS },
    { name: "docProps/core.xml", data: CORE },
    { name: "word/media/image1.png", data: Buffer.alloc(16) },
    ...extra,
  ]);
}

describe("content importer: ZIP reader", () => {
  it("reads stored and deflated entries", () => {
    const archive = openZip(zip([
      { name: "a.txt", data: "stored" },
      { name: "b.txt", data: "deflated ".repeat(50), deflate: true },
    ]));
    expect(archive.names).toEqual(["a.txt", "b.txt"]);
    expect(archive.text("a.txt")).toBe("stored");
    expect(archive.text("b.txt")).toBe("deflated ".repeat(50));
    expect(archive.read("missing")).toBeNull();
  });

  it("refuses files that are not ZIPs and entries over the size limit", () => {
    expect(() => openZip(Buffer.from("not a zip at all, just text padding the buffer"))).toThrow(/Not a ZIP/);
    expect(() => openZip(zip([{ name: "big.bin", data: "x", declaredSize: 65 * 1024 * 1024 }]))).toThrow(/too large/);
  });

  it("refuses a deflated entry that inflates to a different size than declared", () => {
    const archive = openZip(zip([{ name: "lie.txt", data: "abc".repeat(100), deflate: true, declaredSize: 10 }]));
    expect(() => archive.read("lie.txt")).toThrow(/Size mismatch/);
  });
});

describe("content importer: XML parser", () => {
  it("parses elements, attributes, the predefined entities and CDATA", () => {
    const root = parseXml(`<?xml version="1.0"?><a x="1 &lt; 2"><!-- note --><b>T &amp; &#x3C0;</b><![CDATA[<raw>]]></a>`);
    const a = descendants(root, "a")[0]!;
    expect(a.attrs.x).toBe("1 < 2");
    expect(textOf(a)).toBe("T & π<raw>");
  });

  it("refuses a DOCTYPE, so no entity expansion or external entity is possible", () => {
    expect(() => parseXml(`<!DOCTYPE a [<!ENTITY e SYSTEM "file:///etc/passwd">]><a>&e;</a>`)).toThrow(/DOCTYPE/);
    expect(() => parseXml(`<!doctype a><a/>`)).toThrow(/DOCTYPE/);
  });

  it("refuses mismatched or unclosed elements", () => {
    expect(() => parseXml("<a><b></a>")).toThrow(/Mismatched/);
    expect(() => parseXml("<a><b/>")).toThrow(/Unclosed/);
  });
});

describe("content importer: DOCX reader", () => {
  it("returns paragraphs with styles, lists, text, maths and metadata", () => {
    const doc = openDocx(docx());
    const paragraphs = readParagraphs(doc);
    expect(paragraphs).toHaveLength(4);
    expect(paragraphs[0]).toMatchObject({ style: "Heading1", list: null, runs: [{ t: "text", text: "Sample topic", b: true, i: false }] });
    expect(paragraphs[1]!.runs.map((r) => r.t)).toEqual(["text", "math", "text"]);
    expect(paragraphs[1]!.runs[2]).toMatchObject({ text: " & check." });
    // Text inside a hyperlink is kept; the link itself is not followed.
    expect(paragraphs[2]).toMatchObject({ list: { numId: "4", level: 1 }, runs: [{ t: "text", text: "Linked words" }] });
    expect(paragraphs[3]!.runs).toMatchObject([{ t: "math", display: true }]);
    expect(docxStats(doc)).toMatchObject({ paragraphs: 4, equations: 2, tables: 0, images: 0 });
    expect(doc.core).toMatchObject({ creator: "Synthetic", created: "2026-01-01T00:00:00Z" });
    expect(doc.media).toEqual([{ name: "word/media/image1.png", bytes: 16 }]);
  });

  it("reports external relationships instead of following them", () => {
    const doc = openDocx(docx());
    expect(doc.external).toEqual([{ id: "rIdLink", type: "hyperlink", target: "https://example.invalid/" }]);
    expect(doc.rels.get("rIdImg")).toEqual({ type: "image", target: "media/image1.png" });
  });

  it("refuses macros and ActiveX controls, and lists embedded objects without opening them", () => {
    expect(() => openDocx(docx([{ name: "word/vbaProject.bin", data: "macro" }]))).toThrow(/macros/);
    expect(() => openDocx(docx([{ name: "word/activeX/activeX1.xml", data: "<x/>" }]))).toThrow(/ActiveX/);
    expect(openDocx(docx([{ name: "word/embeddings/oleObject1.bin", data: "ole" }])).oleObjects).toEqual(["word/embeddings/oleObject1.bin"]);
    // Printer settings are ordinary binary parts, not macros.
    expect(() => openDocx(docx([{ name: "word/printerSettings/printerSettings1.bin", data: "p" }]))).not.toThrow();
  });

  it("refuses a package with no Word document in it", () => {
    expect(() => openDocx(zip([{ name: "content.xml", data: "<a/>" }]))).toThrow(/Not a Word document/);
  });
});

describe("content importer: PDF question index", () => {
  const h = (kind: PdfHeading["kind"], number: number, page: number, y: number): PdfHeading => ({ kind, number, page, y });

  it("pairs each question with its mark scheme and spans pages up to the next heading", () => {
    const [section] = questionIndex([h("question", 1, 1, 300), h("markScheme", 1, 1, 600), h("question", 2, 2, 50), h("markScheme", 2, 2, 400)]);
    expect(section!.questions).toEqual([
      { number: 1, question: { from: { page: 1, y: 300 }, to: { page: 1, y: 600 } }, markScheme: { from: { page: 1, y: 600 }, to: { page: 2, y: 50 } } },
      { number: 2, question: { from: { page: 2, y: 50 }, to: { page: 2, y: 400 } }, markScheme: { from: { page: 2, y: 400 }, to: null } },
    ]);
  });

  it("starts a new section when numbering restarts, titled by the text above its first heading", () => {
    const sections = questionIndex(
      [h("question", 1, 1, 300), h("markScheme", 1, 1, 600), h("question", 2, 2, 50), h("markScheme", 2, 2, 300), h("question", 1, 3, 220), h("markScheme", 1, 3, 500)],
      [{ page: 3, lead: "Extra questions" }],
    );
    expect(sections.map((s) => [s.title, s.startPage, s.questions.length])).toEqual([[null, 1, 2], ["Extra questions", 3, 1]]);
  });

  it("marks a heading that appears twice inside one section", () => {
    const [section] = questionIndex([h("question", 1, 1, 100), h("markScheme", 1, 1, 200), h("markScheme", 1, 1, 300)]);
    expect(section!.questions[0]!.markScheme).toMatchObject({ duplicate: true });
  });
});
