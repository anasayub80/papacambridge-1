import "@fontsource-variable/plus-jakarta-sans";
import latinFont from "@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2";
import { BRAND_MANIFEST, getThemeBootScript } from "@papacambridge/theme";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { PublicFooter } from "@/components/footer/public-footer";
import { PublicHeader } from "@/components/header/public-header";
import { AppProviders } from "@/components/providers";
import { RevealObserver } from "@/components/reveal-observer";
import { SiteChrome, SiteMain } from "@/components/site-chrome";
import { SITE_URL } from "@/lib/site-url";
import "./globals.css";

export const metadata: Metadata = {
  // Canonical and Open Graph addresses resolve against the production domain (owner, 19 Dec 2026).
  metadataBase: SITE_URL,
  title: {
    default: `${BRAND_MANIFEST.name}: past papers, study resources and courses`,
    template: `%s · ${BRAND_MANIFEST.name}`,
  },
  description: BRAND_MANIFEST.tagline,
  // Synthetic-fixture prototype: keep every route out of search indexes until launch approval.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // data-scroll-behavior: Next.js switches the CSS smooth scroll off while it changes route, so a new
    // page opens at the top instead of visibly sliding up from the previous scroll position.
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* The Latin subset of Plus Jakarta Sans, used on every page, requested with the HTML rather
            than after the stylesheet, so it is usually ready for the first paint (QA-11). Same file and
            URL as the stylesheet's @font-face; other subsets still load only when a page needs them.
            A <link> here, not ReactDOM.preload: Next sent that only in the client payload. */}
        <link rel="preload" href={latinFont} as="font" type="font/woff2" crossOrigin="anonymous" />
        {/* The theme, applied before the first paint. */}
        <script
          dangerouslySetInnerHTML={{
            __html: getThemeBootScript(),
          }}
        />
      </head>
      <body>
        <AppProviders>
          <SiteChrome>
            <PublicHeader />
          </SiteChrome>
          <SiteMain>{children}</SiteMain>
          <SiteChrome>
            <PublicFooter />
          </SiteChrome>
          <RevealObserver />
        </AppProviders>
      </body>
    </html>
  );
}
