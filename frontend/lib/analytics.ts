import { API_BASE } from "./api";

/**
 * Anonymous site analytics: how many distinct browsers visit, and what goes into carts.
 *
 * <p>The visitor id is a random value this browser generates and keeps in its own storage. It is
 * NOT a customer, a phone number, an account or an IP address, and nothing sent here can be
 * traced back to a person - which is why the admin screen says "visitors" rather than
 * "customers". Clearing site data makes the browser look new again; that is the honest cost of
 * not collecting personal data, and the right trade for a menu site.
 *
 * <p>Every call is best-effort and silent. Analytics must never interrupt someone ordering food.
 */

const VISITOR_KEY = "sprout-bowl-visitor";

/** Reads, or creates, this browser's random id. Returns null where storage is unavailable. */
function visitorId(): string | null {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    // Private windows and blocked site data both land here. No id means no tracking, which is
    // the correct outcome rather than inventing a new one on every page.
    return null;
  }
}

function send(eventType: string, extra: Record<string, string> = {}) {
  const id = visitorId();
  if (!id) return;
  const body = JSON.stringify({ visitorId: id, eventType, ...extra });
  try {
    // sendBeacon survives the page being navigated away from, which a plain fetch does not -
    // that matters for the page view fired as someone clicks through to the next page.
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon(`${API_BASE}/api/events`, new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch(`${API_BASE}/api/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore - never let tracking surface to the customer
  }
}

export function trackPageView(path: string) {
  send("PAGE_VIEW", { path });
}

export function trackAddToCart(itemName: string) {
  send("ADD_TO_CART", { itemName });
}
