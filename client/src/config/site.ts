import type { Metadata } from "next";

/** Public site URL — set NEXT_PUBLIC_SITE_URL in production (Coolify/Vercel). */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://www.karmogroup.com";

export const SITE_NAME = "Karmo Group";

export const SITE_TITLE =
  "Karmo Group — Foam, HomeTex, Mattress and Chemicals since 1965";

export const SITE_DESCRIPTION =
  "Bangladesh's leading home brand. Foam, bedding, mattresses and industrial chemicals, manufactured in Bangladesh since 1965.";

export const SITE_KEYWORDS = [
  "karmo",
  "karmo group",
  "foam",
  "mattress",
  "hometex",
  "bedding",
  "chemicals",
  "bangladesh",
  "1965",
  "karmo foam",
  "karmo mattress",
];

/** Link-preview picture (1200×630 JPG — social apps read JPG everywhere). */
export const OG_IMAGE = "/og-image.jpg";

export const OG_IMAGE_ALT =
  "A Karmo family on a sofa — foam, mattress and HomeTex made in Bangladesh since 1965";

/** Root metadata wired into `src/app/layout.tsx`. */
export const rootMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  applicationName: SITE_NAME,
  /* No canonical here: every page without its own inherited "/", which told Google the division pages
     were copies of the homepage (found 17 Dec 2026). Each page sets its own through pageMetadata. */
  icons: {
    icon: [
      { url: "/favicon.png?v=5", type: "image/png", sizes: "512x512" },
      { url: "/favicon.ico?v=5", type: "image/x-icon", sizes: "48x48" },
    ],
    apple: "/favicon.png?v=5",
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "en_US",
    url: SITE_URL,
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: OG_IMAGE_ALT,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
  robots: { index: true, follow: true },
};

/**
 * Per-page metadata — merges title/description/path into the Karmo OG defaults.
 * A title that already names Karmo Group is used as it is; any other gets "| Karmo Group" added.
 * `image` + `imageAlt` set the picture shown when the link is shared.
 */
export function pageMetadata({
  title,
  description = SITE_DESCRIPTION,
  path = "/",
  image,
  imageAlt,
  exact = false,
}: {
  title: string;
  description?: string;
  path?: string;
  image?: string;
  imageAlt?: string;
  /** The title as it is written, without the shop's name after it (the admin's home page title). */
  exact?: boolean;
}): Metadata {
  const url = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
  const fullTitle = exact || title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
  const images = image ? [{ url: image, alt: imageAlt || title }] : rootMetadata.openGraph?.images;
  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "en_US",
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [image || OG_IMAGE],
    },
  };
}
