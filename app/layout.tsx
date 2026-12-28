import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Outfit } from "next/font/google";
import "./globals.css";
import "./nycnow.css";
import NycNowBar from "@/components/NycNowBar";
import { SITE } from "@/lib/seo";

const body = Plus_Jakarta_Sans({ variable: "--font-body", subsets: ["latin"] });
const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["600"],
});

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
  themeColor: "#e9e9e7",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className="scroll-smooth">
      <body
        className={`${body.variable} ${outfit.variable} min-h-screen antialiased`}
      >
        <NycNowBar current="blockwatch" />
        {children}
      </body>
    </html>
  );
}
