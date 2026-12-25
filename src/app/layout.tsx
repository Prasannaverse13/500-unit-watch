import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Noto_Sans_Tamil, Roboto } from "next/font/google";
import "./globals.css";

const sans = Roboto({ variable: "--font-sans", subsets: ["latin"], weight: ["300", "400", "500"] });
const tamil = Noto_Sans_Tamil({ variable: "--font-tamil", subsets: ["tamil"], weight: ["400", "500", "600"] });
const mono = IBM_Plex_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["400", "600"] });

export const metadata: Metadata = {
  title: "500-Unit Watch · Stay under Tamil Nadu's 500-unit line",
  description:
    "Photograph your electricity meter. See the chance you'll cross 500 units this cycle, hear a Tamil voice alert, and get a 3-step plan to stay under. Built with Sarvam AI.",
};

export const viewport: Viewport = { themeColor: "#000000", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${tamil.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
