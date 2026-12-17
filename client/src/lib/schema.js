import { SITE_NAME, SITE_URL, SITE_DESCRIPTION } from "@/config/site";

/**
 * JSON-LD builders for the whole site. Render the result with <JsonLd data={...} />.
 * Only facts that are visible on the page go in: no invented ratings, and never a price of 0.
 */

const CONTEXT = "https://schema.org";
const ORG_ID = `${SITE_URL}/#organization`;

export const absoluteUrl = (path = "/") =>
  /^https?:/.test(path) ? path : `${SITE_URL}${path === "/" ? "" : encodeURI(path)}`;

export const organizationSchema = () => ({
  "@context": CONTEXT,
  "@type": "Organization",
  "@id": ORG_ID,
  name: SITE_NAME,
  alternateName: "Karmo Group of Industries",
  url: SITE_URL,
  logo: absoluteUrl("/brand/logo-group-2026.png"),
  description: SITE_DESCRIPTION,
  foundingDate: "1965",
  email: "info@karmogroup.com",
  contactPoint: {
    "@type": "ContactPoint",
    telephone: "+8801713483284",
    contactType: "customer service",
    areaServed: "BD",
    availableLanguage: ["English", "Bengali"],
  },
});

export const websiteSchema = () => ({
  "@context": CONTEXT,
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: SITE_URL,
  publisher: { "@id": ORG_ID },
});

/** trail: [["Foam", "/foam"], ["Karmo 4G", "/foam/combo-4g"]]. Home is added in front. */
export const breadcrumbSchema = (trail) => ({
  "@context": CONTEXT,
  "@type": "BreadcrumbList",
  itemListElement: [["Home", "/"], ...trail].map(([name, path], i) => ({
    "@type": "ListItem",
    position: i + 1,
    name,
    item: absoluteUrl(path),
  })),
});

/** A product with its own page. Leave `price` out when there is no public price: the offer is then omitted. */
export const productSchema = ({ name, description, images, sku, path, price, brand = SITE_NAME, category }) => ({
  "@context": CONTEXT,
  "@type": "Product",
  name,
  description,
  image: images.filter(Boolean).map(absoluteUrl),
  ...(sku && { sku }),
  ...(category && { category }),
  brand: { "@type": "Brand", name: brand },
  url: absoluteUrl(path),
  ...(Number(price) > 0 && {
    offers: {
      "@type": "Offer",
      url: absoluteUrl(path),
      priceCurrency: "BDT",
      price: Number(price),
      availability: `${CONTEXT}/InStock`,
      itemCondition: `${CONTEXT}/NewCondition`,
      seller: { "@id": ORG_ID },
    },
  }),
});

/** items: [{ name, path, image }] — what the page lists. */
export const collectionSchema = ({ name, description, path, items }) => ({
  "@context": CONTEXT,
  "@type": "CollectionPage",
  name,
  description,
  url: absoluteUrl(path),
  isPartOf: { "@id": `${SITE_URL}/#website` },
  mainEntity: {
    "@type": "ItemList",
    numberOfItems: items.length,
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      ...(item.path && { url: absoluteUrl(item.path) }),
      ...(item.image && { image: absoluteUrl(item.image) }),
    })),
  },
});

/** faqs: [{ q, a }] — only questions the visitor can read on the same page. */
export const faqSchema = (faqs) => ({
  "@context": CONTEXT,
  "@type": "FAQPage",
  mainEntity: faqs.map(({ q, a }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
});
