import type { SampleFamily } from "@/data/parent/model";

let sample: Promise<SampleFamily> | null = null;

/**
 * The synthetic guardian and children, in the fixture environment only (`PC_FIXTURES=1`: tests,
 * `pnpm dev:fixtures` and fixture builds). Elsewhere there is no guardian: the portal shows its
 * signed-out entry, because guardian sign-in does not exist yet (1D.3). The literal check sits at
 * the import so a build without fixtures drops the sample module (src/lib/prototype-qa.ts).
 */
export function loadSampleFamily(): Promise<SampleFamily | null> {
  if (process.env.PC_FIXTURES === "1") {
    sample ??= import("@/data/parent/sample-family").then((module) => module.SAMPLE_FAMILY);
    return sample;
  }
  return Promise.resolve(null);
}
