export function isPdfAttachment(url: string | null | undefined): boolean {
  if (!url) return false;
  const clean = url.split("?")[0]?.toLowerCase() ?? "";
  return clean.endsWith(".pdf") || clean.includes("/raw/upload/");
}

export function getAttachmentExtension(url: string): string {
  const clean = url.split("?")[0]?.toLowerCase() ?? "";
  const match = clean.match(/\.([a-z0-9]{2,5})$/);
  if (match?.[1]) return match[1];
  return isPdfAttachment(url) ? "pdf" : "jpg";
}

export function getAttachmentDownloadUrl(url: string): string {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    if (
      parsed.hostname === "res.cloudinary.com" &&
      !parsed.pathname.includes("/fl_attachment")
    ) {
      if (parsed.pathname.includes("/image/upload/")) {
        parsed.pathname = parsed.pathname.replace(
          "/image/upload/",
          "/image/upload/fl_attachment/"
        );
        return parsed.toString();
      }
      if (parsed.pathname.includes("/raw/upload/")) {
        parsed.pathname = parsed.pathname.replace(
          "/raw/upload/",
          "/raw/upload/fl_attachment/"
        );
        return parsed.toString();
      }
    }
  } catch {
    return url;
  }
  return url;
}

export function buildNoticeDownloadFilename(
  notice: { title?: string | null; notice_number?: string | null },
  url: string
): string {
  const ext = getAttachmentExtension(url);
  const rawBase = notice.notice_number || notice.title || "ncp-bakalia-notice";
  const safeBase = rawBase
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${safeBase || "ncp-bakalia-notice"}.${ext}`;
}

export async function triggerAttachmentDownload(
  url: string,
  filename: string
): Promise<void> {
  const downloadUrl = getAttachmentDownloadUrl(url);
  try {
    const response = await fetch(downloadUrl, { mode: "cors" });
    if (!response.ok) {
      throw new Error("Download failed");
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  } catch {
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = filename;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
}
