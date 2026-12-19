/**
 * The site's production address (owner, 19 Dec 2026: "https://papacambridge.com/"). The root layout's
 * `metadataBase` resolves canonical and Open Graph addresses against it, and the sitemap lists
 * absolute addresses on it. Every page stays `noindex` until launch approval (root layout).
 */
export const SITE_URL = new URL("https://papacambridge.com");
