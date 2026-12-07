/**
 * Where the phone number captured by the cart offer popup is kept.
 *
 * <p>Its own key, deliberately separate from SAVED_DETAILS_KEY. That one means "this browser
 * has completed an order", and both offer popups use its presence to decide they should stay
 * quiet. Writing a merely-typed number into it would silence the offers for someone who never
 * ordered - and would prefill checkout with an address they never gave.
 */
export const OFFER_PHONE_KEY = "sprout-bowl-offer-phone";

/** The captured number, or "" when there is none. Never throws: storage can be blocked. */
export function readOfferPhone(): string {
  try {
    return localStorage.getItem(OFFER_PHONE_KEY) ?? "";
  } catch {
    return "";
  }
}
