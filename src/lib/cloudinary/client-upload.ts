export type UploadFolder = "news" | "members" | "gallery" | "hero" | "notices" | "profiles" | "issues" | "treasury";

export interface CloudinaryUploadResult {
  secureUrl: string;
  sizeKb: number;
}

const PORTRAIT_TARGET_W = 800;
const PORTRAIT_TARGET_H = 840;

async function decodeDrawableImage(
  file: File
): Promise<{
  width: number;
  height: number;
  draw: (
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dw: number,
    dh: number
  ) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, sx, sy, sw, sh, dw, dh) =>
          ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, dw, dh),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const imageUrl = URL.createObjectURL(file);
  const el = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("ছবি লোড করা যায়নি"));
    img.src = imageUrl;
  });

  return {
    width: el.naturalWidth || el.width,
    height: el.naturalHeight || el.height,
    draw: (ctx, sx, sy, sw, sh, dw, dh) =>
      ctx.drawImage(el, sx, sy, sw, sh, 0, 0, dw, dh),
    cleanup: () => URL.revokeObjectURL(imageUrl),
  };
}

export async function prepareImageBlob(
  file: File,
  normalizePortrait: boolean
): Promise<{ blob: Blob; filename: string }> {
  const compressibleTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!compressibleTypes.includes(file.type)) {
    return { blob: file, filename: file.name };
  }

  if (!normalizePortrait && file.size <= 180 * 1024) {
    return { blob: file, filename: file.name };
  }

  const decoded = await decodeDrawableImage(file);
  try {
    const srcW = decoded.width;
    const srcH = decoded.height;
    let sx = 0;
    const sy = 0;
    let sw = srcW;
    let sh = srcH;
    let targetW = srcW;
    let targetH = srcH;

    if (normalizePortrait) {
      targetW = PORTRAIT_TARGET_W;
      targetH = PORTRAIT_TARGET_H;
      const targetRatio = PORTRAIT_TARGET_W / PORTRAIT_TARGET_H;
      const srcRatio = srcW / srcH;
      if (srcRatio < targetRatio) {
        // Taller than 4:4.2 — keep full width and top-align to avoid cutting head
        sw = srcW;
        sh = Math.round(srcW / targetRatio);
        sx = 0;
      } else {
        // Wider than 4:4.2 — keep full height and center horizontally
        sh = srcH;
        sw = Math.round(srcH * targetRatio);
        sx = Math.max(0, Math.round((srcW - sw) / 2));
      }
    } else {
      const maxWidth = 1600;
      const scale = srcW > maxWidth ? maxWidth / srcW : 1;
      targetW = Math.round(srcW * scale);
      targetH = Math.round(srcH * scale);
    }

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { blob: file, filename: file.name };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    decoded.draw(ctx, sx, sy, sw, sh, targetW, targetH);

    const compressed = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", normalizePortrait ? 0.9 : 0.82)
    );

    if (compressed && (normalizePortrait || compressed.size < file.size)) {
      const base = file.name.replace(/\.[^.]+$/, "");
      return { blob: compressed, filename: `${base}.webp` };
    }

    return { blob: file, filename: file.name };
  } finally {
    decoded.cleanup();
  }
}

export async function uploadFileToCloudinary(
  file: File,
  options: {
    folder: UploadFolder;
    normalizePortrait?: boolean;
  }
): Promise<CloudinaryUploadResult> {
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("ফাইলের সাইজ সর্বোচ্চ ১০ মেগাবাইট হতে পারবে।");
  }

  const { blob, filename } = await prepareImageBlob(
    file,
    Boolean(options.normalizePortrait)
  );

  const signRes = await fetch("/api/cloudinary/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder: options.folder }),
  });

  const signData = (await signRes.json()) as {
    signature?: string;
    timestamp?: number;
    folder?: string;
    cloudName?: string;
    apiKey?: string;
    error?: string;
  };

  if (
    !signRes.ok ||
    !signData.signature ||
    !signData.cloudName ||
    !signData.apiKey
  ) {
    throw new Error(signData.error || "Cloudinary স্বাক্ষর তৈরি করা যায়নি।");
  }

  const formData = new FormData();
  formData.append("file", blob, filename);
  formData.append("api_key", signData.apiKey);
  formData.append("timestamp", String(signData.timestamp));
  formData.append("signature", signData.signature);
  if (signData.folder) {
    formData.append("folder", signData.folder);
  }

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${signData.cloudName}/auto/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const uploadJson = (await uploadRes.json()) as {
    secure_url?: string;
    error?: { message?: string };
  };

  if (!uploadRes.ok || !uploadJson.secure_url) {
    throw new Error(
      uploadJson.error?.message || "Cloudinary-তে ফাইল আপলোড ব্যর্থ হয়েছে।"
    );
  }

  return {
    secureUrl: uploadJson.secure_url,
    sizeKb: Math.max(1, Math.round(blob.size / 1024)),
  };
}
