import "@fontsource-variable/plus-jakarta-sans";
import { BRAND_MANIFEST, getThemeBootScript } from "@papacambridge/theme";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { PublicFooter } from "@/components/footer/public-footer";
import { PublicHeader } from "@/components/header/public-header";
import { AppProviders } from "@/components/providers";
import { RevealObserver } from "@/components/reveal-observer";
import { SiteChrome, SiteMain } from "@/components/site-chrome";
import { SIDEBAR_BOOT_SCRIPT } from "@/lib/learner-paths";
import "./globals.css";

export const metadata: Metadata = {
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
        {/* Theme, then the learner sidebar's collapsed preference: both are applied before the first paint. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `${getThemeBootScript()};${SIDEBAR_BOOT_SCRIPT}`,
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
