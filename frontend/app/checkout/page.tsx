"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart-context";
import { formatPrice, formatTimeRange12h, formatDeliveryDay, isLaterDay } from "@/lib/format";
import { createOrder, getCommunities, getCustomerProfile, getDeliverySlots, getRestaurantInfo, validateCoupon } from "@/lib/api";
import { INSTALL_PROMPT_FLAG } from "@/components/InstallAppPrompt";
import Modal from "@/components/Modal";
import { Community, CouponValidationResult, DeliverySlot } from "@/lib/types";
import { describeFirstOrderDiscount, firstOrderDiscountFor, FirstOrderDiscountConfig } from "@/lib/discount";
import { readOfferPhone } from "@/lib/offerPhone";
import SiteHeader from "@/components/SiteHeader";

// Same-device convenience: after a successful order, remember delivery details here
// so a returning customer on this browser doesn't have to retype them. If this is
// empty (new device, cleared storage - "session expired"), the phone-number lookup
// effect below fetches the same details from the backend by phone number instead.
const SAVED_DETAILS_KEY = "sprout-bowl-checkout-details";

interface SavedCheckoutDetails {
  customerName: string;
  customerPhone: string;
  communityId: string;
  tower: string;
  flatNumber: string;
}

/**
 * How a chosen delivery window is identified in the form.
 *
 * <p>Day AND id, because the id alone is not unique in the list: when today is down to its last
 * window the server also offers tomorrow's, and tonight's 9pm and tomorrow's 9pm are the same
 * database row. Two radio inputs sharing a value would select one another.
 */
function slotKey(slot: DeliverySlot): string {
  return `${slot.deliveryDate}#${slot.id}`;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { lines, subtotal, clearCart, hydrated } = useCart();
  const [communities, setCommunities] = useState<Community[]>([]);
  const [slots, setSlots] = useState<DeliverySlot[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState<CouponValidationResult | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  // "express" is a sentinel rather than a slot id: express delivery is INSTEAD of a slot,
  // so it cannot be represented as one without inventing a fake row.
  const [deliveryChoice, setDeliveryChoice] = useState<string>("");
  // The welcome offer as configured. Seeded with the server's own fallback so a slow or
  // failed settings call previews the long-standing offer rather than nothing at all; the
  // server recomputes the real figure at submit either way.
  const [welcomeOffer, setWelcomeOffer] = useState<FirstOrderDiscountConfig>({
    firstOrderDiscountEnabled: true,
    firstOrderDiscountType: "PERCENT",
    firstOrderDiscountValue: 50,
    firstOrderDiscountMaxAmount: 100,
  });
  const [expressEnabled, setExpressEnabled] = useState(false);
  const [expressMinutes, setExpressMinutes] = useState(20);
  const [confirmMessage, setConfirmMessage] = useState("");
  // Which single field is wrong, so the message can sit against it rather than in one banner
  // far from the input the customer has to fix.
  const [fieldError, setFieldError] = useState<{ field: string; message: string } | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const fieldRefs = useRef<Record<string, HTMLElement | null>>({});
  const [form, setForm] = useState({
    customerName: "",
    customerPhone: "",
    communityId: "",
    tower: "",
    flatNumber: "",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autofilled, setAutofilled] = useState(false);
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  // clearCart() after a successful order also empties `lines`, which would
  // otherwise trigger the redirect-to-/cart effect below and steal the
  // navigation to the order confirmation page - this flag tells it to stand down.
  const orderPlacedRef = useRef(false);
  const lookedUpPhoneRef = useRef<string | null>(null);

  useEffect(() => {
    getDeliverySlots().then(setSlots).catch(() => setSlots([]));
    getRestaurantInfo()
      .then((info) => {
        setExpressEnabled(info.expressDeliveryEnabled);
        setExpressMinutes(info.expressDeliveryMinutes || 20);
        setConfirmMessage(info.orderConfirmMessage || "");
        setWelcomeOffer({
          firstOrderDiscountEnabled: info.firstOrderDiscountEnabled,
          firstOrderDiscountType: info.firstOrderDiscountType,
          firstOrderDiscountValue: info.firstOrderDiscountValue,
          firstOrderDiscountMaxAmount: info.firstOrderDiscountMaxAmount,
        });
      })
      // A failed settings call must not offer express by default -- the kitchen may have
      // switched it off, and promising 20 minutes it cannot meet is worse than not offering.
      .catch(() => setExpressEnabled(false));

    getCommunities()
      .then(setCommunities)
      .catch(() => setError("Couldn't load delivery areas. Please try again shortly."));
  }, []);

  useEffect(() => {
    if (hydrated && lines.length === 0 && !orderPlacedRef.current) router.replace("/cart");
  }, [hydrated, lines, router]);

  // Same-device prefill from a previous order.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_DETAILS_KEY);
      if (raw) {
        const saved: SavedCheckoutDetails = JSON.parse(raw);
        setForm((f) => ({ ...f, ...saved }));
        return;
      }
    } catch {
      // ignore corrupt saved data
    }
    // No previous order on this device, but they may have given their number to the offer
    // popup when they filled the cart. Only ever the phone - that is all it collected - and
    // only when nothing is prefilled already, so a real saved order always wins. Typing it
    // here then triggers the usual lookup, which fills the address and settles eligibility.
    const offerPhone = readOfferPhone();
    if (offerPhone) setForm((f) => (f.customerPhone ? f : { ...f, customerPhone: offerPhone }));
  }, []);

  // A saved/looked-up community might have gone inactive since - don't leave a
  // dead option silently selected once the real list of active communities loads.
  useEffect(() => {
    if (communities.length === 0) return;
    setForm((f) =>
      f.communityId && !communities.some((c) => String(c.id) === f.communityId)
        ? { ...f, communityId: "" }
        : f
    );
  }, [communities]);

  // "Session expired" / new device: once a full 10-digit phone is typed with no
  // other details filled in yet, look up this customer's last delivery address by
  // phone alone - no login. Never overwrites fields the customer already has set.
  useEffect(() => {
    const phone = form.customerPhone;
    if (phone.length !== 10) return;
    if (lookedUpPhoneRef.current === phone) return;
    lookedUpPhoneRef.current = phone;
    // The lookup now runs whatever else is filled in, because it decides WELCOME-OFFER
    // ELIGIBILITY as well as autofill. Gating the whole thing on empty fields meant a customer
    // who mistyped their number (marked new), then corrected it, kept a welcome offer they
    // would not actually get - and the server would then charge a different total. Autofill
    // itself is still only applied to fields the customer has not already set.
    const fieldsAlreadySet = Boolean(form.customerName || form.tower || form.flatNumber);
    getCustomerProfile(phone)
      .then((profile) => {
        if (!profile) {
          // No prior order under this phone - eligible for the first-order welcome offer.
          setIsNewCustomer(true);
          return;
        }
        // Known customer: explicitly NOT new. Without this the flag stayed true from a
        // previous phone and the preview promised a discount the backend would refuse.
        setIsNewCustomer(false);
        if (fieldsAlreadySet) return;
        setForm((f) => ({
          ...f,
          customerName: profile.name,
          tower: profile.tower,
          flatNumber: profile.flatNumber,
          communityId: String(profile.communityId),
        }));
        setAutofilled(true);
      })
      .catch(() => {
        // autofill is a convenience, not a hard dependency - fail silently
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.customerPhone]);

  /**
   * The first thing that is wrong, in the order the customer reads the form.
   *
   * Returning the FIELD rather than just a message is what lets the page put the cursor where
   * the problem is. Scanning top to bottom matters: reporting the delivery slot first when the
   * name is also blank sends the customer to the bottom of the form and back again.
   */
  function firstProblem(): { field: string; message: string } | null {
    if (!form.customerName.trim()) {
      return { field: "customerName", message: "Please enter your name." };
    }
    if (!/^[0-9]{10}$/.test(form.customerPhone)) {
      return { field: "customerPhone", message: "Please enter a valid 10-digit phone number." };
    }
    if (!form.communityId) {
      return {
        field: "communityId",
        message: "Please select your apartment community — we only deliver to a few served areas.",
      };
    }
    if (!form.tower.trim()) {
      return { field: "tower", message: "Please enter your tower or block." };
    }
    if (!form.flatNumber.trim()) {
      return { field: "flatNumber", message: "Please enter your flat number." };
    }
    // Mandatory, not conditional: the server rejects an order without a delivery choice, so
    // letting it through here would turn a clear inline message into a failed request.
    if (!deliveryChoice) {
      return { field: "deliveryChoice", message: "Please choose a delivery time." };
    }
    return null;
  }

  function focusProblem(problem: { field: string; message: string }) {
    setFieldError(problem);
    const el = fieldRefs.current[problem.field];
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    // Radio groups have no single focusable element, so fall back to the first input inside.
    (el instanceof HTMLInputElement || el instanceof HTMLSelectElement
      ? el
      : el?.querySelector<HTMLInputElement>("input")
    )?.focus();
  }

  // Step 1 of placing an order: validate, then show the confirmation dialog. The order is
  // only actually submitted from the dialog, so the customer sees the total before committing.
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const problem = firstProblem();
    if (problem) {
      focusProblem(problem);
      return;
    }
    setFieldError(null);
    setShowConfirm(true);
  }

  // Rendered directly beneath the offending field. One message in one place beats a banner at
  // the top of a long form, which the customer has usually scrolled past by the time they submit.
  function FieldError({ field }: { field: string }) {
    if (fieldError?.field !== field) return null;
    return <p className="text-sm text-clay font-medium mt-1">{fieldError.message}</p>;
  }

  async function placeOrder() {
    setShowConfirm(false);
    setError(null);

    setSubmitting(true);
    try {
      const order = await createOrder({
        customerName: form.customerName,
        customerPhone: form.customerPhone,
        communityId: Number(form.communityId),
        tower: form.tower,
        flatNumber: form.flatNumber,
        notes: form.notes || undefined,
        // Only sent when it beats the welcome offer; otherwise it stays unused for next time.
        couponCode: coupon?.valid && couponWins ? coupon.code : undefined,
        expressDelivery: deliveryChoice === "express",
        deliverySlotId: chosenSlot ? chosenSlot.id : null,
        // The day the tile the customer tapped was offering - not a detail, since the same
        // slot id can appear for both days at once and the id alone would be ambiguous. The
        // server also compares it with what it is offering now, so a page left open until the
        // choice no longer exists is refused rather than silently booked for another day.
        deliveryDate: chosenSlot ? chosenSlot.deliveryDate : null,
        items: lines.map((l) => ({
          menuItemId: l.menuItem.id,
          quantity: l.quantity,
          selectedOptionIds: l.selections.map((s) => s.optionId),
        })),
      });
      orderPlacedRef.current = true;
      try {
        const details: SavedCheckoutDetails = {
          customerName: form.customerName,
          customerPhone: form.customerPhone,
          communityId: form.communityId,
          tower: form.tower,
          flatNumber: form.flatNumber,
        };
        window.localStorage.setItem(SAVED_DETAILS_KEY, JSON.stringify(details));
        // A first-time customer has just proved they want to order here. The confirmation page
        // reads this flag and offers the app once - only on a first order, so a regular is never
        // nagged. Set from isNewCustomer, which the phone lookup resolved against the server.
        if (isNewCustomer) {
          window.localStorage.setItem(INSTALL_PROMPT_FLAG, "1");
        }
      } catch {
        // ignore storage errors (private browsing, quota, etc.) - not critical
      }
      clearCart();
      router.push(`/order/${order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong placing your order.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApplyCoupon() {
    if (!couponCode.trim()) return;
    if (!form.customerPhone.trim()) {
      setCoupon({ valid: false, code: couponCode, name: null, description: null,
                  discountAmount: null, reason: "Enter your phone number first - coupons belong to a number." });
      return;
    }
    setCheckingCoupon(true);
    try {
      setCoupon(await validateCoupon({
        code: couponCode.trim(),
        phone: form.customerPhone.trim(),
        items: lines.map((l) => ({ menuItemId: l.menuItem.id, quantity: l.quantity })),
      }));
    } catch {
      setCoupon({ valid: false, code: couponCode, name: null, description: null,
                  discountAmount: null, reason: "Couldn't check that coupon. Please try again." });
    } finally {
      setCheckingCoupon(false);
    }
  }

  // Preview only - the backend independently verifies first-order eligibility, re-evaluates the
  // coupon and computes the authoritative discount, so this can't be gamed by tampering with
  // the client. Best-one-wins here mirrors what the server does, so the figure shown matches.
  const welcomeDiscount = isNewCustomer ? firstOrderDiscountFor(welcomeOffer, subtotal) : 0;
  const welcomeOfferText = describeFirstOrderDiscount(welcomeOffer);
  const couponDiscount = coupon?.valid ? (coupon.discountAmount ?? 0) : 0;
  const couponWins = couponDiscount > welcomeDiscount;
  const estimatedDiscount = Math.max(welcomeDiscount, couponDiscount);
  const estimatedTotal = subtotal - estimatedDiscount;

  // The list can span TWO days: today's remaining windows plus tomorrow's whenever today is
  // down to its last one. Grouped by day for display, and in the order the server sent them,
  // so today's group comes first.
  // The window the customer actually tapped, resolved from the composite key.
  const chosenSlot =
    deliveryChoice && deliveryChoice !== "express"
      ? slots.find((slot) => slotKey(slot) === deliveryChoice) ?? null
      : null;

  const slotDays = slots.reduce<{ date: string; slots: DeliverySlot[] }[]>((groups, slot) => {
    const last = groups[groups.length - 1];
    if (last && last.date === slot.deliveryDate) last.slots.push(slot);
    else groups.push({ date: slot.deliveryDate, slots: [slot] });
    return groups;
  }, []);
  // Only when tomorrow is the ONLY thing left - "today's times have closed" is wrong to say
  // while one of today's windows is still sitting in the list above it.
  const nextDayOnly = slotDays.length === 1 && isLaterDay(slotDays[0]?.date);

  return (
    // pb-48 is gone with the floating bar it used to make room for; the form now ends with the
    // totals, and only needs ordinary breathing room at the bottom.
    <main className="min-h-screen pb-10 max-w-lg mx-auto">
      <SiteHeader title="Checkout" />
      <p className="px-5 pt-4 text-sm text-ink-soft">
        We currently deliver only to select apartment communities.
      </p>

      <form id="checkout-form" onSubmit={handleSubmit} className="px-5 mt-4 space-y-5">
        {error && (
          <div className="rounded-xl border border-clay bg-leaf-pale px-4 py-3 text-sm text-ink">
            {error}
          </div>
        )}

        {autofilled && (
          <div className="rounded-xl border border-line bg-leaf-pale px-4 py-3 text-sm text-sprout-dark">
            Welcome back! We filled in your details from your last order &mdash; feel free to update anything.
          </div>
        )}

        {/* Nothing to announce when the kitchen has switched the welcome offer off. */}
        {isNewCustomer && welcomeOffer.firstOrderDiscountEnabled && (
          <div className="rounded-xl border border-turmeric-dark bg-turmeric/20 px-4 py-3 text-sm text-ink">
            {/* Worded from the configured offer, not from a sentence typed here. A banner
                still promising 50% after the kitchen switched to a flat amount is a promise
                the server will not keep. */}
            <span className="font-semibold">First order? You&rsquo;re in luck</span> &mdash; get{" "}
            {welcomeOfferText}, applied automatically at checkout.
          </div>
        )}

        <div>
          <label className="block text-sm font-semibold text-ink mb-1">Phone number</label>
          <input
            required
            type="tel"
            inputMode="numeric"
            pattern="[0-9]{10}"
            maxLength={10}
            autoFocus
            ref={(el) => { fieldRefs.current["customerPhone"] = el; }}
            value={form.customerPhone}
            onChange={(e) => setForm({ ...form, customerPhone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
            className="w-full rounded-xl border border-line bg-paper-raised px-4 py-3 text-ink"
            placeholder="10-digit mobile number"
          />
          <FieldError field="customerPhone" />
          {form.customerPhone.length > 0 && form.customerPhone.length < 10 && (
            <p className="text-xs text-clay mt-1">Enter all 10 digits ({form.customerPhone.length}/10)</p>
          )}
          {!autofilled && form.customerPhone.length < 10 && (
            <p className="text-xs text-ink-soft mt-1">
              We&rsquo;ll fill in your details automatically if you&rsquo;ve ordered before.
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold text-ink mb-1">Your name</label>
          <input
            required
            ref={(el) => { fieldRefs.current["customerName"] = el; }}
            value={form.customerName}
            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
            className="w-full rounded-xl border border-line bg-paper-raised px-4 py-3 text-ink"
            placeholder="Full name"
          />
          <FieldError field="customerName" />
        </div>

        <div>
          <label className="block text-sm font-semibold text-ink mb-1">Apartment community</label>
          <select
            required
            ref={(el) => { fieldRefs.current["communityId"] = el; }}
            value={form.communityId}
            onChange={(e) => setForm({ ...form, communityId: e.target.value })}
            className="w-full rounded-xl border border-line bg-paper-raised px-4 py-3 text-ink"
          >
            <option value="">Select your community</option>
            {communities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <FieldError field="communityId" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-ink mb-1">Tower / Block</label>
            <input
              required
              ref={(el) => { fieldRefs.current["tower"] = el; }}
            value={form.tower}
              onChange={(e) => setForm({ ...form, tower: e.target.value })}
              className="w-full rounded-xl border border-line bg-paper-raised px-4 py-3 text-ink"
              placeholder="e.g. Tower B"
            />
            <FieldError field="tower" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1">Flat number</label>
            <input
              required
              ref={(el) => { fieldRefs.current["flatNumber"] = el; }}
            value={form.flatNumber}
              onChange={(e) => setForm({ ...form, flatNumber: e.target.value })}
              className="w-full rounded-xl border border-line bg-paper-raised px-4 py-3 text-ink"
              placeholder="e.g. 1204"
            />
            <FieldError field="flatNumber" />
          </div>
        </div>

        {/* Coupon goes directly after the address, as asked. Codes belong to a phone number,
            so the field leans on the number entered above rather than asking for it again. */}
        <div>
          <label className="block text-sm font-semibold text-ink mb-1">
            Coupon code <span className="text-ink-soft font-normal">(optional)</span>
          </label>
          <div className="flex gap-2">
            <input
              value={couponCode}
              onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setCoupon(null); }}
              placeholder="e.g. GBAE79V2"
              autoCapitalize="characters"
              // min-w-0 for the same reason as the track page: without it the input will not
              // shrink below its intrinsic width and pushes Apply off a narrow screen.
              className="flex-1 min-w-0 w-full rounded-xl border border-line bg-paper px-3 py-2 text-ink font-mono uppercase"
            />
            <button
              type="button"
              onClick={handleApplyCoupon}
              disabled={checkingCoupon || !couponCode.trim()}
              className="shrink-0 rounded-xl bg-ink text-paper-raised font-semibold px-4 py-2 text-sm disabled:opacity-50"
            >
              {checkingCoupon ? "Checking..." : "Apply"}
            </button>
          </div>
          {coupon && coupon.valid && (
            <p className="mt-1 text-sm text-sprout-dark">
              {coupon.name} applied &mdash; {formatPrice(coupon.discountAmount ?? 0)} off.
              {!couponWins && " Your welcome offer saves you more, so we have kept this coupon for next time."}
            </p>
          )}
          {coupon && !coupon.valid && <p className="mt-1 text-sm text-clay">{coupon.reason}</p>}
        </div>

        {/* Delivery time sits at the END of the address form, directly above Notes: the
            customer fills in where it goes, then when. Rendered as a grid rather than a stacked
            list because there are several windows and a column of full-width rows pushed Notes
            and the Place order button off the first screen. */}
        {/* Reaching this now means there is genuinely nothing on the books for EITHER day -
            every window inactive or full - because the list rolls over to tomorrow on its own
            once today runs out. It is no longer the ordinary late-evening case, so it no longer
            says "order again tomorrow". */}
        {slots.length === 0 && !expressEnabled && (
          <p className="text-sm text-clay bg-clay/10 border border-clay/30 rounded-xl px-4 py-3">
            No delivery times are available at the moment. Please check back shortly, or call us
            and we&rsquo;ll sort it out.
          </p>
        )}

        {(slots.length > 0 || expressEnabled) && (
          <div>
            <label className="block text-sm font-semibold text-ink mb-1">
              Delivery time <span className="text-clay">*</span>
            </label>
            <div
              className="scroll-mt-24 space-y-2"
              ref={(el) => { fieldRefs.current["deliveryChoice"] = el; }}
            >
              {expressEnabled && (
                /* One compact row, sized like the slot tiles below it. Still full width and
                   still tinted, because express is an ALTERNATIVE to picking a window rather
                   than one of the windows - shrinking it into the grid would hide that. */
                <label className="flex items-center gap-2 rounded-lg border border-sprout/40 bg-leaf-pale px-2 py-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="deliveryChoice"
                    value="express"
                    checked={deliveryChoice === "express"}
                    onChange={(e) => setDeliveryChoice(e.target.value)}
                    className="accent-sprout h-3.5 w-3.5 shrink-0"
                  />
                  <span className="text-[11px] font-semibold text-sprout-dark leading-tight">
                    Express delivery
                  </span>
                  <span className="text-[11px] text-ink-soft leading-tight">
                    ~{expressMinutes} min
                  </span>
                </label>
              )}

              {/* One block per day, each under its own heading. The windows repeat daily, so
                  a bare "7:00-7:30 AM" says nothing about WHICH morning - and once both days
                  are listed together the heading is the only thing separating tonight's last
                  window from tomorrow's first. */}
              {slotDays.map((day, i) => (
                <div key={day.date} className={i > 0 ? "pt-1" : undefined}>
                  {nextDayOnly ? (
                    <p className="rounded-lg bg-turmeric/20 border border-turmeric/50 px-2.5 py-2 mb-1.5 text-[11px] font-semibold text-ink leading-snug">
                      Today&rsquo;s delivery times have closed. These are for{" "}
                      <span className="whitespace-nowrap">{formatDeliveryDay(day.date)}</span>.
                    </p>
                  ) : (
                    <p className="text-[11px] font-semibold text-ink-soft mb-1.5">
                      {isLaterDay(day.date) ? "Or " : ""}
                      <span className="whitespace-nowrap">{formatDeliveryDay(day.date)}</span>
                    </p>
                  )}

                  {/* Unavailable slots are shown disabled rather than hidden. A customer whose
                      usual 12:00 slot has simply passed or filled needs to see why it is gone,
                      not a silently shorter list. */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {day.slots.map((slot) => {
                      // Day AND id. The id alone stops being unique the moment both days are
                      // listed: tonight's 9pm and tomorrow's 9pm are one slot row in the
                      // database, and two radios sharing a value select each other.
                      const key = slotKey(slot);
                      return (
                        <label
                          key={key}
                          title={slot.unavailableReason || undefined}
                          className={`relative flex flex-col items-center justify-center rounded-lg border px-1 py-1.5 text-center transition-colors ${
                            !slot.available
                              ? "border-line/60 bg-paper opacity-60 cursor-not-allowed"
                              : deliveryChoice === key
                                ? "border-sprout bg-leaf-pale cursor-pointer"
                                : "border-line bg-paper-raised hover:border-sprout/60 cursor-pointer"
                          }`}
                        >
                          <input
                            type="radio"
                            name="deliveryChoice"
                            value={key}
                            disabled={!slot.available}
                            checked={deliveryChoice === key}
                            onChange={(e) => setDeliveryChoice(e.target.value)}
                            className="sr-only"
                          />
                          {/* Times only - the slot has no name any more - and on ONE line, so a
                              tile is a single row of text rather than a stacked block. */}
                          <span className="font-semibold text-ink text-[11px] leading-tight whitespace-nowrap">
                            {formatTimeRange12h(slot.startTime, slot.endTime)}
                          </span>
                          {!slot.available && slot.unavailableReason && (
                            <span className="text-[9px] text-clay leading-tight">{slot.unavailableReason}</span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <FieldError field="deliveryChoice" />
          </div>
        )}

        <div>
          <label className="block text-sm font-semibold text-ink mb-1">
            Notes <span className="text-ink-soft font-normal">(optional)</span>
          </label>
          <textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="w-full rounded-xl border border-line bg-paper-raised px-4 py-3 text-ink"
            rows={2}
            placeholder="Gate code, landmark, spice preference, etc."
          />
        </div>

        {/* Part of the page, NOT pinned to the bottom of the screen. As a floating bar it sat on
            top of whatever field the customer was typing in, and on a phone the keyboard pushed
            it over the inputs. In the flow, the customer reaches the totals by scrolling through
            the form they just filled, reads what they are about to pay, and orders from there. */}
        <div className="bg-paper-raised border border-line rounded-2xl shadow-fresh px-5 py-4">
          {estimatedDiscount > 0 && (
            <>
              <div className="flex items-center justify-between mb-1 text-sm">
                <span className="text-ink-soft">Subtotal</span>
                <span className="font-mono text-ink-soft">{formatPrice(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between mb-2 text-sm">
                <span className="text-sprout-dark">
                  {couponWins ? `${coupon?.name} (${coupon?.code})` : `Welcome offer (${welcomeOfferText})`}
                </span>
                <span className="font-mono text-sprout-dark">&minus;{formatPrice(estimatedDiscount)}</span>
              </div>
            </>
          )}
          <div className="flex items-center justify-between mb-2">
            <span className="text-ink-soft text-sm">Total</span>
            <span className="font-mono text-lg text-ink">{formatPrice(estimatedTotal)}</span>
          </div>
          <button
            type="submit"
            form="checkout-form"
            disabled={submitting}
            className="w-full rounded-xl bg-sprout text-paper-raised font-semibold py-3.5 disabled:opacity-50 hover:bg-sprout-dark transition-colors"
          >
            {submitting ? "Placing order..." : "Place order"}
          </button>
        </div>

      </form>

      {showConfirm && (
        <Modal title="Confirm your order" onClose={() => setShowConfirm(false)}>
          <div className="space-y-4">
            {/* Admin-configurable, so what the kitchen promises at the moment of commitment
                can change without a deploy. */}
            {confirmMessage && <p className="text-sm text-ink">{confirmMessage}</p>}

            <div className="rounded-xl border border-line bg-paper p-4 space-y-1.5">
              <div className="flex justify-between text-sm text-ink-soft">
                <span>Subtotal</span>
                <span className="font-mono">{formatPrice(subtotal)}</span>
              </div>
              {estimatedDiscount > 0 && (
                <div className="flex justify-between text-sm text-sprout-dark">
                  <span>Welcome offer</span>
                  <span className="font-mono">&minus;{formatPrice(estimatedDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-ink pt-1.5 border-t border-line">
                <span>Total to pay</span>
                <span className="font-mono text-lg">{formatPrice(estimatedTotal)}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowConfirm(false)}
                className="flex-1 rounded-xl border border-line text-ink font-semibold py-3"
              >
                Back
              </button>
              <button
                onClick={placeOrder}
                disabled={submitting}
                className="flex-1 rounded-xl bg-sprout text-paper-raised font-semibold py-3 disabled:opacity-50 hover:bg-sprout-dark transition-colors"
              >
                {submitting ? "Placing..." : "Confirm order"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </main>
  );
}
