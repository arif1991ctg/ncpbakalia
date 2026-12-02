export function getCloudinaryConfig() {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() ?? "";
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim() ?? "";
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() ?? "";

  const isPlaceholder =
    !cloudName ||
    !apiKey ||
    !apiSecret ||
    cloudName.includes("your-cloud-name") ||
    apiKey.includes("your-cloudinary");

  return {
    cloudName,
    apiKey,
    apiSecret,
    isConfigured: Boolean(cloudName && apiKey && apiSecret && !isPlaceholder),
  };
}
