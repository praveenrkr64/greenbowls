import type { FirstOrderDiscountType } from "./types";

/**
 * The welcome offer, in the four numbers that define it. Deliberately a bare shape rather than
 * `RestaurantInfo`, so the admin screen can preview an offer the kitchen is still typing - one
 * that has not been saved and is not what any `RestaurantInfo` currently says.
 */
export interface FirstOrderDiscountConfig {
  firstOrderDiscountEnabled: boolean;
  firstOrderDiscountType: FirstOrderDiscountType;
  firstOrderDiscountValue: number;
  firstOrderDiscountMaxAmount: number | null;
}

/**
 * What comes off a first order of this size.
 *
 * <p>A deliberate mirror of `FirstOrderDiscount.amountFor` on the server, down to the clamp and
 * the rounding. The server is the authority - it recomputes this at submit and its answer is
 * what gets charged - so the only job here is to agree with it. A preview that disagrees is
 * worse than no preview: the customer sees one saving and is charged another.
 *
 * <p>Never more than the basket is worth. A flat ₹50 offer against a ₹40 drink would otherwise
 * show a negative total. Percentages cannot do that; flat amounts can.
 */
export function firstOrderDiscountFor(config: FirstOrderDiscountConfig, subtotal: number): number {
  const { firstOrderDiscountEnabled: enabled, firstOrderDiscountValue: value } = config;
  if (!enabled || !(value > 0) || !(subtotal > 0)) return 0;

  let raw: number;
  if (config.firstOrderDiscountType === "FLAT") {
    raw = value;
  } else {
    raw = (subtotal * value) / 100;
    // The ceiling applies to percentages only - a flat amount is already its own ceiling.
    const cap = config.firstOrderDiscountMaxAmount;
    if (cap != null && cap > 0) raw = Math.min(raw, cap);
  }
  return Math.round(Math.min(raw, subtotal) * 100) / 100;
}

/**
 * The offer in words, e.g. "₹50 off your first order" or "50% off your first order (up to
 * ₹100)". Used wherever the page states the offer, so the sentence and the arithmetic come
 * from one place and cannot drift apart.
 */
export function describeFirstOrderDiscount(config: FirstOrderDiscountConfig): string {
  const value = plain(config.firstOrderDiscountValue);
  if (config.firstOrderDiscountType === "FLAT") {
    return `₹${value} off your first order`;
  }
  const cap = config.firstOrderDiscountMaxAmount;
  const base = `${value}% off your first order`;
  return cap != null && cap > 0 ? `${base} (up to ₹${plain(cap)})` : base;
}

/** "50" rather than "50.00" - this ends up in customer-facing copy. */
function plain(amount: number | null): string {
  if (amount == null || Number.isNaN(amount)) return "0";
  return String(Math.round(amount * 100) / 100);
}

/**
 * The popup wording that matches an offer, used by the admin screen's "use this wording"
 * button.
 *
 * <p>A deliberate mirror of `defaultPopupHeadline`/`defaultPopupSubtext`/`defaultPopupBody` on
 * the server, which applies the same wording whenever a popup field is left blank. The two
 * exist because they answer different questions: the server fills in a blank field, this fills
 * in the form so the admin can see and edit it before saving. If you change one, change both.
 */
export function defaultOfferCopy(config: FirstOrderDiscountConfig): {
  headline: string;
  subtext: string;
  body: string;
} {
  if (!config.firstOrderDiscountEnabled) {
    return { headline: "Welcome", subtext: "good to see you here", body: "" };
  }
  const value = plain(config.firstOrderDiscountValue);
  const flat = config.firstOrderDiscountType === "FLAT";
  const cap = config.firstOrderDiscountMaxAmount;
  return {
    headline: flat ? `₹${value} OFF` : `${value}% OFF`,
    subtext: "on your first order",
    // The ceiling is worth stating only when it can actually bite.
    body:
      !flat && cap != null && cap > 0
        ? `Maximum ₹${plain(cap)} off — applied automatically at checkout.`
        : "Applied automatically at checkout.",
  };
}
