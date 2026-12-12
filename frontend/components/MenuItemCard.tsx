"use client";

import { useState } from "react";
import { MenuItem } from "@/lib/types";
import { formatPrice } from "@/lib/format";
import CustomizeSheet from "./CustomizeSheet";
import { DumbbellIcon } from "./icons";
import { plainRichText, renderRichText } from "@/lib/richText";
import { isHighProtein, splitProtein } from "@/lib/menuText";

/**
 * One dish, as a full-width row inside its category.
 *
 * <p>It carries no border or rounded corner of its own: the category section is the card, and
 * each dish is a band within it, separated by a rule the parent draws. That is what lets a dish
 * use the full width of the section - the previous two-column grid of nested cards squeezed the
 * description into a narrow column and pushed Add into a corner.
 *
 * <p>The protein line is pulled OUT of the description and shown as its own stat. The kitchen
 * writes it as "Estimated protein: 40-45 g" at the end of the copy; left inline it reads as an
 * afterthought, while as a separate line with an icon it becomes the thing a customer compares
 * dishes on. If a dish has no such line, nothing is shown and the description is untouched.
 */

export default function MenuItemCard({ item }: { item: MenuItem }) {
  const [open, setOpen] = useState(false);
  const customizable = item.variantGroups.length > 0;
  const hasDiscount = item.discountedPrice != null;
  const { body, protein } = splitProtein(item.description);

  return (
    <>
      <article className="px-5 py-5">
        {item.imageUrl && (
          // object-contain + a fixed aspect box, not object-cover: the dish photos are near-
          // square and a cover crop was slicing off the top/bottom of the bowl. The pale
          // background fills the letterboxing so a near-square photo doesn't float on bare white.
          <div className="w-full aspect-[4/3] rounded-xl mb-4 bg-leaf-pale/40 overflow-hidden">
            <img
              src={item.imageUrl}
              alt={plainRichText(item.name)}
              className="w-full h-full object-contain"
            />
          </div>
        )}

        {/* On a phone the badge sits ABOVE the name, not beside it. Beside it, the badge took
            roughly a third of a 320px row and forced a name like "Lean Chicken Power Bowl" into
            three cramped lines. col-reverse puts the badge (written second) on top while the
            name keeps the full width; from sm up there is room for the original side-by-side. */}
        <div className="flex flex-col-reverse items-start gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          {/* Near-black ink (#16241c, a green-cast charcoal), not the green used by the
              category header above it. Green on green made the name compete with its own
              heading; dark on white is the strongest thing on the card, which is what a dish
              name should be when the price beside it is deliberately quiet. */}
          <h3 className="font-display text-xl sm:text-2xl font-bold text-ink leading-snug">
            {renderRichText(item.name)}
          </h3>
          {isHighProtein(protein) && (
            <span className="shrink-0 rounded-full bg-leaf-pale px-3 py-1 text-[11px] font-semibold text-sprout-dark whitespace-nowrap sm:mt-1">
              High protein
            </span>
          )}
        </div>

        {body && (
          <p className="text-sm sm:text-[15px] text-ink-soft mt-2 leading-relaxed whitespace-pre-line">
            {renderRichText(body)}
          </p>
        )}

        {protein && (
          <p className="flex items-center gap-2 mt-3 text-sm text-ink">
            <span className="text-sprout-dark">
              <DumbbellIcon className="h-4 w-4" />
            </span>
            <span className="font-medium">{protein} protein</span>
            <span className="text-ink-soft">&middot; Estimated</span>
          </p>
        )}

        <div className="flex items-center justify-between gap-4 mt-4">
          {/* The original price treatment: small, mono, struck-through original beside the
              discounted figure in clay. It reads as information rather than as a second
              call to action competing with Add. */}
          <div className="font-mono text-sm text-ink-soft min-w-0">
            {customizable ? "from " : ""}
            {hasDiscount ? (
              <>
                <span className="line-through text-ink-soft/60 mr-1.5">{formatPrice(item.basePrice)}</span>
                <span className="text-clay text-base font-semibold">{formatPrice(item.discountedPrice!)}</span>
              </>
            ) : (
              <span className="text-ink text-base">{formatPrice(item.basePrice)}</span>
            )}
            {customizable && <span className="ml-2 text-clay">customizable</span>}
          </div>

          <button
            onClick={() => setOpen(true)}
            aria-label={`Add ${plainRichText(item.name)} to cart`}
            className="shrink-0 rounded-full bg-turmeric text-ink font-semibold text-sm px-5 py-2 hover:bg-turmeric-dark transition-colors"
          >
            Add
          </button>
        </div>
      </article>

      {open && <CustomizeSheet item={item} onClose={() => setOpen(false)} />}
    </>
  );
}
