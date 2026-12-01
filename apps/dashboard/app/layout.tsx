import type { Metadata } from "next";
import "./globals.css";
import { WalletProvider } from "./wallet";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.RULEBOOK_PUBLIC_ORIGIN ?? "http://localhost:3000"),
  title: { default: "Rulebook · Regulatory operations", template: "%s · Rulebook" },
  description:
    "Case evidence, filing deadlines and regulatory notices on Stellar testnet.",
  icons: { icon: "/brand/mark.svg" },
  openGraph: {
    type: "website",
    siteName: "Rulebook",
    title: "Rulebook · Regulatory operations",
    description:
      "Case evidence, filing deadlines and regulatory notices on Stellar testnet.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Rulebook · Regulatory operations",
    description:
      "Case evidence, filing deadlines and regulatory notices on Stellar testnet.",
  },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><WalletProvider>{children}</WalletProvider></body>
    </html>
  );
}
