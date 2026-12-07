"use client";

import { useEffect, useState } from "react";
import type { RestaurantInfo } from "@/lib/types";

/**
 * A standing notice shown on EVERY visit - a running promotion, or "closed today".
 *
 * <p>Deliberately the opposite of the welcome offer, which is shown once and then remembered.
 * This one writes nothing to storage, so it appears again on the next visit. That is the point:
 * "we are closed today" is useless if a returning customer never sees it.
 *
 * <p>It is dismissable within the visit - closing it does not bring it back on the same page -
 * but the dismissal is NOT persisted. A customer who closes it, orders, and comes back tomorrow
 * sees it again, because the message is about today, not about them.
 *
 * <p>OFF unless the kitchen turns it on. A popup on every visit is intrusive by nature, so it
 * has to be a deliberate act, not a default. Everything in it is admin-editable.
 */
export default function NoticePopup({ restaurant }: { restaurant: RestaurantInfo }) {
  // Starts open whenever the notice is enabled - no storage lookup, no flag, every visit.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(Boolean(restaurant.noticePopupEnabled) && Boolean(restaurant.noticePopupHeadline));
  }, [restaurant.noticePopupEnabled, restaurant.noticePopupHeadline]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Notice"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="absolute inset-0 bg-ink/60 backdrop-blur-sm" onClick={() => setOpen(false)} />

      {/* Same proportions as the welcome offer so the two feel like one family, but in the
          turmeric accent rather than green - this is a notice, not an offer, and the colour
          difference stops a returning customer reading it as the discount popup again. */}
      <div className="relative w-[85vw] max-w-[320px] bg-paper-raised rounded-3xl shadow-fresh overflow-hidden">
        <button
          onClick={() => setOpen(false)}
          aria-label="Close"
          className="absolute top-3 right-3 z-10 flex items-center justify-center h-8 w-8 rounded-full text-ink/70 hover:text-ink hover:bg-ink/10 transition-colors"
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
            <path d="M5 5l10 10M15 5 5 15" />
          </svg>
        </button>

        <div className="bg-turmeric px-6 pt-8 pb-6 text-center">
          <p className="font-display text-2xl font-bold text-ink leading-tight">
            {restaurant.noticePopupHeadline}
          </p>
          {restaurant.noticePopupSubtext && (
            <p className="font-display text-base font-semibold text-ink/80 mt-1.5">
              {restaurant.noticePopupSubtext}
            </p>
          )}
        </div>

        <div className="px-6 py-5 text-center space-y-4">
          {restaurant.noticePopupBody && (
            <p className="text-sm text-ink-soft leading-relaxed whitespace-pre-line">
              {restaurant.noticePopupBody}
            </p>
          )}
          <button
            onClick={() => setOpen(false)}
            className="w-full rounded-xl bg-ink text-paper-raised font-semibold py-3 hover:bg-ink/90 transition-colors"
          >
            {restaurant.noticePopupButtonLabel || "Got it"}
          </button>
        </div>
      </div>
    </div>
  );
}
