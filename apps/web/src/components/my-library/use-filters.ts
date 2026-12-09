"use client";

import { FILTER_KEYS, readFilters, type LibraryFilters } from "@/lib/library/model";
import { replaceSearchParams } from "@/lib/url-state";
import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";

/**
 * A section's filters, read from the address bar once and mirrored back without a navigation, so
 * refresh, Back and shared links keep the same list. Each section mounts its own (switching section
 * starts with that section's filters from the link).
 */
export function useUrlFilters(): [LibraryFilters, (next: LibraryFilters) => void] {
  const params = useSearchParams();
  const [filters, setFilters] = useState(() => readFilters(params));
  const update = useCallback((next: LibraryFilters) => {
    setFilters(next);
    replaceSearchParams(Object.fromEntries(FILTER_KEYS.map((key) => [key, next[key].trim() ? next[key] : null])));
  }, []);
  return [filters, update];
}
