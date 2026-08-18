import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://botsea.pixel-optimus.workers.dev"),
  title: "Botsea — The NFT Marketplace for BOT Chain",
  description: "Discover, collect and trade NFTs on BOT Chain.",
  openGraph: {
    title: "Botsea — The NFT Marketplace for BOT Chain",
    description: "Discover, collect and trade NFTs on BOT Chain.",
    images: [{ url: "/og.png", width: 1536, height: 1024, alt: "Botsea NFT marketplace on BOT Chain" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Botsea — The NFT Marketplace for BOT Chain",
    description: "Discover, collect and trade NFTs on BOT Chain.",
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        {children}
      </body>
    </html>
  );
}
