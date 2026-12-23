/**
 * When the floating WhatsApp label may show its line by itself. The component
 * reads the page and the clock; the decision lives here.
 */

/** How long a shopper has had the page in view before the first line. */
export const LINE_AFTER_MS = 6000;
/** How long the page has been still: no scrolling, and nothing holding the line. */
export const LINE_SETTLE_MS = 1200;
export const LINE_OUT_MS = 3800;

const SILENT_PAGES = /^\/(cart|checkout)(\/|$)/;

const overlap = (a, b) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/**
 * True when nothing holds the line back. `line` is where the whole strip would
 * lie, with no width on a page that hides the label. `findButtons` returns the
 * visible buttons, in the same coordinates; it measures the whole page, so it is
 * asked last, and never while something else already holds the line.
 */
export function lineHasRoom({ pathname, reducedMotion, tabHidden, panelOpen, line, findButtons }) {
  if (reducedMotion || tabHidden || panelOpen) return false;
  if (SILENT_PAGES.test(pathname)) return false;
  if (line.right <= line.left) return false;
  return !findButtons().some((button) => overlap(button, line));
}

export function lineMayOpen({ inViewFor, stillFor, ...page }) {
  return inViewFor >= LINE_AFTER_MS && stillFor >= LINE_SETTLE_MS && lineHasRoom(page);
}
