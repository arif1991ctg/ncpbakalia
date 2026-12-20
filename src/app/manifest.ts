import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION_DEFAULT, SITE_NAME_BN } from "@/lib/seo/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "জাতীয় নাগরিক পার্টি (এনসিপি) — বাকলিয়া থানা কমিটি",
    short_name: SITE_NAME_BN,
    description: SITE_DESCRIPTION_DEFAULT,
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#05513A",
    lang: "bn",
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
