import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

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
  themeColor: "#020617",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-slate-950 font-sans text-slate-100 antialiased`}>
        {children}
      </body>
    </html>
  );
}
