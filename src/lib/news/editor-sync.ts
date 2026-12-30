/**
 * Cross-tab synchronization helpers for the dedicated News Editor tab workflow.
 * Same-origin `/admin/news/...` tabs intentionally retain `window.opener`
 * so submitting an article can reliably close the editor tab and return focus
 * to the admin news list tab on both desktop and mobile browsers.
 */

export const NEWS_TAB_SYNC_CHANNEL = "ncp_admin_news_sync";
export const NEWS_TAB_SYNC_PING_KEY = "ncp_admin_news_sync_ping_v1";

export interface NewsTabSyncMessage {
  type: "news_saved";
  message: string;
  timestamp: number;
}

export function notifyPreviousTabNewsSaved(message: string): void {
  const payload: NewsTabSyncMessage = {
    type: "news_saved",
    message,
    timestamp: Date.now(),
  };

  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(NEWS_TAB_SYNC_CHANNEL);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // Ignore unsupported BroadcastChannel environments
  }

  try {
    window.localStorage.setItem(
      NEWS_TAB_SYNC_PING_KEY,
      JSON.stringify(payload)
    );
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function openSameOriginEditorTab(path: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const opened = window.open(path, "_blank");
    if (opened) {
      opened.focus();
      return true;
    }
  } catch {
    // Fallback below if popup blocked
  }
  return false;
}
