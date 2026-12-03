import RaystraCommandPalette from "@/components/RaystraCommandPalette";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import RaystraAssistant from "@/components/RaystraAssistant";
import RaystraThemeToggle from "@/components/RaystraThemeToggle";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "RAYSTRA | Intelligence & Technology",
  description: "RAYSTRA connects intelligent commerce, game creation and a conversational AI experience.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-raystra-theme="cream"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body>
        {children}
        <RaystraThemeToggle />
        <RaystraAssistant />
              <RaystraCommandPalette />
      </body>
    </html>
  );
}