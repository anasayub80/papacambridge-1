/**
 * A stable demo reference for the same key (screenshots and tests see the same value):
 * "DEMO-ABC-1234". Never an order number: demo orders don't exist outside this tab. Plain module, so
 * server code can import it.
 */
export function demoReference(key: string): string {
  let hash = 2166136261;
  for (const char of key) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  const code = (hash >>> 0).toString(36).toUpperCase().padStart(7, "0").slice(-7);
  return `DEMO-${code.slice(0, 3)}-${code.slice(3)}`;
}
