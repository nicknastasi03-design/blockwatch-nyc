import type { Metadata, Viewport } from "next";
import { DM_Sans, JetBrains_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import NycNowBar from "@/components/NycNowBar";

const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"] });
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

const SITE_URL = "https://www.checkmyblock.me";
const TITLE = "CheckMyBlock — Check any NYC block before you sign a lease";
const DESCRIPTION =
  "Search any NYC address to see nearby construction permits, sidewalk sheds, 311 noise complaints, landlord violations and liquor licenses — straight from official city data.";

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
  themeColor: "#f7f5f0",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body
        className={`${dmSans.variable} ${newsreader.variable} ${jetbrainsMono.variable} min-h-screen antialiased`}
      >
        <NycNowBar current="blockwatch" />
        {children}
      </body>
    </html>
  );
}
