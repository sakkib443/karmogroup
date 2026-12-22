import type { Metadata } from "next";
import "./brand-fonts.css";
import "./globals.css";
import { ReduxProvider } from "@/redux";
import { FloatingContactAfterLoad } from "@/components/shared/AfterLoad";
import { ThemeProvider } from "@/components/shared/ThemeProvider";
import { brandCssVariables } from "@/config/brand";
import { rootMetadata } from "@/config/site";

export const metadata: Metadata = rootMetadata;

import { Toaster } from 'react-hot-toast';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        {/* Brand palette — generated from the single BRAND_PRIMARY constant in
            src/config/brand.ts and inlined server-side, so every
            var(--color-primary) resolves on the first paint (no colour flash). */}
        <style id="brand-palette" dangerouslySetInnerHTML={{ __html: brandCssVariables() }} />
        {/* The brand typefaces are served from our own site: brand-fonts.css, made from
            src/config/brand.ts by scripts/fetch-brand-fonts.mjs. */}
        {/* Explicit favicon links so production never falls back to a missing
            / missing-from-git icon. metadata.icons also points here; the query
            string busts CDN / browser caches after each deploy. */}
        <link rel="icon" href="/favicon.png?v=5" type="image/png" sizes="512x512" />
        <link rel="shortcut icon" href="/favicon.ico?v=5" type="image/x-icon" />
        <link rel="apple-touch-icon" href="/favicon.png?v=5" />
      </head>
      {/* Browser extensions (e.g. ColorZilla's cz-shortcut-listen) add attributes to <body>
          before React loads; ignore those so they don't raise a hydration warning. */}
      <body suppressHydrationWarning>
        <ReduxProvider>
          <ThemeProvider>
            {/* Header is fixed and 112px tall at z-10000. Toasts sit just
                under it, above that layer, so a message is never covered. */}
            <Toaster
              position="top-center"
              reverseOrder={false}
              containerStyle={{ top: 128, zIndex: 10050 }}
            />
            {children}
            <FloatingContactAfterLoad />
          </ThemeProvider>
        </ReduxProvider>
      </body>
    </html>
  );
}
