import type { Metadata, Viewport } from "next";
import { Outfit, Work_Sans } from "next/font/google";

import { LOGO_SRC } from "@/lib/brand";

import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const workSans = Work_Sans({
  variable: "--font-work-sans",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: {
    default: "ProductionTracker",
    template: "%s · ProductionTracker",
  },
  description:
    "Garment production monitoring — hourly and shift output, targets, performance and profit/loss across production, checking, ironing and packing.",
  icons: { icon: LOGO_SRC, apple: LOGO_SRC },
};

export const viewport: Viewport = {
  themeColor: "#305669",
  width: "device-width",
  initialScale: 1,
  // Zoom stays enabled on purpose - disabling it fails WCAG 1.4.4.
  maximumScale: 5,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${workSans.variable} h-full antialiased`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
