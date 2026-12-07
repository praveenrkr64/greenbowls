/**
 * "Add to Home Screen", across platforms that disagree about how it should work.
 *
 * <p>ANDROID / CHROME fires `beforeinstallprompt` when it decides the site is installable. The
 * event must be captured and kept, because calling `prompt()` later is the ONLY way to install
 * from a button - there is no API to ask for it unprompted. The event often fires before React
 * has mounted anything, which is why capture starts when this module is first imported rather
 * than inside a component.
 *
 * <p>IOS / SAFARI has no such API at all. Apple offers no way to install from a button; the
 * customer must use Share -> Add to Home Screen themselves. So on iOS the honest thing is to
 * show those instructions rather than a button that cannot work.
 *
 * <p>ALREADY INSTALLED - inside the Android app, or an iPhone home-screen launch - must show
 * nothing. Prompting someone to install an app while they are using it is the kind of detail
 * that makes software feel careless.
 */

/** The slice of Chrome's BeforeInstallPromptEvent we use. It is not in the DOM typings. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;

/** Fires when the capture state changes, so a mounted component can re-render. */
type Listener = () => void;
const listeners = new Set<Listener>();

function notify() {
  listeners.forEach((l) => l());
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    // Without preventDefault Chrome may show its own mini-infobar as well, so the customer
    // would be asked twice.
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener("appinstalled", () => {
    installed = true;
    deferredPrompt = null;
    notify();
  });
}

export function onInstallStateChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True when the page is already running as an installed app, on either platform. */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  try {
    // iOS reports it on navigator; everyone else through the display-mode media query.
    const iosStandalone = (window.navigator as { standalone?: boolean }).standalone === true;
    return iosStandalone || window.matchMedia("(display-mode: standalone)").matches;
  } catch {
    return false;
  }
}

export function isIOS(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  // iPadOS 13+ reports itself as a Mac, so the touch-point check is what catches an iPad.
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export function isAndroid(): boolean {
  if (typeof window === "undefined") return false;
  return /Android/i.test(window.navigator.userAgent);
}

/**
 * Whether the app is worth offering at all. True unless it is already installed.
 *
 * <p>Deliberately NOT gated on Chrome's install event. That event is the nice path, not the only
 * one: Chrome withholds it in plenty of ordinary situations - the page has not met its
 * engagement heuristics yet, the customer dismissed a prompt earlier, or they are in a browser
 * that never fires it at all. Gating on it meant an Android customer in those cases was offered
 * nothing whatsoever, which looked like the feature being iOS-only. Every platform can add a
 * home-screen icon; what differs is whether we can do it for them or must show them how.
 */
export function canOfferInstall(): boolean {
  return !installed && !isStandalone();
}

/** True when we can install directly, as opposed to showing the customer the manual steps. */
export function hasNativePrompt(): boolean {
  return deferredPrompt !== null;
}

/** How this browser installs, which decides what the prompt offers. */
export type InstallRoute = "native" | "ios" | "android" | "other";

export function installRoute(): InstallRoute {
  if (hasNativePrompt()) return "native"; // one tap, we drive it
  if (isIOS()) return "ios";
  if (isAndroid()) return "android";
  return "other";
}

/**
 * Shows Chrome's install dialog. Returns whether the customer accepted. The event is single-use:
 * Chrome will not let the same one be shown twice, so it is dropped either way.
 */
export async function promptInstall(): Promise<boolean> {
  const event = deferredPrompt;
  if (!event) return false;
  deferredPrompt = null;
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    notify();
    return outcome === "accepted";
  } catch {
    notify();
    return false;
  }
}
