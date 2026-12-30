import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter_Tight, Noto_Sans_Devanagari } from "next/font/google";
import { LanguageProvider } from "@/components/language";
import { SPEECH_CODES } from "@/lib/language";
import { getTranslate } from "@/server/language";
import "./globals.css";

// latin-ext carries the rupee sign.
const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin", "latin-ext"] });
const devanagari = Noto_Sans_Devanagari({ variable: "--font-devanagari", subsets: ["devanagari"], preload: false });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Khade Khata", template: "%s | Khade Khata" },
  description: "Sales, suppliers and stock for the shop.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#1c2f45", viewportFit: "cover" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { language } = await getTranslate();
  return (
    <html lang={SPEECH_CODES[language]} className={`${interTight.variable} ${geistMono.variable} ${devanagari.variable} antialiased`}>
      <body className="min-h-dvh font-sans"><LanguageProvider language={language}>{children}</LanguageProvider></body>
    </html>
  );
}
