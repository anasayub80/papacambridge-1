import { Check } from "lucide-react";

/**
 * The selected-board mark shared by every board picker (homepage chips, header panel, phone
 * menu): a filled check badge. Decorative, because the radio's `aria-checked` carries the state.
 * Chips place it on their top-right edge so it never competes with the board code for width.
 */
export function BoardCheck() {
  return (
    <span className="bcheck" aria-hidden="true">
      <Check width={12} height={12} strokeWidth={3} />
    </span>
  );
}
