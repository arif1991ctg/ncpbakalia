import type { Metadata } from "next";
import {
  Noto_Sans_Bengali,
  Plus_Jakarta_Sans,
} from "next/font/google";
import {
  buildOgImageUrl,
  getSiteUrl,
  SITE_DESCRIPTION_DEFAULT,
  SITE_NAME_BN,
  SITE_TITLE_DEFAULT,
} from "@/lib/seo/site";
import "./globals.css";

const notoSansBengali = Noto_Sans_Bengali({
  variable: "--font-noto-bengali",
  subsets: ["bengali"],
  weight: ["400", "600", "700"],
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
  preload: false,
});

const siteUrl = getSiteUrl();
const defaultOgImage = buildOgImageUrl();
const googleVerification =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() || undefined;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: SITE_TITLE_DEFAULT,
    template: `%s | ${SITE_NAME_BN}`,
  },
  description: SITE_DESCRIPTION_DEFAULT,
  keywords: [
    "National Citizen Party",
    "NCP Bangladesh",
    "NCP Bakalia",
    "জাতীয় নাগরিক পার্টি",
    "এনসিপি বাকলিয়া থানা",
    "চট্টগ্রাম মহানগর",
  ],
  ...(googleVerification
    ? { verification: { google: googleVerification } }
    : {}),
  openGraph: {
    type: "website",
    locale: "bn_BD",
    siteName: SITE_NAME_BN,
    url: siteUrl,
    title: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
    description:
      "বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর — সংবাদ, কর্মসূচি, নোটিশ ও সাংগঠনিক কার্যক্রম।",
    images: [
      {
        url: defaultOgImage,
        secureUrl: defaultOgImage,
        width: 1200,
        height: 630,
        alt: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
    description:
      "বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর — সংবাদ, কর্মসূচি, নোটিশ ও সাংগঠনিক কার্যক্রম।",
    images: [defaultOgImage],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="bn"
      className={`${notoSansBengali.variable} ${plusJakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-white font-sans text-[#111C18]">
        {children}
      </body>
    </html>
  );
}
