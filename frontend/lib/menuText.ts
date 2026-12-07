/**
 * Pulls the protein line out of a dish description.
 *
 * <p>The kitchen writes it at the end of the copy as "Estimated protein: 40-45 g". On a dish
 * card it is promoted to its own stat line, because it is the figure customers compare dishes
 * on. Everywhere it is NOT being promoted - the category header, which borrows a dish's
 * description when the category has none of its own - it has to come out, or the header reads
 * "...meal for active days. Estimated protein: 40-45 g" with no label and no context.
 */

/** Matches the convention the menu import writes. */
const PROTEIN_LINE = /^[ \t]*Estimated protein:[ \t]*(.+?)[ \t]*$/im;

export interface SplitDescription {
  /** The description with the protein line removed. */
  body: string;
  /** Just the value, e.g. "40-45 g", or null when the dish has no protein line. */
  protein: string | null;
}

export function splitProtein(description: string | null | undefined): SplitDescription {
  if (!description) return { body: "", protein: null };
  const match = description.match(PROTEIN_LINE);
  if (!match) return { body: description, protein: null };
  return {
    body: description.replace(PROTEIN_LINE, "").replace(/\n{2,}/g, "\n").trim(),
    protein: match[1],
  };
}

/**
 * Whether a dish earns the "High protein" badge.
 *
 * <p>Read from the LOW end of a range, so a "25-30 g" dish cannot claim the badge on the
 * strength of its best possible serving.
 */
const HIGH_PROTEIN_G = 30;

export function isHighProtein(protein: string | null): boolean {
  if (!protein) return false;
  const first = protein.match(/\d+/);
  return first ? Number(first[0]) >= HIGH_PROTEIN_G : false;
}
