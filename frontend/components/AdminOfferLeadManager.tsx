"use client";

import { useEffect, useMemo, useState } from "react";
import { deleteOfferLead, getOfferLeads, OfferLead } from "@/lib/api";

/**
 * Phone numbers left at the first-order offer popup, for running promotions.
 *
 * <p>The list that matters is not "everyone who gave a number" but "gave a number and never
 * ordered" - people who got as far as filling a cart and then stopped. Those are the ones a
 * promotion can still win. The ones who did order are shown too, but muted and excluded from
 * the copy, because texting a regular "try us for the first time" is worse than silence.
 */

type Filter = "pending" | "all";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AdminOfferLeadManager() {
  const [leads, setLeads] = useState<OfferLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("pending");
  const [copied, setCopied] = useState(false);

  async function refresh() {
    try {
      setLeads(await getOfferLeads());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load captured numbers.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const pending = useMemo(() => leads.filter((l) => !l.hasOrdered), [leads]);
  const shown = filter === "pending" ? pending : leads;

  async function handleDelete(lead: OfferLead) {
    // No undo, and it is someone's phone number - worth a sentence before it goes.
    if (!confirm(`Remove ${lead.phone}? They will not appear in your promotion list again.`)) return;
    try {
      await deleteOfferLead(lead.id);
      setLeads((prev) => prev.filter((l) => l.id !== lead.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove that number.");
    }
  }

  async function copyNumbers() {
    const text = shown.map((l) => l.phone).join(", ");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Couldn't copy - your browser blocked clipboard access.");
    }
  }

  function downloadCsv() {
    const rows = [
      ["phone", "first_given", "last_seen", "source", "has_ordered"],
      ...shown.map((l) => [
        l.phone,
        formatDate(l.createdAt),
        formatDate(l.lastSeenAt),
        l.source,
        l.hasOrdered ? "yes" : "no",
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `offer-numbers-${filter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-ink">Offer numbers</h2>
        <p className="text-sm text-ink-soft mt-0.5">
          Numbers left at the first-order popup when someone added a dish to their cart. Copy or
          download them to run a promotion.
        </p>
      </div>

      {error && (
        <p className="text-sm text-clay bg-clay/10 border border-clay/30 rounded-xl px-4 py-2">{error}</p>
      )}

      <div className="bg-paper-raised border border-line rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Not ordered first and selected by default: it is the list worth sending to. */}
          {([
            ["pending", `Not ordered yet (${pending.length})`],
            ["all", `Everyone (${leads.length})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                filter === key ? "bg-ink text-paper-raised border-ink" : "border-line text-ink-soft"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={copyNumbers}
            disabled={shown.length === 0}
            className="rounded-xl bg-sprout text-paper-raised text-sm font-semibold px-4 py-2 disabled:opacity-50"
          >
            {copied ? "Copied" : `Copy ${shown.length} number${shown.length === 1 ? "" : "s"}`}
          </button>
          <button
            type="button"
            onClick={downloadCsv}
            disabled={shown.length === 0}
            className="rounded-xl border border-line text-ink text-sm font-semibold px-4 py-2 disabled:opacity-50"
          >
            Download CSV
          </button>
        </div>
      </div>

      {loading && <p className="text-sm text-ink-soft">Loading...</p>}

      {!loading && shown.length === 0 && (
        <p className="text-sm text-ink-soft bg-paper-raised border border-line rounded-2xl px-4 py-6 text-center">
          {leads.length === 0
            ? "No numbers yet. They are captured when a customer adds a dish and gives their number at the offer popup."
            : "Everyone who gave a number has since ordered."}
        </p>
      )}

      <div className="space-y-2">
        {shown.map((lead) => (
          <div
            key={lead.id}
            className="bg-paper-raised border border-line rounded-2xl p-4 flex items-center gap-3"
          >
            <div className="flex-1 min-w-0">
              <p className="font-mono font-semibold text-ink">{lead.phone}</p>
              <p className="text-xs text-ink-soft mt-0.5">
                Given {formatDate(lead.createdAt)}
                {lead.hasOrdered && <span className="text-sprout-dark"> &middot; has ordered</span>}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleDelete(lead)}
              className="shrink-0 text-sm text-clay hover:underline"
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
