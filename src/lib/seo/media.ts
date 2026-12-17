import { getHeroSettings } from "@/lib/data/public-queries";
import { DEFAULT_OG_IMAGE_PATH } from "@/lib/seo/site";

/**
 * Picks the currently active hero banner image from Firestore (cached) so shared links
 * show the real active site banner instead of only the square logo.
 */
export async function getActiveHeroOgImage(): Promise<string> {
  try {
    const res = await getHeroSettings();
    const hero = res.data;
    if (hero?.background_image_url?.trim()) {
      return hero.background_image_url.trim();
    }
    const firstSlide = hero?.slider_images?.find((u) => u?.trim());
    if (firstSlide) {
      return firstSlide.trim();
    }
  } catch {
    // Fallback to static landscape banner
  }
  return DEFAULT_OG_IMAGE_PATH;
}
