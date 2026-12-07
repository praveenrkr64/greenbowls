"use client";

import { useEffect, useState } from "react";
import { getAdminRestaurantInfo, updateRestaurantInfo } from "@/lib/api";
import { parseInlineStyle, formatPrice } from "@/lib/format";
import { defaultOfferCopy, describeFirstOrderDiscount, firstOrderDiscountFor } from "@/lib/discount";
import type { FirstOrderDiscountType } from "@/lib/types";

/** The basket the worked example below is priced against. Big enough that a percentage offer
 *  meets its ceiling, which is the case admins most often get wrong. */
const PREVIEW_BASKET = 400;

export default function AdminRestaurantSettingsManager() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [nameStyle, setNameStyle] = useState("");
  const [tagline, setTagline] = useState("");
  const [taglineStyle, setTaglineStyle] = useState("");
  const [heroImageUrl, setHeroImageUrl] = useState("");
  const [eyebrowText, setEyebrowText] = useState("");
  const [eyebrowStyle, setEyebrowStyle] = useState("");
  const [showFeatureBadges, setShowFeatureBadges] = useState(false);
  const [featureBadgesText, setFeatureBadgesText] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [expressDeliveryEnabled, setExpressDeliveryEnabled] = useState(false);
  const [expressDeliveryMinutes, setExpressDeliveryMinutes] = useState(20);
  const [orderConfirmMessage, setOrderConfirmMessage] = useState("");
  const [aboutUs, setAboutUs] = useState("");
  // The welcome offer itself - the money, as opposed to the popup below that advertises it.
  const [firstOrderDiscountEnabled, setFirstOrderDiscountEnabled] = useState(true);
  const [firstOrderDiscountType, setFirstOrderDiscountType] = useState<FirstOrderDiscountType>("PERCENT");
  const [firstOrderDiscountValue, setFirstOrderDiscountValue] = useState<number | "">(50);
  const [firstOrderDiscountMaxAmount, setFirstOrderDiscountMaxAmount] = useState<number | "">(100);
  const [welcomePopupEnabled, setWelcomePopupEnabled] = useState(true);
  const [welcomePopupHeadline, setWelcomePopupHeadline] = useState("");
  const [welcomePopupSubtext, setWelcomePopupSubtext] = useState("");
  const [welcomePopupBody, setWelcomePopupBody] = useState("");
  const [welcomePopupButtonLabel, setWelcomePopupButtonLabel] = useState("");
  const [noticePopupEnabled, setNoticePopupEnabled] = useState(false);
  const [noticePopupHeadline, setNoticePopupHeadline] = useState("");
  const [noticePopupSubtext, setNoticePopupSubtext] = useState("");
  const [noticePopupBody, setNoticePopupBody] = useState("");
  const [noticePopupButtonLabel, setNoticePopupButtonLabel] = useState("");
  const [mailHost, setMailHost] = useState("");
  const [mailPort, setMailPort] = useState<number | "">("");
  const [mailUsername, setMailUsername] = useState("");
  const [mailFrom, setMailFrom] = useState("");
  // Write-only: the server never sends the stored password back, it only says whether one exists.
  const [mailPassword, setMailPassword] = useState("");
  const [mailPasswordSet, setMailPasswordSet] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getAdminRestaurantInfo()
      .then((info) => {
        setName(info.name);
        setPhone(info.phone);
        setNameStyle(info.nameStyle || "");
        setTagline(info.tagline || "");
        setTaglineStyle(info.taglineStyle || "");
        setHeroImageUrl(info.heroImageUrl || "");
        setEyebrowText(info.eyebrowText || "");
        setEyebrowStyle(info.eyebrowStyle || "");
        setShowFeatureBadges(info.showFeatureBadges);
        setFeatureBadgesText(info.featureBadgesText || "");
        setAdminEmail(info.adminEmail || "");
        setExpressDeliveryEnabled(info.expressDeliveryEnabled);
        setExpressDeliveryMinutes(info.expressDeliveryMinutes || 20);
        setOrderConfirmMessage(info.orderConfirmMessage || "");
        setAboutUs(info.aboutUs || "");
        setFirstOrderDiscountEnabled(info.firstOrderDiscountEnabled);
        setFirstOrderDiscountType(info.firstOrderDiscountType);
        setFirstOrderDiscountValue(info.firstOrderDiscountValue);
        setFirstOrderDiscountMaxAmount(info.firstOrderDiscountMaxAmount ?? "");
        setWelcomePopupEnabled(info.welcomePopupEnabled);
        setWelcomePopupHeadline(info.welcomePopupHeadline || "");
        setWelcomePopupSubtext(info.welcomePopupSubtext || "");
        setWelcomePopupBody(info.welcomePopupBody || "");
        setWelcomePopupButtonLabel(info.welcomePopupButtonLabel || "");
        setNoticePopupEnabled(info.noticePopupEnabled);
        setNoticePopupHeadline(info.noticePopupHeadline || "");
        setNoticePopupSubtext(info.noticePopupSubtext || "");
        setNoticePopupBody(info.noticePopupBody || "");
        setNoticePopupButtonLabel(info.noticePopupButtonLabel || "");
        setMailHost(info.mailHost || "");
        setMailPort(info.mailPort ?? "");
        setMailUsername(info.mailUsername || "");
        setMailFrom(info.mailFrom || "");
        setMailPasswordSet(info.mailPasswordSet);
      })
      .catch(() => setError("Couldn't load restaurant settings."))
      .finally(() => setLoading(false));
  }, []);

  // The offer as currently typed, not as currently saved - so the example below reacts while
  // the admin is still deciding.
  const previewOffer = {
    firstOrderDiscountEnabled,
    firstOrderDiscountType,
    firstOrderDiscountValue: Number(firstOrderDiscountValue) || 0,
    firstOrderDiscountMaxAmount:
      firstOrderDiscountType === "FLAT" || firstOrderDiscountMaxAmount === ""
        ? null
        : Number(firstOrderDiscountMaxAmount),
  };

  // What the popup would say if it described the offer currently typed above. The popup
  // fields are free text, so they can outlive the offer they were written for - this is how
  // the screen notices and offers to fix it.
  const suggestedCopy = defaultOfferCopy(previewOffer);
  const popupContradictsOffer =
    welcomePopupEnabled &&
    (welcomePopupHeadline.trim() !== "" || welcomePopupBody.trim() !== "") &&
    (welcomePopupHeadline.trim() !== suggestedCopy.headline ||
      welcomePopupBody.trim() !== suggestedCopy.body);

  // Headline and details on one line each, for the before/after the warning shows.
  const popupLineNow = [welcomePopupHeadline.trim(), welcomePopupBody.trim()]
    .filter(Boolean)
    .join(" · ");
  const popupLineSuggested = [suggestedCopy.headline, suggestedCopy.body]
    .filter(Boolean)
    .join(" · ");

  function applySuggestedCopy() {
    setWelcomePopupHeadline(suggestedCopy.headline);
    setWelcomePopupSubtext(suggestedCopy.subtext);
    setWelcomePopupBody(suggestedCopy.body);
  }

  async function handleSave() {
    if (!name.trim() || !phone.trim()) {
      setError("Name and phone number are required.");
      return;
    }
    // A zero discount is not a smaller offer, it is no offer, and the server would read it as
    // "unset" and quietly restore the built-in 50%. Switching it off is the way to say that.
    if (firstOrderDiscountEnabled && !(Number(firstOrderDiscountValue) > 0)) {
      setError("Enter a first-order discount greater than zero, or switch the offer off.");
      return;
    }
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await updateRestaurantInfo({
        name: name.trim(),
        phone: phone.trim(),
        nameStyle: nameStyle.trim(),
        tagline: tagline.trim(),
        taglineStyle: taglineStyle.trim(),
        heroImageUrl: heroImageUrl.trim(),
        eyebrowText: eyebrowText.trim(),
        eyebrowStyle: eyebrowStyle.trim(),
        showFeatureBadges,
        featureBadgesText: featureBadgesText.trim(),
        adminEmail: adminEmail.trim(),
        expressDeliveryEnabled,
        expressDeliveryMinutes,
        orderConfirmMessage: orderConfirmMessage.trim(),
        aboutUs: aboutUs.trim(),
        firstOrderDiscountEnabled,
        firstOrderDiscountType,
        firstOrderDiscountValue: Number(firstOrderDiscountValue) || 0,
        // A flat amount is its own ceiling, so any cap left over from a previous percentage
        // offer is cleared rather than kept lying around to reappear later. Zero is the
        // server's "no ceiling".
        firstOrderDiscountMaxAmount:
          firstOrderDiscountType === "FLAT" ? 0 : Number(firstOrderDiscountMaxAmount) || 0,
        welcomePopupEnabled,
        welcomePopupHeadline: welcomePopupHeadline.trim(),
        welcomePopupSubtext: welcomePopupSubtext.trim(),
        welcomePopupBody: welcomePopupBody.trim(),
        welcomePopupButtonLabel: welcomePopupButtonLabel.trim(),
        noticePopupEnabled,
        noticePopupHeadline: noticePopupHeadline.trim(),
        noticePopupSubtext: noticePopupSubtext.trim(),
        noticePopupBody: noticePopupBody.trim(),
        noticePopupButtonLabel: noticePopupButtonLabel.trim(),
        mailHost: mailHost.trim(),
        mailPort: mailPort === "" ? null : Number(mailPort),
        mailUsername: mailUsername.trim(),
        mailFrom: mailFrom.trim(),
        // Only sent when the admin actually typed one; blank leaves the stored one alone.
        ...(mailPassword.trim() ? { mailPassword: mailPassword.trim() } : {}),
      });
      setName(updated.name);
      setPhone(updated.phone);
      setNameStyle(updated.nameStyle || "");
      setTagline(updated.tagline || "");
      setTaglineStyle(updated.taglineStyle || "");
      setHeroImageUrl(updated.heroImageUrl || "");
      setEyebrowText(updated.eyebrowText || "");
      setEyebrowStyle(updated.eyebrowStyle || "");
      setShowFeatureBadges(updated.showFeatureBadges);
      setFeatureBadgesText(updated.featureBadgesText || "");
      setAdminEmail(updated.adminEmail || "");
      setExpressDeliveryEnabled(updated.expressDeliveryEnabled);
      setExpressDeliveryMinutes(updated.expressDeliveryMinutes || 20);
      setOrderConfirmMessage(updated.orderConfirmMessage || "");
      setAboutUs(updated.aboutUs || "");
      setFirstOrderDiscountEnabled(updated.firstOrderDiscountEnabled);
      setFirstOrderDiscountType(updated.firstOrderDiscountType);
      setFirstOrderDiscountValue(updated.firstOrderDiscountValue);
      setFirstOrderDiscountMaxAmount(updated.firstOrderDiscountMaxAmount ?? "");
      setWelcomePopupEnabled(updated.welcomePopupEnabled);
      setWelcomePopupHeadline(updated.welcomePopupHeadline || "");
      setWelcomePopupSubtext(updated.welcomePopupSubtext || "");
      setWelcomePopupBody(updated.welcomePopupBody || "");
      setWelcomePopupButtonLabel(updated.welcomePopupButtonLabel || "");
      setNoticePopupEnabled(updated.noticePopupEnabled);
      setNoticePopupHeadline(updated.noticePopupHeadline || "");
      setNoticePopupSubtext(updated.noticePopupSubtext || "");
      setNoticePopupBody(updated.noticePopupBody || "");
      setNoticePopupButtonLabel(updated.noticePopupButtonLabel || "");
      setMailPasswordSet(updated.mailPasswordSet);
      setMailPassword("");
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save restaurant settings.");
    } finally {
      setSaving(false);
    }
  }


  if (loading) {
    return <p className="text-sm text-ink-soft mb-4">Loading restaurant settings...</p>;
  }

  return (
    <div className="bg-paper-raised border border-line rounded-2xl p-5 mb-6 space-y-3">
      <p className="font-display text-lg font-semibold text-ink">Restaurant details</p>
      <p className="text-xs text-ink-soft">
        Shown in the header of the customer menu page.
      </p>

      <label className="text-xs text-ink-soft block">
        Restaurant name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="text-xs text-ink-soft block">
        Name styling (raw CSS, optional - e.g. <code>color: #ff6b35; font-style: italic;</code>)
        <input
          value={nameStyle}
          onChange={(e) => setNameStyle(e.target.value)}
          placeholder="e.g. color: #ff6b35; letter-spacing: 1px;"
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink font-mono"
        />
      </label>

      {name.trim() && (
        <div className="rounded-lg border border-line bg-paper px-4 py-3">
          <p className="text-[10px] text-ink-soft uppercase tracking-wide mb-1">Preview</p>
          {eyebrowText.trim() && (
            <p className="text-[11px] uppercase tracking-widest text-sprout font-mono" style={parseInlineStyle(eyebrowStyle)}>
              {eyebrowText}
            </p>
          )}
          <p className="font-display text-2xl font-semibold text-ink" style={parseInlineStyle(nameStyle)}>
            {name}
          </p>
          {heroImageUrl.trim() ? (
            <img
              src={heroImageUrl}
              alt={name}
              className="mt-2 w-full max-h-40 object-cover rounded-lg"
            />
          ) : (
            tagline.trim() && (
              <p className="text-sm mt-1" style={parseInlineStyle(taglineStyle)}>
                {tagline}
              </p>
            )
          )}
        </div>
      )}

      <label className="text-xs text-ink-soft block">
        Eyebrow text (small line shown above the headline)
        <input
          value={eyebrowText}
          onChange={(e) => setEyebrowText(e.target.value)}
          placeholder="e.g. Fresh - High-protein - Made to order"
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="text-xs text-ink-soft block">
        Eyebrow text styling (raw CSS, optional)
        <input
          value={eyebrowStyle}
          onChange={(e) => setEyebrowStyle(e.target.value)}
          placeholder="e.g. color: #1fa463; letter-spacing: 2px;"
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink font-mono"
        />
      </label>

      <label className="text-xs text-ink-soft flex items-center gap-2">
        <input
          type="checkbox"
          checked={showFeatureBadges}
          onChange={(e) => setShowFeatureBadges(e.target.checked)}
        />
        Show feature badges below the hero image
      </label>

      <label className="text-xs text-ink-soft block">
        Feature badges text (comma-separated)
        <input
          value={featureBadgesText}
          onChange={(e) => setFeatureBadgesText(e.target.value)}
          placeholder="e.g. High Protein, 100% Natural, No Preservatives"
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink"
        />
      </label>

      {/* The single hero image is NO LONGER uploadable here - "Menu banner images" below owns
          the banner and takes any number of images. Two upload controls for the same banner meant
          the one labelled "Hero image" got used and only ever held one file. The stored value is
          still shown and still honoured (HeroSlideService falls back to it when no slides exist),
          so an existing banner keeps working; it just cannot be set from here any more. */}
      {heroImageUrl.trim() && (
        <div className="text-xs text-ink-soft block">
          Hero image (legacy - superseded by &ldquo;Menu banner images&rdquo; below)
          <div className="mt-1 flex items-center gap-3">
            <img src={heroImageUrl} alt="" className="h-10 w-10 rounded-lg object-cover border border-line" />
            <span className="text-[11px] text-ink-soft">
              Still shown until you add banner images below, which replace it.
            </span>
            <button
              type="button"
              onClick={() => setHeroImageUrl("")}
              className="text-xs font-semibold text-clay hover:underline"
            >
              Remove
            </button>
          </div>
        </div>
      )}

      {/* Email notifications. These live in the database rather than only in server environment
          variables so they can be changed from here - editing an env var needs shell access to
          the server, which a rotating home IP makes unreliable. */}
      <div className="border-t border-line pt-3 mt-3 space-y-3">
        <div>
          <p className="text-sm font-semibold text-ink">Email notifications</p>
          <p className="text-[11px] text-ink-soft mt-0.5">
            Sends you an email on every new order and every weekly/monthly plan request. For
            Gmail use an App Password (needs 2-Step Verification), not your account password.
            Anything set here overrides the server&rsquo;s own configuration.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-ink-soft block">
            SMTP host
            <input
              value={mailHost}
              onChange={(e) => setMailHost(e.target.value)}
              placeholder="smtp.gmail.com"
              className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink"
            />
          </label>
          <label className="text-xs text-ink-soft block">
            Port
            <input
              type="number"
              value={mailPort}
              onChange={(e) => setMailPort(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="587"
              className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink"
            />
          </label>
        </div>

        <label className="text-xs text-ink-soft block">
          SMTP username (the sending address)
          <input
            value={mailUsername}
            onChange={(e) => setMailUsername(e.target.value)}
            placeholder="mrgreenbowls@gmail.com"
            className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink"
          />
        </label>

        <label className="text-xs text-ink-soft block">
          App password
          <input
            type="password"
            value={mailPassword}
            onChange={(e) => setMailPassword(e.target.value)}
            placeholder={mailPasswordSet ? "Saved - leave blank to keep it" : "16-character app password"}
            autoComplete="new-password"
            className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink"
          />
          <span className="text-[11px] text-ink-soft">
            {mailPasswordSet
              ? "A password is saved. It is never shown again - type a new one only to replace it."
              : "No password saved yet, so no email is being sent."}
          </span>
        </label>

        <label className="text-xs text-ink-soft block">
          From address (optional - defaults to the username)
          <input
            value={mailFrom}
            onChange={(e) => setMailFrom(e.target.value)}
            placeholder="mrgreenbowls@gmail.com"
            className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink"
          />
        </label>
      </div>

      <label className="text-xs text-ink-soft block">
        Who we are (your story - shown on the About page)
        <textarea
          value={aboutUs}
          onChange={(e) => setAboutUs(e.target.value)}
          rows={6}
          maxLength={4000}
          placeholder="e.g. We are a two-person kitchen in Bengaluru cooking the food we grew up on..."
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink"
        />
        <span className="text-[11px] text-ink-soft">
          Leave blank to hide the &ldquo;Who we are&rdquo; button on the menu page. Leave a blank
          line between paragraphs. {aboutUs.length}/4000
        </span>
      </label>

      <label className="text-xs text-ink-soft block">
        Tagline (shown under the name when the banner has no images)
        <input
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="e.g. Build your bowl. Pick your sprouts, your protein, your rice..."
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="text-xs text-ink-soft block">
        Tagline styling (raw CSS, optional)
        <input
          value={taglineStyle}
          onChange={(e) => setTaglineStyle(e.target.value)}
          placeholder="e.g. color: #5c6b60; font-style: italic;"
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink font-mono"
        />
      </label>

      <label className="text-xs text-ink-soft block">
        Phone number
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="text-xs text-ink-soft block">
        Notification email (optional - receives an email on every new order and when an
        order is marked delivered)
        <input
          type="email"
          value={adminEmail}
          onChange={(e) => setAdminEmail(e.target.value)}
          placeholder="e.g. kitchen@example.com"
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink"
        />
      </label>

      <label className="text-xs text-ink-soft block">
        Order confirmation message (shown in the popup when a customer presses Place order,
        above the cart total)
        <textarea
          rows={2}
          maxLength={500}
          value={orderConfirmMessage}
          onChange={(e) => setOrderConfirmMessage(e.target.value)}
          placeholder="We will call you shortly to confirm this order before we start cooking."
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink"
        />
      </label>

      {/* The always-on notice. Its own box, and placed after the welcome popup because turning
          this on SUPPRESSES that one - worth seeing them next to each other. */}
      <div className="rounded-lg border border-turmeric-dark/40 bg-turmeric/10 p-3 space-y-3">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={noticePopupEnabled}
            onChange={(e) => setNoticePopupEnabled(e.target.checked)}
            className="accent-sprout"
          />
          Show a notice to <span className="font-semibold">every</span> visitor, every visit
        </label>
        <p className="text-xs text-ink-soft">
          For a running offer or &ldquo;closed today&rdquo;. Unlike the first-order popup, this
          appears on every visit until you switch it off. While it is on, the first-order popup
          is hidden so customers never get two popups at once.
        </p>

        <label className="text-xs text-ink-soft block">
          Headline <span className="text-clay">(required &mdash; the notice stays hidden if this is blank)</span>
          <input
            maxLength={100}
            value={noticePopupHeadline}
            onChange={(e) => setNoticePopupHeadline(e.target.value)}
            placeholder="Closed today"
            disabled={!noticePopupEnabled}
            className="mt-1 w-full rounded-lg border border-line bg-paper-raised px-3 py-2 text-sm text-ink disabled:opacity-50"
          />
        </label>

        <label className="text-xs text-ink-soft block">
          Sub-heading (optional)
          <input
            maxLength={200}
            value={noticePopupSubtext}
            onChange={(e) => setNoticePopupSubtext(e.target.value)}
            placeholder="Back tomorrow at 7 AM"
            disabled={!noticePopupEnabled}
            className="mt-1 w-full rounded-lg border border-line bg-paper-raised px-3 py-2 text-sm text-ink disabled:opacity-50"
          />
        </label>

        <label className="text-xs text-ink-soft block">
          Details (optional)
          <textarea
            rows={2}
            maxLength={400}
            value={noticePopupBody}
            onChange={(e) => setNoticePopupBody(e.target.value)}
            placeholder="We are closed for Diwali and will be back on Monday."
            disabled={!noticePopupEnabled}
            className="mt-1 w-full rounded-lg border border-line bg-paper-raised px-3 py-2 text-sm text-ink disabled:opacity-50"
          />
        </label>

        <label className="text-xs text-ink-soft block">
          Button label
          <input
            maxLength={60}
            value={noticePopupButtonLabel}
            onChange={(e) => setNoticePopupButtonLabel(e.target.value)}
            placeholder="Got it"
            disabled={!noticePopupEnabled}
            className="mt-1 w-full rounded-lg border border-line bg-paper-raised px-3 py-2 text-sm text-ink disabled:opacity-50"
          />
        </label>

        <p className="text-xs text-clay">
          This only shows a message. It does not stop customers ordering &mdash; to actually
          close the kitchen, turn off the delivery slots.
        </p>
      </div>

      {/* The welcome offer itself. Deliberately sits directly above the popup that advertises
          it, because the two are read together and the most common mistake is changing one and
          forgetting the other. */}
      <div className="rounded-lg border border-line bg-paper p-3 space-y-3">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={firstOrderDiscountEnabled}
            onChange={(e) => setFirstOrderDiscountEnabled(e.target.checked)}
            className="accent-sprout"
          />
          Give a discount on a customer&rsquo;s first order
        </label>
        <p className="text-xs text-ink-soft">
          Applied automatically to the first order from a phone number, ever. A coupon is used
          instead when it saves the customer more &mdash; the two never stack.
        </p>

        <div className="flex flex-wrap gap-2">
          {/* Radios rather than a dropdown: there are only two, and which one is active changes
              which field below is relevant, so both options stay visible. */}
          {(["PERCENT", "FLAT"] as const).map((type) => (
            <label
              key={type}
              className={`flex-1 min-w-[130px] flex items-center gap-2 rounded-lg border px-3 py-2 text-sm cursor-pointer transition-colors ${
                firstOrderDiscountType === type
                  ? "border-sprout bg-leaf-pale text-ink"
                  : "border-line bg-paper-raised text-ink-soft"
              } ${firstOrderDiscountEnabled ? "" : "opacity-50 cursor-not-allowed"}`}
            >
              <input
                type="radio"
                name="firstOrderDiscountType"
                value={type}
                checked={firstOrderDiscountType === type}
                disabled={!firstOrderDiscountEnabled}
                onChange={() => setFirstOrderDiscountType(type)}
                className="accent-sprout shrink-0"
              />
              {type === "PERCENT" ? "Percentage off" : "Flat amount off"}
            </label>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <label className="text-xs text-ink-soft block flex-1 min-w-[130px]">
            {firstOrderDiscountType === "FLAT" ? "Amount off (\u20b9)" : "Percentage off (%)"}
            <input
              type="number"
              min={0}
              step="1"
              value={firstOrderDiscountValue}
              onChange={(e) =>
                setFirstOrderDiscountValue(e.target.value === "" ? "" : Number(e.target.value))
              }
              disabled={!firstOrderDiscountEnabled}
              className="mt-1 w-full rounded-lg border border-line bg-paper-raised px-3 py-2 text-sm text-ink disabled:opacity-50"
            />
          </label>

          {/* Only for percentages. A flat amount already is the ceiling, and showing a second
              one would just be a confusing way to set the same thing twice. */}
          {firstOrderDiscountType === "PERCENT" && (
            <label className="text-xs text-ink-soft block flex-1 min-w-[130px]">
              Maximum off (&#8377;)
              <input
                type="number"
                min={0}
                step="1"
                value={firstOrderDiscountMaxAmount}
                onChange={(e) =>
                  setFirstOrderDiscountMaxAmount(e.target.value === "" ? "" : Number(e.target.value))
                }
                placeholder="No limit"
                disabled={!firstOrderDiscountEnabled}
                className="mt-1 w-full rounded-lg border border-line bg-paper-raised px-3 py-2 text-sm text-ink disabled:opacity-50"
              />
            </label>
          )}
        </div>

        {/* A worked example, because "50% up to 100" and "flat 50" are easy to mix up in the
            abstract and obvious the moment you see them against a real basket. Computed with
            the same function checkout uses. */}
        {firstOrderDiscountEnabled && Number(firstOrderDiscountValue) > 0 && (
          <p className="text-xs text-sprout-dark bg-leaf-pale border border-sprout/30 rounded-lg px-3 py-2">
            {describeFirstOrderDiscount(previewOffer)}. On a {formatPrice(PREVIEW_BASKET)} first
            order the customer saves{" "}
            <span className="font-semibold">
              {formatPrice(firstOrderDiscountFor(previewOffer, PREVIEW_BASKET))}
            </span>{" "}
            and pays{" "}
            <span className="font-semibold">
              {formatPrice(PREVIEW_BASKET - firstOrderDiscountFor(previewOffer, PREVIEW_BASKET))}
            </span>
            .
          </p>
        )}
        {!firstOrderDiscountEnabled && (
          <p className="text-xs text-clay">
            Switched off &mdash; first-time customers pay full price, and the offer popup below
            will not advertise a discount unless you word one yourself.
          </p>
        )}

        {/* The popup below is free text, so it keeps saying whatever it last said. Changing
            the offer without changing the wording is how a site ends up advertising 50% while
            charging a flat rate, so the screen says so here rather than letting it ship. */}
        {popupContradictsOffer && (
          <div className="rounded-lg border border-turmeric-dark bg-turmeric/20 px-3 py-2 space-y-2">
            <p className="text-xs text-ink">
              The offer popup below does not match this offer &mdash; customers would be promised
              one thing and charged another.
            </p>
            {/* Both versions, in full. Quoting only the headline was misleading when the
                headline already agreed and it was the details line that had gone stale: the
                button then appeared to rewrite a string into itself. */}
            <p className="text-xs text-ink-soft">
              Now: <span className="text-ink">{popupLineNow || "—"}</span>
              <br />
              Should read: <span className="text-ink font-semibold">{popupLineSuggested}</span>
            </p>
            <button
              type="button"
              onClick={applySuggestedCopy}
              className="rounded-lg bg-ink text-paper-raised text-xs font-semibold px-3 py-1.5 hover:bg-ink/90 transition-colors"
            >
              Reword the popup to match
            </button>
          </div>
        )}
      </div>

      {/* The welcome popup a first-time visitor sees. Grouped in its own box because these
          fields only matter together, and the toggle governs all of them. */}
      <div className="rounded-lg border border-line bg-paper p-3 space-y-3">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={welcomePopupEnabled}
            onChange={(e) => setWelcomePopupEnabled(e.target.checked)}
            className="accent-sprout"
          />
          Show the first-order offer popup to new visitors
        </label>
        <p className="text-xs text-ink-soft">
          Appears once per visitor, and never to someone who has already ordered from that
          browser. Leave a field blank to use the default wording.
        </p>

        <label className="text-xs text-ink-soft block">
          Headline
          <input
            maxLength={100}
            value={welcomePopupHeadline}
            onChange={(e) => setWelcomePopupHeadline(e.target.value)}
            placeholder="50% OFF"
            disabled={!welcomePopupEnabled}
            className="mt-1 w-full rounded-lg border border-line bg-paper-raised px-3 py-2 text-sm text-ink disabled:opacity-50"
          />
        </label>

        <label className="text-xs text-ink-soft block">
          Sub-heading
          <input
            maxLength={200}
            value={welcomePopupSubtext}
            onChange={(e) => setWelcomePopupSubtext(e.target.value)}
            placeholder="on your first order"
            disabled={!welcomePopupEnabled}
            className="mt-1 w-full rounded-lg border border-line bg-paper-raised px-3 py-2 text-sm text-ink disabled:opacity-50"
          />
        </label>

        <label className="text-xs text-ink-soft block">
          Details line
          <textarea
            rows={2}
            maxLength={400}
            value={welcomePopupBody}
            onChange={(e) => setWelcomePopupBody(e.target.value)}
            placeholder="Maximum ₹100 off — applied automatically at checkout."
            disabled={!welcomePopupEnabled}
            className="mt-1 w-full rounded-lg border border-line bg-paper-raised px-3 py-2 text-sm text-ink disabled:opacity-50"
          />
        </label>

        <label className="text-xs text-ink-soft block">
          Button label
          <input
            maxLength={60}
            value={welcomePopupButtonLabel}
            onChange={(e) => setWelcomePopupButtonLabel(e.target.value)}
            placeholder="View menu"
            disabled={!welcomePopupEnabled}
            className="mt-1 w-full rounded-lg border border-line bg-paper-raised px-3 py-2 text-sm text-ink disabled:opacity-50"
          />
        </label>

        <p className="text-xs text-ink-soft">
          Wording only. The discount itself is set in the box above &mdash; leave a field here
          blank and it describes that offer automatically, so the two cannot drift apart.
        </p>
      </div>

      <div className="rounded-lg border border-line bg-paper p-3 space-y-2">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={expressDeliveryEnabled}
            onChange={(e) => setExpressDeliveryEnabled(e.target.checked)}
            className="accent-sprout"
          />
          Offer express delivery at checkout
        </label>
        <p className="text-xs text-ink-soft">
          When on, customers can skip the delivery slots and choose express instead. Turning it
          off hides the option immediately - orders already placed keep theirs.
        </p>
        <label className="text-xs text-ink-soft block">
          Promised minutes
          <input
            type="number"
            min={1}
            value={expressDeliveryMinutes}
            onChange={(e) => setExpressDeliveryMinutes(Number(e.target.value))}
            disabled={!expressDeliveryEnabled}
            className="mt-1 w-28 rounded-lg border border-line bg-paper-raised px-3 py-2 text-sm text-ink disabled:opacity-50"
          />
        </label>
      </div>

      {error && <p className="text-sm text-clay">{error}</p>}

      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-full px-4 py-1.5 text-xs font-semibold bg-ink text-paper-raised disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save"}
        </button>
        {saved && <span className="text-xs font-semibold text-sprout-dark">Saved</span>}
      </div>
    </div>
  );
}
