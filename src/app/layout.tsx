import type { Metadata } from "next";
import {
  JetBrains_Mono,
  Noto_Sans_Devanagari,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { AcademyProvider } from "@/context/AcademyContext";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const notoDevanagari = Noto_Sans_Devanagari({
  variable: "--font-noto-devanagari",
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["500", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "भाषासेतु — हिंदी से अंग्रेज़ी और जर्मन सीखें",
    template: "%s | भाषासेतु",
  },
  description:
    "हिंदी से अंग्रेज़ी और जर्मन सीखने की आसान और शांत अकादमी — देवनागरी उच्चारण, तुलनात्मक व्याकरण, फ्लैशकार्ड और अभ्यास के साथ।",
  keywords: [
    "हिंदी से अंग्रेज़ी सीखें",
    "हिंदी से जर्मन सीखें",
    "देवनागरी उच्चारण",
    "CEFR A1 A2 B1 B2",
    "भाषासेतु",
  ],
  openGraph: {
    title: "भाषासेतु — हिंदी से अंग्रेज़ी और जर्मन सीखें",
    description:
      "हिंदी माध्यम से एक साथ अंग्रेज़ी और जर्मन सीखें — देवनागरी उच्चारण और आसान व्याकरण के साथ।",
    type: "website",
    locale: "hi_IN",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="hi"
      className={`${plusJakarta.variable} ${notoDevanagari.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#FAF9FC] text-[#1a1625] font-sans">
        <AcademyProvider>
          <AppShell>{children}</AppShell>
        </AcademyProvider>
      </body>
    </html>
  );
}
