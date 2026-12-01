import type { Metadata, Viewport } from "next";
import { Public_Sans, Schibsted_Grotesk, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const body = Public_Sans({ subsets: ["latin"], variable: "--font-public" });
const display = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-display" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: "400", variable: "--font-plex" });

const title = "Rulebook";
const description =
  "Rulebook checks case authority against the jurisdiction’s rules for asset freezes, clawbacks and escrow seizures on Stellar Testnet.";

export const metadata: Metadata = {
  title: { default: title, template: "%s · Rulebook" },
  description,
  applicationName: "Rulebook",
  openGraph: { title, description, siteName: "Rulebook", type: "website" },
  twitter: { card: "summary", title, description },
};

export const viewport: Viewport = { colorScheme: "light", themeColor: "#F6F5EF" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
