export interface ZipEntry {
  readonly name: string;
  readonly method: number;
  readonly compressed: number;
  readonly uncompressed: number;
  readonly localHeader: number;
}
export interface Zip {
  readonly names: readonly string[];
  readonly entries: ReadonlyMap<string, ZipEntry>;
  read(name: string): Buffer | null;
  text(name: string): string | null;
}
export function openZip(buffer: Buffer): Zip;
