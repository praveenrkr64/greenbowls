import type { MetadataRoute } from "next";
import { SITE_URL } from "./layout";

/**
 * Served at /sitemap.xml, which also did not exist. It lists only the pages worth indexing:
 * the menu (the home page) and the about page. Cart, checkout and order pages are per-customer
 * and are excluded here as well as in robots.ts.
 *
 * <p>/track is listed because it is a real, linkable page a customer may search for ("track my
 * green bowls order"), even though it needs a phone number to show anything.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: SITE_URL, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/track`, lastModified: now, changeFrequency: "monthly", priority: 0.3 },
  ];
}
