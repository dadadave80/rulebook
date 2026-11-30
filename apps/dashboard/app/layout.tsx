import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rulebook · Compliance desk",
  description: "Review Stellar testnet cases, draft regulator notices and escrow trades.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
