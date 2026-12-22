export const NAVIGATE_EVENT = 'app:navigate';

/** Plain client-side navigation (no router library): App re-reads the pathname. */
export function navigate(path: string) {
  window.history.pushState(null, '', path);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}
