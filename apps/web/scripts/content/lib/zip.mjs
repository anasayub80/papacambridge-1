/**
 * A minimal, read-only ZIP reader for DOCX packages (stored and deflated entries only). Used by the
 * content importer instead of a dependency. Limits guard against oversized or hostile archives:
 * nothing is written to disk and no entry path is ever used as a file path.
 */
import { inflateRawSync } from "node:zlib";

const MAX_ENTRY_BYTES = 64 * 1024 * 1024;
const MAX_TOTAL_BYTES = 256 * 1024 * 1024;
const MAX_ENTRIES = 5000;

/** Reads the central directory. Returns entries by name; `read(name)` inflates one entry. */
export function openZip(buffer) {
  const eocd = findEndOfCentralDirectory(buffer);
  const count = buffer.readUInt16LE(eocd + 10);
  const size = buffer.readUInt32LE(eocd + 12);
  const offset = buffer.readUInt32LE(eocd + 16);
  if (count > MAX_ENTRIES) throw new Error(`ZIP has ${count} entries (limit ${MAX_ENTRIES}).`);
  if (offset + size > buffer.length) throw new Error("ZIP central directory is out of range.");

  const entries = new Map();
  let total = 0;
  let at = offset;
  for (let i = 0; i < count; i++) {
    if (buffer.readUInt32LE(at) !== 0x02014b50) throw new Error("Bad ZIP central directory entry.");
    const method = buffer.readUInt16LE(at + 10);
    const compressed = buffer.readUInt32LE(at + 20);
    const uncompressed = buffer.readUInt32LE(at + 24);
    const nameLength = buffer.readUInt16LE(at + 28);
    const extraLength = buffer.readUInt16LE(at + 30);
    const commentLength = buffer.readUInt16LE(at + 32);
    const localHeader = buffer.readUInt32LE(at + 42);
    const name = buffer.toString("utf8", at + 46, at + 46 + nameLength);
    if (uncompressed > MAX_ENTRY_BYTES) throw new Error(`ZIP entry ${name} is too large (${uncompressed} bytes).`);
    total += uncompressed;
    if (total > MAX_TOTAL_BYTES) throw new Error("ZIP uncompressed size is over the limit.");
    entries.set(name, { name, method, compressed, uncompressed, localHeader });
    at += 46 + nameLength + extraLength + commentLength;
  }

  function read(name) {
    const entry = entries.get(name);
    if (!entry) return null;
    const h = entry.localHeader;
    if (buffer.readUInt32LE(h) !== 0x04034b50) throw new Error(`Bad local header for ${name}.`);
    const start = h + 30 + buffer.readUInt16LE(h + 26) + buffer.readUInt16LE(h + 28);
    const raw = buffer.subarray(start, start + entry.compressed);
    if (entry.method === 0) return Buffer.from(raw);
    if (entry.method === 8) {
      const out = inflateRawSync(raw, { maxOutputLength: MAX_ENTRY_BYTES });
      if (out.length !== entry.uncompressed) throw new Error(`Size mismatch inflating ${name}.`);
      return out;
    }
    throw new Error(`Unsupported ZIP method ${entry.method} for ${name}.`);
  }

  return { names: [...entries.keys()], entries, read, text: (name) => read(name)?.toString("utf8") ?? null };
}

function findEndOfCentralDirectory(buffer) {
  const min = Math.max(0, buffer.length - 0xffff - 22);
  for (let i = buffer.length - 22; i >= min; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) return i;
  }
  throw new Error("Not a ZIP file (no end of central directory).");
}
