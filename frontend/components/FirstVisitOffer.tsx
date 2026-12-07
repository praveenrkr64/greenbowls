"use client";

import { useEffect, useState } from "react";
import { SAVED_DETAILS_KEY } from "@/lib/orderAlerts";
import type { RestaurantInfo } from "@/lib/types";

/**
 * Tells a first-time visitor about the welcome offer, once, and sends them to the menu.
 *
 * <p>NOT the shared Modal. That one is a full-width sheet anchored to the top of the screen with
 * a title bar and a close button in it - right for "customise your order" or "confirm", wrong
 * here. This is an advert: a small card floating in the middle of a dimmed page, narrow enough
 * that the menu is visibly still there behind it, so it reads as an offer rather than as a page
 * the customer has to get through.
 *
 * <p>SHOWN ONCE PER BROWSER. The flag is written the moment it appears rather than when it is
 * dismissed, so a reload or a back-button does not bring it back. An offer that keeps
 * reappearing stops reading as a gift and starts reading as an advert.
 *
 * <p>NOT SHOWN TO SOMEONE WHO HAS ALREADY ORDERED on this device. Saved checkout details mean
 * they have been through checkout before, and the server grants this discount only on a phone
 * number's genuine first order - so promising it to a returning customer would be a lie the
 * checkout page would then have to take back. Best-effort: it reads the browser, not the server,
 * so a returning customer on a NEW device still sees it. That direction is the safe one - the
 * offer is real for anyone whose number has not ordered yet, and the server decides either way.
 *
 * <p>All of the wording, and whether it appears at all, comes from admin settings. A promotion
 * changes far more often than the code around it - the discount, the phrasing, or simply ending
 * the offer - and none of that should need a deploy. The server supplies sensible defaults when
 * nothing has been set, so this keeps working untouched.
 */

const SEEN_KEY = "sprout-bowl-welcome-offer-seen";

/**
 * The decision for THIS page load, remembered outside the component.
 *
 * <p>The flag has to be written as soon as we decide to show the popup, otherwise a reload at
 * the wrong moment shows it twice. But that makes the decision destructive: the effect reads a
 * flag it has already written, so the second run - React re-running effects in development, a
 * Fast Refresh, any remount - concluded "already seen" and suppressed the popup that was
 * supposed to be on screen. Caching the verdict in module scope makes a re-run reach the same
 * answer instead of a different one. It resets on a real page load, where the flag then
 * correctly says no.
 */
let decidedToShow: boolean | null = null;

export default function FirstVisitOffer({ restaurant }: { restaurant: RestaurantInfo }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Switched off in admin: never decide to show, and never write the flag either - so turning
    // it back on still reaches everyone who has not seen it.
    if (!restaurant.welcomePopupEnabled) return;
    if (decidedToShow === null) {
      try {
        const seen = localStorage.getItem(SEEN_KEY) === "1";
        const hasOrderedHere = Boolean(localStorage.getItem(SAVED_DETAILS_KEY));
        decidedToShow = !seen && !hasOrderedHere;
        // Written whichever way it went: if they have ordered here, this check never needs
        // running again either.
        if (!seen) localStorage.setItem(SEEN_KEY, "1");
      } catch {
        // Private window or blocked storage: no flag means we cannot promise "once", so show
        // nothing rather than risk showing it on every single page load.
        decidedToShow = false;
      }
    }
    if (decidedToShow) setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurant.welcomePopupEnabled]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  function goToMenu() {
    setOpen(false);
    // The menu is further down this same page, so scroll rather than navigate - a route change
    // would reload everything to land in the same place.
    requestAnimationFrame(() => {
      document.getElementById("menu")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="First order offer"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="absolute inset-0 bg-ink/60 backdrop-blur-sm" onClick={() => setOpen(false)} />

      {/* w-[85vw] guarantees a visible margin of page on both sides at every width, and the max
          caps it so it stays a card rather than stretching into a panel on a wide screen. */}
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

        <div className="bg-sprout px-6 pt-9 pb-7 text-center">
          <p className="font-display text-5xl font-bold text-paper-raised leading-none tracking-tight">
            {restaurant.welcomePopupHeadline}
          </p>
          <p className="font-display text-base font-semibold text-paper-raised/95 mt-2">
            {restaurant.welcomePopupSubtext}
          </p>
        </div>

        <div className="px-6 py-5 text-center space-y-4">
          <p className="text-sm text-ink-soft leading-snug">{restaurant.welcomePopupBody}</p>
          <button
            onClick={goToMenu}
            className="w-full rounded-xl bg-sprout text-paper-raised font-semibold py-3 hover:bg-sprout-dark transition-colors"
          >
            {restaurant.welcomePopupButtonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
