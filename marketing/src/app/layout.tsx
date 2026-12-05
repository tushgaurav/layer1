import type { Metadata, Viewport } from "next";
import { Archivo, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { THEME_SCRIPT } from "@/components/docs/theme";

// Archivo carries the display type, pushed to its widest setting (wdth 125) so the
// hero reads like the label on a machine. Geist is the face the Layer1 screen itself
// uses, so the body copy and the screenshots speak with one voice.
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

// Geist Mono, as on the Layer1 screen's live readings: commands and config in the docs.
const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Layer1 Touch UI: a modern touchscreen interface for OctoPrint",
  description:
    "Layer1 turns a Raspberry Pi and touchscreen into a modern control panel for your 3D printer. Monitor prints, control your printer and browse files from a clean, touch-friendly interface, powered by OctoPrint.",
};

export const viewport: Viewport = {
  themeColor: "#8695a6",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: THEME_SCRIPT may set data-theme on <html> before React loads
    <html lang="en" className={`${archivo.variable} ${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        {/* The docs' light/dark choice, applied before paint so the page doesn't flash */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
