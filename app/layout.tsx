import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import "./nycnow.css";
import NycNowBar from "@/components/NycNowBar";
import { SITE } from "@/lib/seo";

const body = Archivo({ variable: "--font-body", subsets: ["latin"], axes: ["wdth"] });

const SITE_URL = SITE.url;
const TITLE = SITE.title;
const DESCRIPTION = SITE.description;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: "%s | CheckMyBlock" },
  description: DESCRIPTION,
  applicationName: "CheckMyBlock",
  keywords: ["NYC apartment", "lease check", "construction permits", "311 noise", "HPD violations", "Brooklyn"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "CheckMyBlock",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export const viewport: Viewport = {
  themeColor: "#94d4ff",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className="scroll-smooth">
      <head>
        <link rel="stylesheet" href="/blockwatch/motion.css?v=2" />
        {/* plain script, not next/script: the page-to-page move starts before first paint */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/blockwatch/motion.js?v=8" />
        <script src="/blockwatch/share.js?v=3" defer />
      </head>
      <body
        data-cat="neighborhood"
        className={`${body.variable} min-h-screen antialiased`}
      >
        <NycNowBar current="blockwatch" />
        {children}
      </body>
    </html>
  );
}
