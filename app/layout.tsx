import type { Metadata, Viewport } from "next";
import { Geist_Mono, Manrope } from "next/font/google";

import { Providers } from "@/components/providers";
import { SITE, siteUrl } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme/script";

import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
  // Metric-matched fallback reduces layout shift while Manrope loads.
  adjustFontFallback: true,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: SITE.title, template: "%s · CyclePulse" },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: ["London", "cycle hire", "bike availability", "docking stations", "TfL open data", "cycling"],
  openGraph: {
    type: "website",
    siteName: SITE.name,
    title: SITE.title,
    description: SITE.description,
    locale: "en_GB",
  },
  twitter: { card: "summary_large_image", title: SITE.title, description: SITE.description },
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F8F5" },
    { media: "(prefers-color-scheme: dark)", color: "#0D1210" },
  ],
  colorScheme: "light dark",
  width: "device-width",
  initialScale: 1,
  // Lets the layout extend under the iPhone notch / home indicator; safe areas are padded in CSS.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script sets class/style on <html> before hydration, hence suppressHydrationWarning.
    <html lang="en-GB" className={`${manrope.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-100 focus:rounded-md focus:bg-forest focus:px-3 focus:py-2 focus:text-on-accent"
        >
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
