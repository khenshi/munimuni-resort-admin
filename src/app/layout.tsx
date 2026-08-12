import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Muni-Muni · Beach Resort PMS",
  description:
    "Property management dashboard for Muni-Muni Beach Resort, Samal Island",
  robots: { index: false, follow: false },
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
