import type { MetadataRoute } from "next";
import { SITE_URL } from "./layout";

/**
 * Served at /robots.txt, which did not exist before - crawlers were getting a 404 and had to
 * guess, including about pages that should never be indexed.
 *
 * <p>/admin and /agent are disallowed because they are staff screens: /admin sits behind basic
 * auth anyway, but a crawler should not be knocking on it, and an indexed staff URL is an
 * invitation. /checkout, /cart and /order are per-customer pages with nothing to rank for, and
 * an indexed order page is a privacy problem rather than a traffic win.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/agent", "/checkout", "/cart", "/order/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
