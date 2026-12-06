import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter, Noto_Sans_Devanagari, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider, NO_FLASH_THEME_SCRIPT } from "@/lib/theme/ThemeProvider";
import { LanguageProvider, NO_FLASH_LOCALE_SCRIPT } from "@/lib/i18n/LanguageProvider";
import { getMedicinesMeta } from "@/lib/medicines";
import { LiveRegionProvider } from "@/components/ui/LiveRegion";
import SkipLink from "@/components/chrome/SkipLink";
import SiteHeader from "@/components/chrome/SiteHeader";
import SiteFooter from "@/components/chrome/SiteFooter";

// Only "latin" is preloaded. The rupee sign (U+20B9) lives in the latin-ext
// face, which next/font still declares (all of Inter's faces are emitted,
// each with its unicode-range), so it downloads only when a ₹ is on screen
// instead of 85 KB at high priority on every first page view.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
// Joins the font stack only under html:lang(hi) (globals.css), and is not
// preloaded, so an English page view never downloads it.
const deva = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "600", "700"],
  variable: "--font-deva",
  display: "swap",
  preload: false,
});
// Headings only (globals.css: .text-display / .text-title* and .font-display).
// Prices and data stay in Inter's tabular figures. Under lang="hi" the heading
// stack falls through to Noto Sans Devanagari for the Devanagari letters.
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-jakarta", display: "swap" });
// The one italic accent word in the home headline (English only; Hindi keeps
// it upright in the sans). Not preloaded: it is a few letters on one page.
const instrument = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  variable: "--font-instrument",
  display: "swap",
  preload: false,
});

// The public site (GitHub Pages). Link previews need absolute image URLs.
const SITE_URL = "https://anshuljain15.github.io/medcost-india/";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { template: "%s · MedCost India", default: "MedCost India — know what care should cost" },
  description:
    "Compare what a hospital, lab or pharmacy charges with public prices across India. Every price is a range with its source and date.",
  // public/og.png (1200x630): the logo, the home headline and the hero illustration.
  openGraph: {
    type: "website",
    siteName: "MedCost India",
    images: [{ url: "og.png", width: 1200, height: 630, alt: "MedCost India — know what care should cost before you pay" }],
  },
  twitter: { card: "summary_large_image", images: ["og.png"] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  // The OS-based defaults (= --canvas in each theme). NO_FLASH_THEME_SCRIPT
  // and ThemeProvider put a theme-color meta for the theme actually shown
  // ahead of these, so an in-app Light/Dark choice also colours the browser bar.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1514" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const medicinesMeta = getMedicinesMeta();
  return (
    // The font variables sit on <html> so --font-stack resolves at :root.
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${deva.variable} ${jakarta.variable} ${instrument.variable}`}>
      <body className="flex min-h-dvh flex-col bg-canvas font-sans text-label antialiased">
        {/* Two tags, never `A + B`: both constants live in "use client"
            modules, so in this server component they are client-reference
            proxies. Passed through untouched, SSR resolves each to its real
            string; concatenated here, they would stringify to the proxies'
            function source and neither script would run. */}
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH_THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH_LOCALE_SCRIPT }} />
        <ThemeProvider>
          <LanguageProvider>
            <LiveRegionProvider>
              <SkipLink />
              {/* Server-side read; only the Jan Aushadhi date and the brand
                  source credit reach the browser (search sheet footnotes). */}
              <SiteHeader
                medicinesDate={medicinesMeta.janAushadhi.snapshotDate}
                medicinesBrands={medicinesMeta.brands}
              />
              <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
                {children}
              </main>
              <SiteFooter />
            </LiveRegionProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
