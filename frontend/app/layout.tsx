import type { Metadata } from "next";
import { Sora, Public_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/lib/cart-context";
import OrderAlertWatcher from "@/components/OrderAlertWatcher";
import VisitTracker from "@/components/VisitTracker";
import { getRestaurantInfo } from "@/lib/api";

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const publicSans = Public_Sans({
  variable: "--font-public-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// Generated rather than hardcoded so the browser tab follows the name the admin sets. A
// static "MR Green Bowls" would keep showing after a rename, in the one place the customer
// cannot correct it.
/**
 * iOS does not support Trusted Web Activities, so there is no wrapper app for iPhone - an
 * iPhone customer installs this site through Safari's "Add to Home Screen" instead. These tags
 * are what make that behave like an app rather than a bookmark:
 *
 * - capable: launch standalone, with no Safari address bar or toolbar.
 * - title: the name under the home-screen icon. Set explicitly, because iOS would otherwise
 *   use the (longer) document title.
 * - statusBarStyle "default": the status bar keeps its own background and stays readable.
 *   "black-translucent" would slide the page up underneath the clock and battery, which
 *   reliably looks broken on a layout that was not designed around it.
 *
 * Android ignores all of this - it reads the web manifest, as does iOS 16.4+. These tags are
 * what older iPhones need, and they cost nothing on newer ones.
 */
const APPLE_WEB_APP: Metadata["appleWebApp"] = {
  capable: true,
  title: "MR Green Bowls",
  statusBarStyle: "default",
};

/**
 * Next 16 renders the standardised `mobile-web-app-capable` for `capable: true` and drops
 * Apple's older `apple-mobile-web-app-capable`, which it treats as deprecated. Safari honours
 * the new name, and iOS 16.4+ also reads `display: standalone` from the web manifest - but
 * iPhones older than that recognise ONLY the apple-prefixed tag, and without it the site opens
 * in Safari with the address bar instead of standalone. It is one tag, ignored everywhere else,
 * so it is worth carrying for the customers still on those phones.
 */
const LEGACY_IOS_STANDALONE = { "apple-mobile-web-app-capable": "yes" };

/** The live site, used for canonical and social-preview URLs. */
export const SITE_URL = "https://www.mrgreenbowls.com";

/**
 * A search result shows the title, so it has to say both WHO this is and WHAT they sell.
 * "MR Green Bowls" alone tells a stranger nothing, and matches only people already searching
 * the exact brand. The suffix is what gives the page something to match on when somebody
 * searches for healthy bowls or salads instead.
 */
function titleFor(name: string) {
  return `${name} - Healthy Green Bowls, Salads & High-Protein Meals`;
}

export async function generateMetadata(): Promise<Metadata> {
  let name = "MR Green Bowls";
  let description = DEFAULT_DESCRIPTION;
  try {
    const info = await getRestaurantInfo();
    name = info.name;
    description = info.tagline ?? DEFAULT_DESCRIPTION;
  } catch {
    // Settings unavailable at build or request time -- a missing title would render as the
    // URL, so fall back to the known name rather than nothing.
  }
  const title = titleFor(name);
  return {
    title,
    description,
    appleWebApp: APPLE_WEB_APP,
    other: LEGACY_IOS_STANDALONE,
    metadataBase: new URL(SITE_URL),
    // Proves to Google Search Console that we control this site. It has to STAY here: Google
    // re-checks periodically and un-verifies the property if the tag disappears, which would
    // silently stop the search performance data.
    verification: { google: "QsixBoF3n-1EYbA-NaUa7LehEJz1WOOv46b2fQ424JM" },
    // Tells search engines which URL is the real one, so the apex domain and the vercel.app
    // preview hostnames do not compete with www as separate copies of the same page.
    alternates: { canonical: "/" },
    // What WhatsApp, Instagram and search previews show when somebody shares the link. Without
    // these a shared link renders as a bare URL with no title, image or description.
    openGraph: {
      type: "website",
      siteName: name,
      title,
      description,
      url: SITE_URL,
      locale: "en_IN",
      images: [{ url: "/icon-512.png", width: 512, height: 512, alt: name }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/icon-512.png"] },
  };
}

const DEFAULT_DESCRIPTION =
  "Protein-rich sprouts, chicken, egg and rice bowls, plus detox drinks. Delivered fresh to your apartment.";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${sora.variable} ${publicSans.variable} ${plexMono.variable} font-sans antialiased`}>
        <CartProvider>
          {children}
          {/* App-wide, because the customer is rarely still on the order page when
              their food leaves the kitchen. */}
          <VisitTracker />
          <OrderAlertWatcher />
        </CartProvider>
      </body>
    </html>
  );
}
