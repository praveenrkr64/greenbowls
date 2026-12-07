import type { CSSProperties } from "react";

export function formatPrice(amount: number): string {
  return `₹${amount.toFixed(0)}`;
}

// Parses a raw CSS declarations string (e.g. "color: #ff6b35; font-weight: 800;")
// into a React inline-style object. Setting the parsed result via the `style` prop
// is safe: unlike innerHTML, style attribute values can't execute script.
export function parseInlineStyle(css: string | null | undefined): CSSProperties {
  if (!css) return {};
  const style: Record<string, string> = {};
  for (const declaration of css.split(";")) {
    const colonIndex = declaration.indexOf(":");
    if (colonIndex === -1) continue;
    const property = declaration.slice(0, colonIndex).trim();
    const value = declaration.slice(colonIndex + 1).trim();
    if (!property || !value) continue;
    const camelProperty = property.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    style[camelProperty] = value;
  }
  return style as CSSProperties;
}

/**
 * "07:00" or "07:00:00" -> "7:00 AM". Midnight and noon are the cases that catch naive
 * implementations: hour 0 is 12 AM, hour 12 is 12 PM, not 0 AM and 0 PM.
 */
export function formatTime12h(time: string | null | undefined): string {
  if (!time) return "";
  const [h, m] = time.split(":");
  const hour = Number(h);
  if (Number.isNaN(hour)) return time;
  const period = hour < 12 ? "AM" : "PM";
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}:${m ?? "00"} ${period}`;
}

/**
 * A delivery window in 12-hour form, e.g. "7:00-9:00 AM" or "11:00 AM-1:00 PM".
 *
 * <p>The meridiem is written once when both ends share it. The slot tiles at checkout are a
 * three-column grid on a phone, and "7:00 AM-9:00 AM" wraps in that space while "7:00-9:00 AM"
 * does not - and it stays unambiguous, because a window that crosses noon or midnight keeps
 * both markers.
 */
export function formatTimeRange12h(start: string | null | undefined, end: string | null | undefined): string {
  const from = formatTime12h(start);
  const to = formatTime12h(end);
  if (!from || !to) return from || to;
  const [fromTime, fromPeriod] = from.split(" ");
  const [, toPeriod] = to.split(" ");
  return fromPeriod === toPeriod ? `${fromTime}-${to}` : `${from}-${to}`;
}

// The kitchen's own timezone. "Is this today or tomorrow?" is a question about the kitchen's
// day, not the device's - a customer whose phone is on another timezone must still be told the
// same day the kitchen is cooking for.
const KITCHEN_TZ = "Asia/Kolkata";

/** "2026-10-29" for the given instant in the kitchen's timezone. en-CA because it formats ISO. */
function kitchenDateKey(at: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: KITCHEN_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

/**
 * "2026-10-29" -> "Tomorrow, Thu 29 Oct". Today and tomorrow are named, anything else is just
 * dated.
 *
 * <p>The words matter more than the date: "Thu 29 Oct" makes a customer work out whether that
 * is tonight or not, and the whole reason this exists is a customer at 22:00 being shown a
 * 07:00 window. "Tomorrow" answers that without them counting.
 *
 * <p>The date is still shown beside the word, because "Tomorrow" on a page left open overnight
 * would otherwise be a lie with nothing to check it against.
 *
 * @param withDayName false for places that only have room for the date itself.
 */
export function formatDeliveryDay(iso: string | null | undefined, withDayName = true): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;

  // Built and formatted in UTC so the calendar fields survive the round trip. Parsing
  // "2026-10-29" with the local timezone is what produces the classic off-by-one-day.
  const pretty = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(Date.UTC(y, m - 1, d)));

  const now = new Date();
  if (iso === kitchenDateKey(now)) return withDayName ? `Today, ${pretty}` : pretty;
  // 24h later, then read back in the kitchen's zone. India has no DST, so this cannot land
  // on the wrong calendar day.
  if (iso === kitchenDateKey(new Date(now.getTime() + 86_400_000))) {
    return withDayName ? `Tomorrow, ${pretty}` : pretty;
  }
  return pretty;
}

/** Whether this delivery day is a day after the kitchen's today. */
export function isLaterDay(iso: string | null | undefined): boolean {
  if (!iso) return false;
  return iso > kitchenDateKey(new Date());
}
