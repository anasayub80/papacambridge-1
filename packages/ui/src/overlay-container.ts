"use client";

import { useSyncExternalStore } from "react";

const subscribe = (callback: () => void) => {
  document.addEventListener("fullscreenchange", callback);
  return () => document.removeEventListener("fullscreenchange", callback);
};

const getFullscreenElement = () => (document.fullscreenElement as HTMLElement | null) ?? undefined;

/**
 * Where menus, popovers and dialogs portal to: the element in full screen while there is one,
 * otherwise `undefined` (the default, `<body>`). In full screen the browser shows only that
 * element, so an overlay portalled to `<body>` would open out of sight and its trigger would
 * seem to do nothing.
 */
export function useOverlayContainer(): HTMLElement | undefined {
  return useSyncExternalStore(subscribe, getFullscreenElement, () => undefined);
}
