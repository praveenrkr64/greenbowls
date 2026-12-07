"use client";

import { useState } from "react";
import { Category, MenuItem } from "@/lib/types";
import MenuItemCard from "./MenuItemCard";
import { BowlIcon, ChevronIcon, DrinkIcon, EggIcon, SproutIcon } from "./icons";
import { renderRichText } from "@/lib/richText";
import { splitProtein } from "@/lib/menuText";
import CategoryQuickNav from "./CategoryQuickNav";

// Best-effort icon match by keyword in the category name (categories are free
// text, admin-set - this can't be exhaustive, so it falls back to a plain bowl).
function iconForCategory(category: string) {
  const c = category.toLowerCase();
  if (c.includes("sprout")) return SproutIcon;
  if (c.includes("rice") || c.includes("burrito")) return BowlIcon;
  if (c.includes("egg") || c.includes("chicken")) return EggIcon;
  if (c.includes("drink") || c.includes("detox") || c.includes("juice")) return DrinkIcon;
  return BowlIcon;
}

/** A stable DOM id for a category, so the quick-nav can scroll straight to it. */
function sectionId(category: string) {
  return `cat-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

export default function MenuCategoryAccordion({ menu, categories: categoryDescriptions }: { menu: MenuItem[]; categories: Category[] }) {
  // Categories come from the menu items themselves (MenuItem.category is free text, not a
  // foreign key), so a category can exist on an item with no matching Category row. Those keep
  // their original menu order and sit after everything the admin has explicitly arranged -
  // dropping them would hide real menu items, and sorting them first would let an unmanaged
  // category jump the queue.
  const orderOf = new Map(categoryDescriptions.map((c) => [c.name, c.sortOrder]));
  const categories = Array.from(new Set(menu.map((m) => m.category))).sort((a, b) => {
    const ra = orderOf.has(a) ? (orderOf.get(a) as number) : Number.MAX_SAFE_INTEGER;
    const rb = orderOf.has(b) ? (orderOf.get(b) as number) : Number.MAX_SAFE_INTEGER;
    return ra - rb;
  });
  // COLLAPSED, not expanded. Every category is open on arrival so the dishes are simply there
  // to scroll through, and a customer closes the ones they are not interested in. Tracking the
  // closed ones rather than the open ones means the default needs no seeding, and a category
  // the kitchen adds later is open too - with an `expanded` set, a new category would arrive
  // closed and silently hide its dishes.
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  function toggle(category: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  }

  /** Opens a category if it is closed, then brings it to the top of the screen. */
  function jumpTo(category: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.delete(category);
      return next;
    });
    // After the state change has painted, otherwise the target is still its collapsed height
    // and the scroll lands short.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.getElementById(sectionId(category))?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    });
  }

  return (
    <div className="space-y-5">
      {/* Floating shortcut: with every category open the page is long, so this jumps straight
          to one. It lives here rather than on the page so it can reuse the same collapse state
          and reopen a category the customer had closed. */}
      <CategoryQuickNav
        categories={categories}
        countFor={(c) => menu.filter((m) => m.category === c).length}
        onSelect={jumpTo}
      />

      {categories.map((category) => {
        const items = menu.filter((m) => m.category === category);
        const isOpen = !collapsed.has(category);
        const Icon = iconForCategory(category);
        // Prefer the admin-set category description so customers understand what the
        // category is about; fall back to borrowing an item's own description when no
        // category description has been set yet.
        const categoryDescription = categoryDescriptions.find(
          (c) => c.name.toLowerCase() === category.toLowerCase()
        )?.description;
        // A borrowed dish description still carries its "Estimated protein:" line, which
        // makes no sense in a category header - strip it before using it as a blurb.
        const blurb =
          categoryDescription || splitProtein(items.find((i) => i.description)?.description).body;
        return (
          <section
            key={category}
            id={sectionId(category)}
            className="scroll-mt-4 border border-line rounded-2xl overflow-hidden bg-paper-raised shadow-fresh"
          >
            <button
              onClick={() => toggle(category)}
              className="w-full flex items-center gap-4 px-4 py-4 text-left"
              aria-expanded={isOpen}
            >
              <span className="shrink-0 h-11 w-11 rounded-full bg-leaf-pale text-sprout-dark flex items-center justify-center">
                <Icon />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 flex-wrap">
                  <span className="font-display text-lg sm:text-xl font-bold text-sprout-dark">{category}</span>
                  <span className="rounded-full bg-leaf-pale px-2.5 py-0.5 text-[11px] font-semibold text-sprout-dark">
                    {items.length} item{items.length === 1 ? "" : "s"}
                  </span>
                </span>
                {/* Collapsed only. Once the dishes are on screen the category blurb just
                    restates them, and it pushed the first dish further down the page. */}
                {!isOpen && blurb && (
                  <span className="block text-xs text-ink-soft mt-1 line-clamp-2">{renderRichText(blurb)}</span>
                )}
              </span>
              <ChevronIcon
                className={`shrink-0 h-4 w-4 text-ink-soft transition-transform ${isOpen ? "rotate-90" : ""}`}
              />
            </button>

            {isOpen && (
              /* One dish per row at the full width of the section, divided by a rule. The old
                 two-column grid of nested cards halved the width available to a description
                 and tucked Add into a corner; at full width both have room to breathe. */
              /* A 6px band between dishes, not a hairline - with a photo, a name, a
                 description, a stat line and a price in each row, a single pixel let them run
                 together. The band is --line (#e7eae3), light enough to separate without
                 drawing attention to itself. Tailwind v4 puts divide on each child's BOTTOM
                 edge, so the last dish correctly gets none. */
              <div className="border-t border-line divide-y-[6px] divide-line">
                {items.map((item) => (
                  <MenuItemCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
