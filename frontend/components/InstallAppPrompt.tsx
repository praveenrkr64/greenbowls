"use client";

import { useEffect, useState } from "react";
import Modal from "./Modal";
import {
  canOfferInstall,
  hasNativePrompt,
  installRoute,
  onInstallStateChange,
  promptInstall,
  type InstallRoute,
} from "@/lib/installPrompt";

/**
 * Offers the app right after a customer's FIRST order - the one moment they have just proved
 * they want to order again, and the only moment worth interrupting. Shown once, ever.
 *
 * <p>ADDING TO THE HOME SCREEN IS NOT AN IOS-ONLY IDEA. Every platform can do it; they differ
 * only in whether the page is allowed to do it FOR the customer:
 *
 * <ul>
 *   <li>Chrome on Android (and desktop Chrome/Edge) hands the page an install event, so one tap
 *       really does install - the customer confirms once in the browser's own dialog.
 *   <li>Chrome WITHOUT that event - it has engagement heuristics, and withholds it if a prompt
 *       was dismissed before - can still install from its own menu, so we show where.
 *   <li>iOS Safari exposes no install API at all. Apple allows it only from the Share sheet.
 * </ul>
 *
 * <p>No browser permits a silent install. Even on the one-tap path the browser shows its own
 * confirmation, and that is deliberate: a page that could put icons on a phone unasked would be
 * abused immediately. "Automatic" here means we open that dialog directly instead of making the
 * customer hunt through a menu - which is as automatic as any website is allowed to be.
 */

/** Set at checkout when a first-time customer's order succeeds; read and cleared here. */
export const INSTALL_PROMPT_FLAG = "sprout-bowl-offer-install";
/** Remembers that the offer has been made, so it is never shown a second time. */
const INSTALL_PROMPT_SEEN = "sprout-bowl-install-offered";

export default function InstallAppPrompt() {
  const [open, setOpen] = useState(false);
  const [route, setRoute] = useState<InstallRoute>("other");
  const [showSteps, setShowSteps] = useState(false);

  useEffect(() => {
    // Subscribed FIRST and unconditionally. Chrome usually fires its install event after mount,
    // and this is what upgrades an open prompt from "here are the steps" to the one-tap button.
    // It used to be registered inside the branch below, which looked equivalent and was not: the
    // flag is consumed the first time the prompt opens, so any later run of this effect - React
    // re-running it in development, for one - took the early return and the subscription was
    // never made. The event then arrived with nobody listening and the customer was shown manual
    // instructions on a browser that could have installed it in one tap.
    const unsubscribe = onInstallStateChange(() => setRoute(installRoute()));

    let pending = false;
    try {
      pending = localStorage.getItem(INSTALL_PROMPT_FLAG) === "1";
      if (pending && localStorage.getItem(INSTALL_PROMPT_SEEN) === "1") pending = false;
    } catch {
      return unsubscribe; // storage blocked - no flag, no prompt
    }

    if (pending && canOfferInstall()) {
      setRoute(installRoute());
      setOpen(true);
      try {
        localStorage.removeItem(INSTALL_PROMPT_FLAG);
        localStorage.setItem(INSTALL_PROMPT_SEEN, "1");
      } catch {
        // ignore - at worst it is offered once more
      }
    }
    return unsubscribe;
  }, []);

  if (!open) return null;

  async function handleInstall() {
    if (hasNativePrompt()) {
      const accepted = await promptInstall();
      // Closing either way: accepted means installed, dismissed means they said no to the
      // browser's own dialog and should not be asked again by ours.
      setOpen(false);
      if (!accepted) return;
      return;
    }
    setShowSteps(true);
  }

  const steps =
    route === "ios"
      ? [
          "Tap the Share button at the bottom of Safari.",
          "Scroll down and tap “Add to Home Screen”.",
          "Tap “Add”.",
        ]
      : [
          "Tap the ⋮ menu at the top right of Chrome.",
          "Tap “Add to Home screen” (or “Install app”).",
          "Tap “Install”.",
        ];

  return (
    <Modal title="Add MR Green Bowls to your phone" onClose={() => setOpen(false)}>
      <div className="space-y-4">
        <p className="text-sm text-ink">
          Thanks for your first order! Add us to your home screen and your next one is two taps
          away &mdash; no browser, no typing the address.
        </p>

        {showSteps && (
          <ol className="space-y-2 text-sm text-ink">
            {steps.map((step, i) => (
              <li key={i} className="flex gap-2">
                <span className="font-semibold text-sprout-dark shrink-0">{i + 1}.</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        )}

        <div className="flex gap-2">
          <button
            onClick={() => setOpen(false)}
            className="flex-1 rounded-xl border border-line text-ink font-semibold py-3"
          >
            {showSteps ? "Done" : "Not now"}
          </button>
          {!showSteps && (
            <button
              onClick={handleInstall}
              className="flex-1 rounded-xl bg-sprout text-paper-raised font-semibold py-3 hover:bg-sprout-dark transition-colors"
            >
              {route === "native" ? "Add to home screen" : "Show me how"}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
