"use client";

import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { toggleSaved, useWishlist, type SavedItem } from "@/lib/wishlist";
import { Bookmark, BookmarkCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

/**
 * Save / Saved toggle for a study pack or course (Phase 1A.7 wishlist prototype). A real toggle
 * button (`aria-pressed`) with the same words and icon everywhere, plus a "View wishlist" link once
 * saved. Saved items stay in this tab only.
 */
export function SaveButton({ item, size = "md" }: { item: SavedItem; size?: "md" | "sm" }) {
  const saved = useWishlist();
  const hydrated = useHydrated();
  const [announce, setAnnounce] = useState("");
  const isSaved = hydrated && saved.some((entry) => entry.id === item.id);

  return (
    <span className="savebtn">
      <button
        type="button"
        className={`btn btn--neutral ${size === "sm" ? "btn--sm" : ""} savebtn__btn`}
        aria-pressed={isSaved}
        onClick={() => {
          const now = toggleSaved(item);
          setAnnounce(now ? `Saved ${item.title} to your wishlist.` : `Removed ${item.title} from your wishlist.`);
        }}
      >
        {isSaved ? (
          <BookmarkCheck width={18} height={18} strokeWidth={2} aria-hidden="true" />
        ) : (
          <Bookmark width={18} height={18} strokeWidth={2} aria-hidden="true" />
        )}
        {isSaved ? "Saved" : "Save"}
      </button>
      {isSaved ? (
        <Link className="savebtn__link" href={routes.wishlist()}>
          View wishlist
        </Link>
      ) : null}
      <span className="sr-only" role="status">
        {announce}
      </span>
    </span>
  );
}
