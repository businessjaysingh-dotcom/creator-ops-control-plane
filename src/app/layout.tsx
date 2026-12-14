import type { Metadata, Viewport } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import { description, metadataBase } from "@/components/landing/metadata";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#0B0D10",
  viewportFit: "cover",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase,
  applicationName: "Cadence Ops",
  title: { default: "Cadence Ops", template: "%s | Cadence Ops" },
  description,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#FFFFFF] text-[#0F172A] antialiased selection:bg-[#1D4ED8]/15 selection:text-[#1D4ED8]">
        {children}
      </body>
    </html>
  );
}
