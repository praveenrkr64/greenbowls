"use client";

import { useEffect, useState } from "react";
import { getAnalytics } from "@/lib/api";
import { AnalyticsSummary } from "@/lib/types";

/**
 * Site traffic for the kitchen: how many distinct browsers came, and how often something went
 * into a cart.
 *
 * <p>These are VISITORS, not customers. The site counts browsers via a random id each one
 * generates for itself - nobody is identified, and a visitor who clears their site data counts
 * as new next time. The screen says so, because "unique customers" would overstate what the
 * number can honestly support.
 */

const RANGES: { label: string; days: number }[] = [
  { label: "7 days", days: 6 },
  { label: "30 days", days: 29 },
  { label: "90 days", days: 89 },
];

/**
 * A date as the KITCHEN reckons it, YYYY-MM-DD.
 *
 * <p>Not toISOString(), which gives the UTC date: the backend files events by Asia/Kolkata days,
 * so between midnight and 05:30 IST the UTC date is still yesterday and asking for "up to today"
 * cut off everything that had happened since midnight - the admin saw zeros while the events were
 * already in the database. Formatting in the kitchen's own zone also means the admin sees the
 * kitchen's day wherever they happen to be.
 *
 * <p>Subtracting whole days in milliseconds is safe here because India has a fixed offset and no
 * daylight saving.
 */
const KITCHEN_TZ = "Asia/Kolkata";
const DAY_MS = 86_400_000;

// en-CA renders as YYYY-MM-DD, which is what the API expects.
const kitchenDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: KITCHEN_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function kitchenDay(daysAgo = 0): string {
  return kitchenDayFormat.format(new Date(Date.now() - daysAgo * DAY_MS));
}

export default function AdminAnalyticsManager() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [days, setDays] = useState(29);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load(forDays: number) {
    setLoading(true);
    try {
      setData(await getAnalytics(kitchenDay(forDays), kitchenDay()));
      setError(null);
    } catch {
      setError("Couldn't load site statistics.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(days);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  // How many of the browsers that looked went on to put something in a cart. Rounded to a whole
  // number: with small traffic, decimals imply a precision this does not have.
  const addRate =
    data && data.uniqueVisitors > 0
      ? Math.round((data.visitorsWhoAddedToCart / data.uniqueVisitors) * 100)
      : 0;

  return (
    <div className="px-5 mt-4 space-y-4">
      <div className="bg-paper-raised border border-line rounded-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-display text-lg font-semibold text-ink">Site visitors</p>
            <p className="text-xs text-ink-soft mt-0.5">
              Counts browsers, not people. Each browser makes up a random id for itself - nobody
              is identified, and someone who clears their browser data counts as new. Your own
              visits to the admin pages are not counted.
            </p>
          </div>
          <div className="flex gap-1 shrink-0">
            {RANGES.map((r) => (
              <button
                key={r.days}
                onClick={() => setDays(r.days)}
                className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                  days === r.days ? "bg-ink text-paper-raised border-ink" : "border-line text-ink-soft"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-sm text-clay">{error}</p>}
        {loading && <p className="text-sm text-ink-soft">Loading statistics...</p>}

        {data && !loading && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "Unique visitors", value: data.uniqueVisitors },
                { label: "Pages viewed", value: data.pageViews },
                { label: "Added to cart", value: data.addToCartEvents },
                { label: "Orders placed", value: data.ordersPlaced },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl border border-line bg-paper px-4 py-3 text-center">
                  <p className="font-display text-2xl font-bold text-ink">{stat.value}</p>
                  <p className="text-[11px] text-ink-soft mt-0.5">{stat.label}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-leaf-pale px-4 py-3">
              <p className="text-sm text-ink">
                <span className="font-semibold">{data.visitorsWhoAddedToCart}</span> of{" "}
                <span className="font-semibold">{data.uniqueVisitors}</span> visitors put something
                in a cart{data.uniqueVisitors > 0 ? ` (${addRate}%)` : ""}, and{" "}
                <span className="font-semibold">{data.ordersPlaced}</span> order
                {data.ordersPlaced === 1 ? "" : "s"} followed.
              </p>
              <p className="text-[11px] text-ink-soft mt-1">
                {data.from} to {data.to}
              </p>
            </div>
          </>
        )}
      </div>

      {data && data.topAddedItems.length > 0 && (
        <div className="bg-paper-raised border border-line rounded-2xl p-5">
          <p className="font-display text-lg font-semibold text-ink">Most added to cart</p>
          <p className="text-xs text-ink-soft mt-0.5 mb-3">
            What people reach for - including the carts that never became orders.
          </p>
          <div className="space-y-2">
            {data.topAddedItems.map((item) => {
              const max = data.topAddedItems[0].count || 1;
              return (
                <div key={item.name} className="flex items-center gap-3">
                  <span className="text-sm text-ink w-44 truncate shrink-0">{item.name}</span>
                  <span className="flex-1 h-2 rounded-full bg-paper overflow-hidden">
                    <span
                      className="block h-full bg-sprout rounded-full"
                      style={{ width: `${Math.max(4, (item.count / max) * 100)}%` }}
                    />
                  </span>
                  <span className="font-mono text-xs text-ink-soft w-8 text-right shrink-0">{item.count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {data && data.visitorsPerDay.length > 0 && (
        <div className="bg-paper-raised border border-line rounded-2xl p-5">
          <p className="font-display text-lg font-semibold text-ink">Visitors by day</p>
          <div className="mt-3 space-y-1.5">
            {data.visitorsPerDay.map((d) => {
              const max = Math.max(...data.visitorsPerDay.map((x) => x.uniqueVisitors), 1);
              return (
                <div key={d.day} className="flex items-center gap-3">
                  <span className="font-mono text-[11px] text-ink-soft w-20 shrink-0">{d.day}</span>
                  <span className="flex-1 h-2 rounded-full bg-paper overflow-hidden">
                    <span
                      className="block h-full bg-sprout-dark rounded-full"
                      style={{ width: `${Math.max(4, (d.uniqueVisitors / max) * 100)}%` }}
                    />
                  </span>
                  <span className="font-mono text-xs text-ink-soft w-8 text-right shrink-0">
                    {d.uniqueVisitors}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
