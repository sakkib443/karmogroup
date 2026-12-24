import type { NextConfig } from "next";

/* Mattress page addresses before the client's final name list (21 Dec 2026). Old links, bookmarks and Google
   results go on to the new address for good. */
const OLD_MATTRESS_ADDRESSES: Record<string, string> = {
  "king": "karmo-king-mattress",
  "prestige": "karmo-prestige-mattress",
  "orthopedic": "karmo-orthopedic-mattress",
  "imperial-eurotop": "karmo-imperial-euro-top-mattress",
  "bonnell-spring": "karmo-bonnell-spring-mattress",
  "pillow-top-pocket-spring": "karmo-pillow-top-pocket-spring-mattress",
  "euro-top-pocket-spring": "karmo-euro-top-pocket-spring-mattress",
  "topper": "karmo-mattress-topper",
};

/* Footer and header addresses that never had a page of their own (22 Dec 2026). Temporary redirects, so a real
   page (the showroom list, for one) can take its address back later. */
const PAGES_WITHOUT_A_PAGE: Record<string, string> = {
  "/about/awards": "/about#achievements",
  "/contact/faqs": "/contact#faqs",
  "/contact/bulk-order": "/contact#bulk",
  "/contact/catalogues": "/portfolio",
  "/dealership": "/contact#message",
  "/find-store": "/contact#address",
};

const nextConfig: NextConfig = {
  // The super admin's own address for the panel. The pages live once, under /dashboard/admin;
  // AdminLayout keeps the right address in the bar for each role (access.ts → panelPath).
  async rewrites() {
    return [
      { source: "/dashboard/super-admin", destination: "/dashboard/admin" },
      { source: "/dashboard/super-admin/:path*", destination: "/dashboard/admin/:path*" },
    ];
  },
  // Order insights was taken out on 20 Dec 2026: Analytics and Compare hold everything it had.
  async redirects() {
    return [
      ...["admin", "super-admin"].map((panel) => ({ source: `/dashboard/${panel}/order-insights`, destination: `/dashboard/${panel}/analytics`, permanent: false })),
      ...Object.entries(OLD_MATTRESS_ADDRESSES).map(([from, to]) => ({ source: `/mattress/${from}`, destination: `/mattress/${to}`, permanent: true })),
      // The All Products page was taken out for good (client, 22 Dec 2026).
      { source: "/products", destination: "/", permanent: true },
      ...Object.entries(PAGES_WITHOUT_A_PAGE).map(([source, destination]) => ({ source, destination, permanent: false })),
    ];
  },
  // Files in /public are served with max-age=0 by default, so every repeat
  // visit re-checks each image and video. Let browsers keep them for a week.
  async headers() {
    return [
      {
        source: "/:all*(webp|png|jpg|jpeg|gif|svg|avif|mp4|webm|woff2)",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      // The rule above also caught the build's own font files (/_next/static/media/*.woff2) and cut their
      // life from a year to a week. Their names change whenever their content does, so they keep the year.
      // Only in the built site: in `npm run dev` a script keeps its name while its content changes, so a
      // year-long cache made the browser run old code against a new page (hydration errors, 24 Dec 2026).
      ...(process.env.NODE_ENV === "production"
        ? [{
            source: "/_next/static/:path*",
            headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
          }]
        : [{
            source: "/_next/static/:path*",
            headers: [{ key: "Cache-Control", value: "no-store, must-revalidate" }],
          },
          /* A browser that opened the dev site before 24 Dec 2026 still holds those year-long scripts and
             keeps running them (old menu links, missing sections). Each page in `npm run dev` tells the
             browser to empty its cache for this address, so the old copies go away by themselves. */
          {
            source: "/((?!_next/|api/)[^.]*)", // pages only, not pictures
            headers: [{ key: "Clear-Site-Data", value: '"cache"' }],
          }]),
    ];
  },
  // Emit .next/standalone so the Docker image ships only the server plus the
  // node_modules it actually imports (needed by the Dockerfile / Coolify).
  output: "standalone",
  // React Compiler is disabled: with it on, Suspense-wrapped pages could get
  // stuck on their fallback/loading state (Next 16.1.2 + React 19). Leave off
  // until that interaction is resolved upstream.
  reactCompiler: false,
  // Smaller responses and bundles (client, 23 Nov 2026).
  poweredByHeader: false,
  compress: true,
  experimental: {
    // Pull in only the icons / motion helpers a page uses, not whole packages.
    optimizePackageImports: ["react-icons/fi", "react-icons/fa", "react-icons/bs", "react-icons/lu", "react-icons/tb", "framer-motion"],
  },
  images: {
    // Ready-made sizes: src/lib/imageLoader.ts gives phones the small copies that
    // scripts/make-image-sizes.mjs wrote into public/_sizes, everyone else the
    // original. The server itself never resizes (22 Dec 2026). Why no on-demand
    // optimizer:
    //
    // On the Coolify VPS the /_next/image route re-encodes each image per
    // request with sharp; the box is weak, so even a 77 KB file took ~5 s and
    // 40+ images queued into a 5-6 s load. The sources are already small WebP
    // (converted and capped at 2000px by scripts/optimize-aggressive.mjs), so
    // the optimizer added latency for no real size win. Static files come
    // straight from disk with long cache headers — far faster on a low-powered
    // server. (formats/qualities below are ignored while this is on, kept for
    // when a stronger host makes optimizing worth it.)
    loader: "custom",
    loaderFile: "./src/lib/imageLoader.ts",
    // WebP only — no AVIF.
    //
    // AVIF encoding stalls on the detailed background textures: the mattress
    // damask (`mattress/mosaic/karmo-pattern-texture.jpg`) served back a JPEG
    // in 4ms but never finished an AVIF encode at w=1920, even after 90s. The
    // browser asks for AVIF first, so those textures simply never painted —
    // the section backgrounds looked as though they had been deleted, while
    // the same URL fetched fine with curl.
    //
    // WebP encodes in milliseconds, is supported everywhere the site targets,
    // and costs a few KB against AVIF. Worth it to have the images appear.
    formats: ["image/webp"],
    qualities: [70, 72, 75, 80, 82, 85, 90],
    deviceSizes: [480, 828, 1200, 1920],
    imageSizes: [],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "via.placeholder.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
      // Locally-stored uploads served by the backend (disk-storage mode).
      // Local dev: backend runs on http://localhost:5000.
      {
        protocol: "http",
        hostname: "localhost",
        port: "5000",
      },
      // Production backend on the VPS — disk-storage uploads are served from
      // https://api.healixbd.com/uploads/...
      {
        protocol: "https",
        hostname: "api.healixbd.com",
      },
    ],
  },
};

export default nextConfig;
