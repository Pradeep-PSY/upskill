import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Upskill | Learning progress",
  description: "A focused view of learner progress and next steps.",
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
