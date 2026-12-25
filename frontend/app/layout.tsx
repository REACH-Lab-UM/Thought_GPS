import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Psychosocial Goal Progress",
  description: "Goal-oriented reflection prototype",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
