"use client";

import { useState } from "react";
import { useAdminUi } from "./admin-context";

export type SectionState = "ready" | "loading" | "error" | "empty";

/**
 * A section's state under the reviewer's simulated section states (development builds): loading
 * and empty apply everywhere; a failure applies to lists only, so queues and actions keep working
 * beside a failed list. Try again recovers that section alone. With no simulation, "ready".
 */
export function useSectionState(kind: "queues" | "lists"): [SectionState, () => void] {
  const { data } = useAdminUi();
  // A retry lasts until the simulation changes.
  const [retry, setRetry] = useState({ data, done: false });
  if (retry.data !== data) setRetry({ data, done: false });
  const recovered = retry.data === data && retry.done;
  const state: SectionState = data === "error" ? (kind === "lists" && !recovered ? "error" : "ready") : data;
  return [state, () => setRetry({ data, done: true })];
}
