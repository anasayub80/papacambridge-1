import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * A server component may render a component from a "use client" file, but it can never call
 * a function or read a value exported from one: Next.js replaces those with client references
 * and the page fails at request time ("Attempted to call … from the server"). Unit tests render
 * everything as client code and the build does not catch it, so this walks the server module
 * graph from every page and layout and checks each import of a client module (1B.11E).
 */
const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENTRY = /^(page|layout|template|not-found|default|loading|error)\.tsx?$/;
const IMPORT = /^import\s+(type\s+)?([^;]*?)\s+from\s+["']([^"']+)["'];?/gm;

const isClient = (code: string) => /^(["'])use client\1/.test(code.replace(/^(\s*\/\/.*\n|\s*\/\*[\s\S]*?\*\/)*/, "").trimStart());

function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
  if (!base) return null;
  for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
    const path = base + ext;
    if (/\.tsx?$/.test(path) && existsSync(path) && statSync(path).isFile()) return path;
  }
  return null;
}

function entries(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) entries(path, out);
    else if (ENTRY.test(name)) out.push(path);
  }
  return out;
}

/** Names a server module imports as values (not types) from `clause`. */
function valueNames(clause: string): string[] {
  const names: string[] = [];
  const fallback = clause.match(/^([A-Za-z_$][\w$]*)/);
  if (fallback) names.push(fallback[1]!);
  const named = clause.match(/\{([^}]*)\}/);
  for (const part of named?.[1]?.split(",") ?? []) {
    const item = part.trim();
    if (item && !item.startsWith("type ")) names.push(item.split(/\s+as\s+/).pop()!.trim());
  }
  return names;
}

describe("server and client module boundary", () => {
  it("server pages and the server modules they import use only components from client files", () => {
    const seen = new Set<string>();
    const problems: string[] = [];
    const queue = entries(join(SRC, "app")).filter((file) => !isClient(readFileSync(file, "utf8")));
    while (queue.length) {
      const file = queue.pop()!;
      if (seen.has(file)) continue;
      seen.add(file);
      for (const [, typeOnly, clause, spec] of readFileSync(file, "utf8").matchAll(IMPORT)) {
        const target = typeOnly ? null : resolveImport(file, spec!);
        if (!target) continue;
        if (!isClient(readFileSync(target, "utf8"))) {
          queue.push(target);
          continue;
        }
        // Components start with a capital letter; anything else is a value the server would call.
        for (const name of valueNames(clause!)) {
          if (!/^[A-Z]/.test(name)) problems.push(`${relative(SRC, file)} imports ${name} from ${relative(SRC, target)}`);
        }
      }
    }
    expect(seen.size).toBeGreaterThan(100);
    expect(problems).toEqual([]);
  });
});
