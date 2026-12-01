import type { Metadata } from "next";
import "./globals.css";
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
      <body>{children}</body>
    </html>
  );
}
