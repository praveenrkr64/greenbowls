import type { RestaurantInfo } from "@/lib/types";
import { plainRichText } from "@/lib/richText";

/**
 * schema.org structured data describing the business, for search engines.
 *
 * <p>WHY: without this, a crawler has to guess what the page is from prose. With it, the name,
 * phone number, cuisine and menu URL are stated outright, which is what lets a result appear as
 * a business rather than a generic blue link.
 *
 * <p>The phone comes from the SAME admin setting the page displays, so the number search engines
 * read can never drift from the one customers see and tap.
 *
 * <p>DELIBERATELY ABSENT: postalAddress and openingHours. Structured data is a set of claims
 * about a real business, and inventing a street address or hours that are not configured
 * anywhere would be fabricating them - worse than leaving them out, because Google cross-checks
 * these against other sources and inconsistency costs trust. Add them here once they exist as
 * real settings.
 *
 * <p>`alternateName` carries the shorter name people actually search for. It is a legitimate
 * second name for the same business, not a keyword stuffed in to catch unrelated traffic.
 */
export default function RestaurantJsonLd({
  restaurant,
  siteUrl,
}: {
  restaurant: RestaurantInfo;
  siteUrl: string;
}) {
  const description =
    plainRichText(restaurant.tagline) ||
    "Protein-rich sprout bowls, salads, rice bowls and detox drinks, delivered fresh.";

  const data = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: plainRichText(restaurant.name) || "MR Green Bowls",
    alternateName: "Green Bowls",
    description,
    url: siteUrl,
    telephone: restaurant.phone || undefined,
    image: `${siteUrl}/icon-512.png`,
    servesCuisine: ["Healthy", "Salads", "High-protein", "Indian"],
    priceRange: "₹₹",
    hasMenu: `${siteUrl}/#menu`,
    // A cloud kitchen delivers; it has no dining room to visit.
    potentialAction: {
      "@type": "OrderAction",
      target: `${siteUrl}/#menu`,
      deliveryMethod: "http://purl.org/goodrelations/v1#DeliveryModeOwnFleet",
    },
  };

  return (
    <script
      type="application/ld+json"
      // The payload is built here from typed values, not injected markup; JSON.stringify
      // escapes the content, and the type is ld+json so a browser never executes it.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
