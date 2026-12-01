import type { Metadata } from "next";
import "./globals.css";
import { WalletProvider } from "./wallet";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.RULEBOOK_PUBLIC_ORIGIN ?? "http://localhost:3000"),
  title: "Rulebook · Regulatory operations",
  description:
    "Case evidence, filing deadlines and regulatory notices on Stellar testnet.",
  icons: { icon: "/brand/mark.svg" },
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
