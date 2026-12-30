import type { Metadata, Viewport } from "next";
import { Anek_Latin } from "next/font/google";
import "./globals.css";

const anek = Anek_Latin({ variable: "--font-anek", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "Khade Khata", template: "%s | Khade Khata" },
  description: "Sales, suppliers and stock for the shop.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#f7f6f3", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${anek.variable} antialiased`}>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
