"use client";

import { useTheme } from "@/context/theme-provider";
import { Moon, Sun } from "lucide-react";

/**
 * Header control: one click flips between light and dark, and the new theme grows out of
 * the button as a circle. Until someone clicks, the site follows the device (System);
 * the footer switch can return to it.
 */
export function ThemeToggle() {
  const { resolved, setPreference } = useTheme();
  const next = resolved === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      className="tt__btn"
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        setPreference(next, { x: box.left + box.width / 2, y: box.top + box.height / 2 });
      }}
    >
      <span className={`tt__icon${resolved === "dark" ? " is-dark" : ""}`} aria-hidden="true">
        <Sun width={20} height={20} strokeWidth={2} className="tt__sun" />
        <Moon width={20} height={20} strokeWidth={2} className="tt__moon" />
      </span>
    </button>
  );
}
