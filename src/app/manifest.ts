import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION_DEFAULT, SITE_NAME_BN } from "@/lib/seo/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
    short_name: SITE_NAME_BN,
    description: SITE_DESCRIPTION_DEFAULT,
    start_url: "/?ref=app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#05513A",
    lang: "bn",
    categories: ["news", "social", "government"],
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
    shortcuts: [
      {
        name: "Join NCP",
        short_name: "সদস্য হোন",
        url: "/join",
        icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }],
      },
      {
        name: "জরুরি সেবা ও হেল্পলাইন",
        short_name: "জরুরি সেবা",
        url: "/emergency",
        icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }],
      },
      {
        name: "স্মার্ট QR কার্ড যাচাই",
        short_name: "QR যাচাই",
        url: "/verify",
        icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }],
      },
      {
        name: "নোটিশ বোর্ড",
        short_name: "নোটিশ",
        url: "/notices",
        icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }],
      },
    ],
  };
}
