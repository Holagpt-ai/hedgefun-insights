import { useSyncExternalStore } from "react";

export const PHONE_MEDIA_QUERY = "(max-width: 767px)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(PHONE_MEDIA_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

const snapshot = () => window.matchMedia(PHONE_MEDIA_QUERY).matches;

/**
 * Phone presentation switch. Correct on the first render (no desktop flash),
 * so only one presentation tree is ever mounted.
 */
export function useIsPhone(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
