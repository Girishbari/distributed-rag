import type { Metadata } from "next";
import { Source_Serif_4 } from "next/font/google";
import "./globals.css";

const textSerif = Source_Serif_4({
  variable: "--font-text",
  subsets: ["latin"],
  axes: ["opsz"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "distributed-rag",
  description: "Ask questions about your own documents and see the page and quote behind every answer.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={textSerif.variable}>
      <body>{children}</body>
    </html>
  );
}
