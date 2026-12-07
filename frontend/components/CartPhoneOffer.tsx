"use client";

import { useEffect, useRef, useState } from "react";
import { useCart } from "@/lib/cart-context";
import { SAVED_DETAILS_KEY } from "@/lib/orderAlerts";
import { OFFER_PHONE_KEY } from "@/lib/offerPhone";
import { describeFirstOrderDiscount } from "@/lib/discount";
import { captureOfferLead } from "@/lib/api";
import type { RestaurantInfo } from "@/lib/types";

/**
 * Asks for a phone number the first time a customer puts something in the cart, framed as the
 * first-order offer.
 *
 * <p>WHY HERE and not on page load: adding a dish is the first moment the customer has shown
 * they actually want something. A phone field thrown at someone who has just landed is a
 * tollgate; the same field after they have chosen a bowl is the offer being claimed.
 *
 * <p>THE OFFER IS NOT CONDITIONAL ON ANSWERING. Closing this costs the customer nothing - the
 * discount is decided server-side from the phone number given at checkout, and this popup has
 * no part in that. It only saves them typing. The card says so in as many words, because a
 * modal demanding a phone number to unlock a discount reads as a trap, and customers who
 * suspect a trap close the tab rather than the popup.
 *
 * <p>ONCE PER BROWSER, flag written as soon as it is shown. An offer that keeps reappearing
 * every time something is added to the cart stops being a gift and becomes nagging.
 *
 * <p>Wording comes from the configured discount, never a hard-coded "Rs 50". The kitchen can
 * change the offer from the admin screen, and a popup still advertising the old one is a
 * promise the checkout total would then break.
 */

const SEEN_KEY = "sprout-bowl-cart-phone-offer-seen";

export default function CartPhoneOffer({ restaurant }: { restaurant: RestaurantInfo }) {
  const { itemCount, hydrated } = useCart();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [saved, setSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // What the cart held when this page settled. Only a RISE above it is an add; a cart restored
  // from a previous visit is not, and must not trigger an "offer" for a decision already made.
  const baselineRef = useRef<number | null>(null);
  const decidedRef = useRef(false);

  useEffect(() => {
    if (!hydrated) return;
    if (baselineRef.current === null) {
      baselineRef.current = itemCount;
      return;
    }
    if (decidedRef.current || itemCount <= baselineRef.current) return;

    // Switched off in admin: never show, and never write the flag either, so turning the offer
    // back on still reaches everyone who has not seen this.
    if (!restaurant.firstOrderDiscountEnabled) return;

    decidedRef.current = true;
    try {
      const seen = localStorage.getItem(SEEN_KEY) === "1";
      // Saved checkout details mean they have ordered from this browser before. The server
      // grants this discount only on a phone number's genuine first order, so offering it to
      // them would be a promise checkout then has to take back. Same best-effort reasoning as
      // the welcome popup: it reads the browser, not the server, and the server decides.
      const hasOrderedHere = Boolean(localStorage.getItem(SAVED_DETAILS_KEY));
      const alreadyGaveNumber = Boolean(localStorage.getItem(OFFER_PHONE_KEY));
      if (seen || hasOrderedHere || alreadyGaveNumber) return;
      localStorage.setItem(SEEN_KEY, "1");
      setOpen(true);
    } catch {
      // Private window or blocked storage: without a flag we cannot honour "once", so show
      // nothing rather than risk it on every add.
    }
  }, [hydrated, itemCount, restaurant.firstOrderDiscountEnabled]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    // Focus the field so someone who wants the offer can just type. Deferred a frame so it does
    // not fight the dialog's own mount.
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      document.removeEventListener("keydown", onKey);
      cancelAnimationFrame(frame);
    };
  }, [open]);

  if (!open) return null;

  const digits = phone.replace(/\D/g, "");
  const complete = digits.length === 10;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!complete) return;
    try {
      // Its OWN key, deliberately not the saved-checkout-details one. That key is also what
      // tells the welcome popup and this one "they have ordered here before"; writing a number
      // into it would silence both for someone who merely typed a number and never ordered.
      localStorage.setItem(OFFER_PHONE_KEY, digits);
    } catch {
      // Storage blocked - nothing is lost that the customer cannot retype at checkout.
    }
    // Sent to the kitchen so it can run promotions to people who filled a cart. Not awaited
    // and failures are swallowed: the customer is claiming an offer, and the offer is decided
    // at checkout regardless. Blocking the confirmation on a network call - or worse, showing
    // an error - would turn a gift into a transaction that failed.
    captureOfferLead(digits).catch(() => undefined);
    setSaved(true);
    // Long enough to read the confirmation, short enough not to sit in the way of the menu.
    setTimeout(() => setOpen(false), 1400);
  }

  const offerText = describeFirstOrderDiscount({
    firstOrderDiscountEnabled: restaurant.firstOrderDiscountEnabled,
    firstOrderDiscountType: restaurant.firstOrderDiscountType,
    firstOrderDiscountValue: restaurant.firstOrderDiscountValue,
    firstOrderDiscountMaxAmount: restaurant.firstOrderDiscountMaxAmount,
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      // Distinct from the welcome popup, which is also "First order offer". Two dialogs with
      // the same accessible name are indistinguishable to a screen reader - and to anything
      // else looking one up by name.
      aria-label="Save your number for the first-order offer"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="absolute inset-0 bg-ink/60 backdrop-blur-sm" onClick={() => setOpen(false)} />

      {/* Same proportions as the welcome offer, so the two read as one family. */}
      <div className="relative w-[85vw] max-w-[320px] bg-paper-raised rounded-3xl shadow-fresh overflow-hidden">
        <button
          onClick={() => setOpen(false)}
          aria-label="Close"
          className="absolute top-3 right-3 z-10 flex items-center justify-center h-8 w-8 rounded-full text-paper-raised/80 hover:text-paper-raised hover:bg-ink/10 transition-colors"
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
            <path d="M5 5l10 10M15 5 5 15" />
          </svg>
        </button>

        <div className="bg-sprout px-6 pt-8 pb-6 text-center">
          <p className="font-display text-2xl font-bold text-paper-raised leading-tight">
            Nice choice!
          </p>
          <p className="font-display text-base font-semibold text-paper-raised/95 mt-1.5">
            Get {offerText}
          </p>
        </div>

        {saved ? (
          <div className="px-6 py-7 text-center space-y-1.5">
            <p className="font-display text-lg font-semibold text-sprout-dark">Saved</p>
            <p className="text-sm text-ink-soft leading-snug">
              We&rsquo;ll fill this in at checkout for you.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="px-6 py-5 space-y-3">
            <label className="block text-xs font-semibold text-ink-soft" htmlFor="offer-phone">
              Your phone number
            </label>
            <input
              id="offer-phone"
              ref={inputRef}
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="10-digit mobile number"
              className="w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-ink"
            />
            <button
              type="submit"
              disabled={!complete}
              className="w-full rounded-xl bg-sprout text-paper-raised font-semibold py-3 hover:bg-sprout-dark transition-colors disabled:opacity-50"
            >
              Save my number
            </button>
            {/* The important sentence on this card. Without it the field reads as a gate on the
                discount, and a customer who will not hand over a number assumes they have lost
                it - when in fact nothing here decides anything. */}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full text-center text-xs text-ink-soft underline underline-offset-2 hover:text-ink transition-colors"
            >
              Skip &mdash; I&rsquo;ll enter it at checkout
            </button>
            {/* Says what the number is actually for, in the place it is being asked for.
                The kitchen sends offers to these numbers, so a card that only mentioned
                checkout autofill would be collecting marketing consent under another name. */}
            <p className="text-[11px] text-ink-soft text-center leading-snug">
              Either way the offer is yours &mdash; it is applied automatically on your first
              order. We&rsquo;ll use your number to fill in checkout and to send you our offers.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
