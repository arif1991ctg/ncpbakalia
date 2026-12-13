import type { Metadata } from "next";
import {
  Hind_Siliguri,
  Noto_Sans_Bengali,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";

const hindSiliguri = Hind_Siliguri({
  variable: "--font-hind-siliguri",
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const notoSansBengali = Noto_Sans_Bengali({
  variable: "--font-noto-bengali",
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.URL ||
      "https://ncpbakalia.netlify.app"
  ),
  title: {
    default:
      "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি | চট্টগ্রাম মহানগর",
    template: "%s | এনসিপি বাকলিয়া থানা কমিটি",
  },
  description:
    "জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর, বাংলাদেশের অফিসিয়াল ওয়েবসাইট। সর্বশেষ রাজনৈতিক সংবাদ, সাংগঠনিক কর্মসূচি, নোটিশ বোর্ড ও নেতৃত্ব পরিচিতি।",
  keywords: [
    "National Citizen Party",
    "NCP Bangladesh",
    "NCP Bakalia",
    "জাতীয় নাগরিক পার্টি",
    "এনসিপি বাকলিয়া থানা",
    "চট্টগ্রাম মহানগর",
  ],
  openGraph: {
    type: "website",
    locale: "bn_BD",
    siteName: "এনসিপি বাকলিয়া থানা কমিটি",
    title: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
    description:
      "বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর — সংবাদ, কর্মসূচি, নোটিশ ও সাংগঠনিক কার্যক্রম।",
    images: [
      {
        url: "/images/ncp-logo.png",
        width: 440,
        height: 440,
        alt: "জাতীয় নাগরিক পার্টি (এনসিপি) লোগো",
      },
    ],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="bn"
      className={`${hindSiliguri.variable} ${notoSansBengali.variable} ${plusJakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-white text-[#111C18]">
        {children}
      </body>
    </html>
  );
}
