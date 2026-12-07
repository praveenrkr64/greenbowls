"use client";

import { useEffect, useState } from "react";
import {
  createDeliverySlot,
  deleteDeliverySlot,
  getAdminDeliverySlots,
  updateDeliverySlot,
  DeliverySlotPayload,
} from "@/lib/api";
import { getAdminRestaurantInfo, updateRestaurantInfo } from "@/lib/api";
import { DeliverySlotAdmin, RestaurantSettingsAdmin } from "@/lib/types";

const EMPTY: DeliverySlotPayload = {
  startTime: "12:00",
  endTime: "13:00",
  maxOrders: null,
  active: true,
  sortOrder: 0,
};

/** LocalTime arrives as "12:00:00"; the time input wants "12:00". */
function toInputTime(value: string): string {
  return value.slice(0, 5);
}

export default function AdminDeliverySlotManager() {
  const [slots, setSlots] = useState<DeliverySlotAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<DeliverySlotPayload>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Lives in restaurant settings, but is shown here: someone deciding how many windows is
  // "too few" is looking at the window list, not at the branding form.
  const [nextDayThreshold, setNextDayThreshold] = useState<number | "">(2);
  const [savedThreshold, setSavedThreshold] = useState(2);
  // The whole settings object as loaded.
  //
  // The settings endpoint is only PARTIALLY partial: the popup, discount, mail and express
  // fields are skipped when absent, but name, phone, styles, tagline, hero image, eyebrow,
  // feature badges and admin email are written unconditionally. Sending just the threshold
  // would therefore blank all of those. So the load is kept and handed straight back
  // untouched, with only the threshold changed.
  const [loadedSettings, setLoadedSettings] = useState<RestaurantSettingsAdmin | null>(null);
  const [savingThreshold, setSavingThreshold] = useState(false);

  async function refresh() {
    try {
      setSlots(await getAdminDeliverySlots());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load delivery slots.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    getAdminRestaurantInfo()
      .then((info) => {
        setNextDayThreshold(info.nextDaySlotsThreshold);
        setSavedThreshold(info.nextDaySlotsThreshold);
        setLoadedSettings(info);
      })
      // The slot list is the point of this screen; a settings call that fails must not take it
      // down with it. The field simply keeps its default until a reload.
      .catch(() => undefined);
  }, []);

  async function handleSaveThreshold() {
    const value = Number(nextDayThreshold);
    if (!Number.isInteger(value) || value < 0) {
      setError("Enter 0 or more.");
      return;
    }
    if (!loadedSettings) {
      setError("Settings are still loading. Try again in a moment.");
      return;
    }
    setSavingThreshold(true);
    setError(null);
    try {
      // Everything the endpoint overwrites unconditionally goes back exactly as it came,
      // plus the one field this screen owns. The popup, discount and mail fields are left out
      // entirely, which the backend reads as "unchanged".
      const updated = await updateRestaurantInfo({
        name: loadedSettings.name,
        phone: loadedSettings.phone,
        nameStyle: loadedSettings.nameStyle ?? "",
        tagline: loadedSettings.tagline ?? "",
        taglineStyle: loadedSettings.taglineStyle ?? "",
        heroImageUrl: loadedSettings.heroImageUrl ?? "",
        eyebrowText: loadedSettings.eyebrowText ?? "",
        eyebrowStyle: loadedSettings.eyebrowStyle ?? "",
        showFeatureBadges: loadedSettings.showFeatureBadges,
        featureBadgesText: loadedSettings.featureBadgesText ?? "",
        adminEmail: loadedSettings.adminEmail ?? "",
        expressDeliveryEnabled: loadedSettings.expressDeliveryEnabled,
        expressDeliveryMinutes: loadedSettings.expressDeliveryMinutes,
        orderConfirmMessage: loadedSettings.orderConfirmMessage,
        nextDaySlotsThreshold: value,
      });
      setLoadedSettings(updated);
      setNextDayThreshold(updated.nextDaySlotsThreshold);
      setSavedThreshold(updated.nextDaySlotsThreshold);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save that.");
    } finally {
      setSavingThreshold(false);
    }
  }

  function startEdit(slot: DeliverySlotAdmin) {
    setEditingId(slot.id);
    setForm({
      startTime: toInputTime(slot.startTime),
      endTime: toInputTime(slot.endTime),
      maxOrders: slot.maxOrders,
      active: slot.active,
      sortOrder: slot.sortOrder,
    });
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY);
    setError(null);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.endTime <= form.startTime) {
      setError("End time must be after start time.");
      return;
    }
    setSaving(true);
    try {
      if (editingId === null) {
        await createDeliverySlot(form);
      } else {
        await updateDeliverySlot(editingId, form);
      }
      cancelEdit();
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the slot.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(slot: DeliverySlotAdmin) {
    if (!confirm(`Delete the ${toInputTime(slot.startTime)} - ${toInputTime(slot.endTime)} slot? Past orders keep their record of it.`)) return;
    try {
      await deleteDeliverySlot(slot.id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the slot.");
    }
  }

  if (loading) return <p className="text-ink-soft">Loading delivery slots...</p>;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-ink">Delivery slots</h2>
        <p className="text-sm text-ink-soft mt-0.5">
          Time windows customers choose at checkout. A slot stops being offered once it is full
          or its window has passed for the day.
        </p>
      </div>

      {error && (
        <p className="text-sm text-clay bg-clay/10 border border-clay/30 rounded-xl px-4 py-2">{error}</p>
      )}

      {/* Sits above the slot list because it governs the whole list rather than any one slot. */}
      <div className="bg-paper-raised border border-line rounded-2xl p-4 space-y-2">
        <label className="block text-sm font-semibold text-ink" htmlFor="next-day-threshold">
          Show tomorrow&rsquo;s times early
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-ink-soft">When today has</span>
          <input
            id="next-day-threshold"
            type="number"
            min={0}
            step={1}
            value={nextDayThreshold}
            onChange={(e) => setNextDayThreshold(e.target.value === "" ? "" : Number(e.target.value))}
            className="w-20 rounded-xl border border-line px-3 py-2 text-ink"
          />
          <span className="text-sm text-ink-soft">or fewer windows left, also offer tomorrow&rsquo;s.</span>
          <button
            type="button"
            onClick={handleSaveThreshold}
            disabled={savingThreshold || nextDayThreshold === "" || Number(nextDayThreshold) === savedThreshold}
            className="rounded-xl bg-ink text-paper-raised text-sm font-semibold px-4 py-2 disabled:opacity-50"
          >
            {savingThreshold ? "Saving..." : "Save"}
          </button>
        </div>
        {/* The two ends of the range are the ones worth spelling out: both are reasonable
            choices, and neither is obvious from the number alone. */}
        <p className="text-xs text-ink-soft">
          {Number(nextDayThreshold) === 0
            ? "Set to 0 — tomorrow's times appear only once today is completely closed."
            : `A customer who opens checkout with ${nextDayThreshold} or fewer windows left today also sees tomorrow's, each under its own date.`}
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-paper-raised border border-line rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          {/* No Label field: a slot is identified by its window, and the customer only ever
              sees the times. The backend fills the legacy label column from the times. */}
          <div>
            <label className="block text-sm font-semibold text-ink mb-1">From</label>
            <input
              required
              type="time"
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              className="w-full rounded-xl border border-line px-3 py-2 text-ink"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1">To</label>
            <input
              required
              type="time"
              value={form.endTime}
              onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              className="w-full rounded-xl border border-line px-3 py-2 text-ink"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1">Max orders</label>
            <input
              type="number"
              min={0}
              value={form.maxOrders ?? ""}
              onChange={(e) =>
                setForm({ ...form, maxOrders: e.target.value === "" ? null : Number(e.target.value) })
              }
              placeholder="Unlimited"
              className="w-full rounded-xl border border-line px-3 py-2 text-ink"
            />
            <p className="text-xs text-ink-soft mt-1">Leave blank or 0 for unlimited.</p>
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1">Sort order</label>
            <input
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
              className="w-full rounded-xl border border-line px-3 py-2 text-ink"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => setForm({ ...form, active: e.target.checked })}
            className="accent-sprout"
          />
          Offered at checkout
        </label>

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="bg-sprout text-white rounded-xl px-4 py-2 font-medium disabled:opacity-60"
          >
            {saving ? "Saving..." : editingId === null ? "Add slot" : "Save changes"}
          </button>
          {editingId !== null && (
            <button type="button" onClick={cancelEdit} className="text-ink-soft px-4 py-2">
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="space-y-2">
        {slots.length === 0 && (
          <p className="text-sm text-ink-soft">
            No slots yet. Until one is added, checkout asks only for an address.
          </p>
        )}
        {slots.map((slot) => {
          const full = slot.maxOrders !== null && slot.maxOrders > 0 && slot.ordersToday >= slot.maxOrders;
          return (
            <div
              key={slot.id}
              className="bg-paper-raised border border-line rounded-2xl p-4 flex items-center gap-3"
            >
              <div className="flex-1">
                <p className="font-semibold text-ink">
                  {toInputTime(slot.startTime)} - {toInputTime(slot.endTime)}
                </p>
                <p className="text-sm text-ink-soft mt-0.5">
                  {slot.ordersToday} order{slot.ordersToday === 1 ? "" : "s"} today
                  {slot.maxOrders && slot.maxOrders > 0 ? ` of ${slot.maxOrders}` : " (unlimited)"}
                  {full ? " - full" : ""}
                  {!slot.active ? " - hidden from checkout" : ""}
                </p>
              </div>
              <button onClick={() => startEdit(slot)} className="text-sm text-sprout-dark font-medium px-2">
                Edit
              </button>
              <button onClick={() => handleDelete(slot)} className="text-sm text-clay font-medium px-2">
                Delete
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
