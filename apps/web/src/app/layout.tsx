import "@fontsource-variable/plus-jakarta-sans";
import { BRAND_MANIFEST, getThemeBootScript } from "@papacambridge/theme";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { PublicFooter } from "@/components/footer/public-footer";
import { PublicHeader } from "@/components/header/public-header";
import { AppProviders } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${BRAND_MANIFEST.name} — Multi-Board Past Papers, Study Resources & Courses`,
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
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: getThemeBootScript(),
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col bg-bg text-text antialiased">
        <AppProviders>
          <PublicHeader />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <PublicFooter />
        </AppProviders>
      </body>
    </html>
  );
}
