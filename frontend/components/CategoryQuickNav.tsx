"use client";

import { useEffect, useState } from "react";

/**
 * A floating button that opens a list of every category and jumps to the one picked.
 *
 * <p>With all categories open by default the menu is long, so getting from the top to "Detox &
 * Refresh Drinks" is a lot of scrolling. This is the shortcut.
 *
 * <p>POSITION: right edge, vertically centred - NOT bottom-centre, where the cart bar lives
 * (fixed bottom-0, full width). A button there would sit on top of "View Cart", which is the
 * one control that must never be obstructed.
 *
 * <p>It hides itself while the sheet is open, so the button cannot cover the list it just
 * opened on a short screen.
 */
export default function CategoryQuickNav({
  categories,
  countFor,
  onSelect,
}: {
  categories: string[];
  countFor: (category: string) => number;
  onSelect: (category: string) => void;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Nothing to navigate between.
  if (categories.length < 2) return null;

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Menu - jump to a category"
          className="fixed right-3 top-1/2 -translate-y-1/2 z-40 inline-flex items-center gap-2 rounded-full bg-sprout text-paper-raised font-semibold text-sm pl-3.5 pr-4 py-3 shadow-fresh hover:bg-sprout-dark transition-colors"
        >
          {/* A list glyph: three rows with bullets, which reads as "contents" rather than the
              hamburger that usually means site navigation. */}
          <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            <path d="M4 5h.01M4 10h.01M4 15h.01M8 5h8M8 10h8M8 15h8" />
          </svg>
          {/* The word matters more than the icon. An unlabelled circle is a guess; "Menu" says
              what tapping it does, which is the whole point of the control. */}
          Menu
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Menu categories">
          <div className="absolute inset-0 bg-ink/50 backdrop-blur-sm" onClick={() => setOpen(false)} />

          <div className="relative w-full max-w-[320px] max-h-[75vh] bg-paper-raised rounded-2xl shadow-fresh overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-line shrink-0">
              <p className="font-display text-base font-semibold text-ink">Menu</p>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="flex items-center justify-center h-8 w-8 rounded-full text-ink-soft hover:text-ink hover:bg-line/50 transition-colors"
              >
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                  <path d="M5 5l10 10M15 5 5 15" />
                </svg>
              </button>
            </div>

            {/* Scrolls on its own so a long category list cannot push the panel off a short
                phone screen. */}
            <div className="overflow-y-auto">
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => {
                    setOpen(false);
                    onSelect(category);
                  }}
                  className="w-full flex items-center justify-between gap-3 px-5 py-3 text-left border-b border-line last:border-b-0 hover:bg-leaf-pale transition-colors"
                >
                  <span className="font-semibold text-sprout-dark min-w-0 truncate">{category}</span>
                  <span className="shrink-0 rounded-full bg-leaf-pale px-2.5 py-0.5 text-[11px] font-semibold text-sprout-dark">
                    {countFor(category)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
