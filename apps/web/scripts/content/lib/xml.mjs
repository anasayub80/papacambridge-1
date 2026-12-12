/**
 * A small XML parser for Office Open XML parts: elements, attributes and text. It refuses DOCTYPE
 * declarations (no entity expansion, no external entities) and resolves only the five predefined
 * entities and numeric character references.
 *
 * Node shape: { name, attrs, children } for elements; strings for text.
 */

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decode(text) {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (whole, ref) => {
    if (ref[0] === "#") {
      const code = ref[1] === "x" ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[ref] ?? whole;
  });
}

export function parseXml(source) {
  if (/<!DOCTYPE/i.test(source)) throw new Error("XML with a DOCTYPE is refused.");
  const root = { name: "#document", attrs: {}, children: [] };
  const stack = [root];
  const tag = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>/g;
  let last = 0;
  let match;
  while ((match = tag.exec(source))) {
    if (match.index > last) {
      const text = source.slice(last, match.index);
      if (text) stack[stack.length - 1].children.push(decode(text));
    }
    last = tag.lastIndex;
    if (match[5] !== undefined) {
      stack[stack.length - 1].children.push(match[5]);
      continue;
    }
    if (!match[2]) continue; // processing instruction or comment
    const [, closing, name, attrText, selfClosing] = match;
    if (closing) {
      const open = stack.pop();
      if (!open || open.name !== name) throw new Error(`Mismatched </${name}>.`);
      continue;
    }
    const attrs = {};
    for (const a of attrText.matchAll(/([\w.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = decode(a[2] ?? a[3] ?? "");
    const node = { name, attrs, children: [] };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) stack.push(node);
  }
  if (stack.length !== 1) throw new Error(`Unclosed <${stack[stack.length - 1].name}>.`);
  return root;
}

/** Element children with this name (namespace prefix included, e.g. "w:p"). */
export const kids = (node, name) => node.children.filter((c) => typeof c === "object" && (!name || c.name === name));
export const kid = (node, name) => node.children.find((c) => typeof c === "object" && c.name === name) ?? null;

/** Every descendant element with this name, in document order. */
export function descendants(node, name, out = []) {
  for (const c of node.children) {
    if (typeof c !== "object") continue;
    if (c.name === name) out.push(c);
    descendants(c, name, out);
  }
  return out;
}

/** All text below a node. */
export function textOf(node) {
  return node.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("");
}
