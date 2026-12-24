import { SITE_NAME, SITE_URL, SITE_DESCRIPTION } from "@/config/site";

/**
 * JSON-LD builders for the whole site. Render the result with <JsonLd data={...} />.
 * Only facts that are visible on the page go in: no invented ratings, and never a price of 0.
 */

const CONTEXT = "https://schema.org";
const ORG_ID = `${SITE_URL}/#organization`;

export const absoluteUrl = (path = "/") =>
  /^https?:/.test(path) ? path : `${SITE_URL}${path === "/" ? "" : encodeURI(path)}`;

/** The return policy on /refund: 7 days from delivery, for damaged, defective or wrong items. */
const RETURN_POLICY = {
  "@type": "MerchantReturnPolicy",
  applicableCountry: "BD",
  returnPolicyCategory: `${CONTEXT}/MerchantReturnFiniteReturnWindow`,
  merchantReturnDays: 7,
  returnMethod: `${CONTEXT}/ReturnByMail`,
  merchantReturnLink: absoluteUrl("/refund"),
};

/**
 * Delivery anywhere in Bangladesh (facts from getShippingFacts in lib/shippingFacts.server.ts).
 * Google takes regions only for the US, Australia and Japan, so inside and outside Dhaka are one
 * Bangladesh entry: the rate runs from the inside-Dhaka charge up to the outside-Dhaka charge.
 */
const shippingDetails = (shipping) => {
  if (!shipping) return undefined;
  const low = Math.min(shipping.insideDhaka, shipping.outsideDhaka);
  const high = Math.max(shipping.insideDhaka, shipping.outsideDhaka);
  return {
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", currency: "BDT", ...(low === high ? { value: high } : { minValue: low, maxValue: high }) },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "BD" },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
      transitTime: { "@type": "QuantitativeValue", minValue: shipping.minDays, maxValue: shipping.maxDays, unitCode: "DAY" },
    },
  };
};

const DAYS = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const to24 = (t) => {
  const m = String(t).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (!m) return null;
  const h = (Number(m[1]) % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0);
  return `${String(h).padStart(2, "0")}:${m[2] || "00"}`;
};
/** Contact-page hours rows ({ day: "Sunday – Thursday", time: "9:00 AM – 6:00 PM" }) as schema opening hours; unreadable rows are left out. */
const openingHours = (rows = []) =>
  rows.flatMap(({ day = "", time = "" }) => {
    const [from, to = from] = String(day).split(/\s*[–-]\s*/).map((d) => DAYS.find((n) => n.toLowerCase() === d.trim().toLowerCase()));
    const [opens, closes] = String(time).split(/\s*[–-]\s*/).map(to24);
    if (!from || !to || !opens || !closes) return [];
    const a = DAYS.indexOf(from);
    const n = (DAYS.indexOf(to) - a + 7) % 7;
    return [{ "@type": "OpeningHoursSpecification", dayOfWeek: Array.from({ length: n + 1 }, (_, k) => DAYS[(a + k) % 7]), opens, closes }];
  });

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
  hasMerchantReturnPolicy: RETURN_POLICY,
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
export const productSchema = ({ name, description, images, sku, path, price, brand = SITE_NAME, category, shipping }) => ({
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
      hasMerchantReturnPolicy: RETURN_POLICY,
      ...(shipping && { shippingDetails: shippingDetails(shipping) }),
    },
  }),
});

/**
 * The head office as a place people can visit (Contact page), from the same contact details the
 * page shows (Admin → Site content → Contact), so the two never disagree. Showrooms join when their list arrives.
 * contact: { address, phone, email, hours: [{ day, time }] }
 */
export const headOfficeSchema = ({ address, phone, email, hours } = {}) => {
  const postal = String(address || "").match(/Dhaka[-\s]?(\d{4})/);
  const opening = openingHours(hours);
  return {
    "@context": CONTEXT,
    "@type": "LocalBusiness",
    "@id": `${SITE_URL}/#head-office`,
    name: "Karmo Group Head Office",
    parentOrganization: { "@id": ORG_ID },
    url: absoluteUrl("/contact"),
    image: absoluteUrl("/brand/logo-group-2026.png"),
    ...(phone && { telephone: phone }),
    ...(email && { email }),
    ...(address && {
      address: {
        "@type": "PostalAddress",
        streetAddress: String(address).replace(/,?\s*Dhaka[-\s]?\d{4}.*$/i, "").trim(),
        addressLocality: "Dhaka",
        ...(postal && { postalCode: postal[1] }),
        addressCountry: "BD",
      },
    }),
    ...(opening.length && { openingHoursSpecification: opening }),
  };
};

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

/** One blog post. post: { title, description, src, date, path, lang } — written and published by Karmo Group. */
export const blogPostSchema = ({ title, description, src, date, path, lang = "bn" }) => ({
  "@context": CONTEXT,
  "@type": "BlogPosting",
  headline: title,
  description,
  image: [absoluteUrl(src)],
  datePublished: date,
  dateModified: date,
  inLanguage: lang,
  mainEntityOfPage: absoluteUrl(path),
  author: { "@type": "Organization", "@id": ORG_ID, name: SITE_NAME, url: SITE_URL },
  publisher: { "@id": ORG_ID },
});
