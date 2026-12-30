"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Camera,
  Check,
  Code2,
  Eraser,
  Eye,
  Heading2,
  Heading3,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Pencil,
  Pilcrow,
  Quote,
  Redo2,
  Sparkles,
  Strikethrough,
  Underline,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { uploadFileToCloudinary } from "@/lib/cloudinary/client-upload";
import {
  escapeHtmlAttr,
  escapeHtmlText,
  formatHtmlPretty,
  isSafeImageUrl,
  isSafeUrl,
  preparePastedContentInBrowser,
  renderArticleContentToHtml,
  sanitizeRichHtmlServer,
  stripHtmlToPlainText,
} from "@/lib/news/rich-content";
import { estimateReadingTimeBn, toBengaliDigits } from "@/lib/utils/bengali";

type EditorViewMode = "visual" | "html" | "preview";

interface RichNewsEditorProps {
  value: string;
  syncKey: string;
  onChange: (html: string) => void;
  previewTitle?: string;
  previewExcerpt?: string;
  previewThumbnailUrl?: string;
  previewThumbnailCaption?: string;
  placeholder?: string;
}

const IMAGE_CREDIT_PRESETS = [
  "সংগৃহীত",
  "ফাইল ছবি",
  "নিজস্ব প্রতিবেদক",
  "প্রতীকী ছবি",
];

const BLOCK_SELECTOR = "p, h2, h3, blockquote, li, div";

function clampNum(val: number, min: number, max: number): number {
  return Number(Math.min(max, Math.max(min, val)).toFixed(2));
}

export function RichNewsEditor({
  value,
  syncKey,
  onChange,
  previewTitle = "",
  previewExcerpt = "",
  previewThumbnailUrl = "",
  previewThumbnailCaption = "",
  placeholder = "সম্পূর্ণ সংবাদ এখানে লিখুন বা ChatGPT / Gemini / Docs থেকে সরাসরি পেস্ট করুন...",
}: RichNewsEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const htmlAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const isComposingRef = useRef(false);
  const latestValueRef = useRef(value);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  const [viewMode, setViewMode] = useState<EditorViewMode>("visual");
  const [isExpanded, setIsExpanded] = useState(false);
  const [htmlDraft, setHtmlDraft] = useState<string>(() =>
    formatHtmlPretty(renderArticleContentToHtml(value))
  );
  const [activePopover, setActivePopover] = useState<"image" | "link" | null>(
    null
  );
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [imgUrlInput, setImgUrlInput] = useState("");
  const [imgCaptionInput, setImgCaptionInput] = useState("");
  const [imgError, setImgError] = useState<string | null>(null);

  const [linkUrlInput, setLinkUrlInput] = useState("");
  const [linkTextInput, setLinkTextInput] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);

  // Spacing controls (1.2 .. 2.4 line-height, 0 .. 1.4em paragraph gap)
  const [lineHeightVal, setLineHeightVal] = useState<number>(1.75);
  const [paraGapVal, setParaGapVal] = useState<number>(0.65);

  const [isEmpty, setIsEmpty] = useState(
    () => stripHtmlToPlainText(value).length === 0 && !/<img\b/i.test(value)
  );

  // Hydrate contentEditable whenever switching article (`syncKey`) OR returning to `visual` mode
  useEffect(() => {
    if (viewMode !== "visual") return;
    const el = editorRef.current;
    if (!el) return;
    const normalized = renderArticleContentToHtml(latestValueRef.current);
    el.innerHTML = normalized;
    setIsEmpty(
      stripHtmlToPlainText(normalized).length === 0 &&
        !/<img\b/i.test(normalized)
    );
    try {
      document.execCommand("defaultParagraphSeparator", false, "p");
    } catch {}
  }, [syncKey, viewMode]);

  // Reset HTML draft when switching articles externally
  useEffect(() => {
    setHtmlDraft(formatHtmlPretty(renderArticleContentToHtml(latestValueRef.current)));
    setViewMode("visual");
    setActivePopover(null);
  }, [syncKey]);

  // Close fullscreen cleanly on Escape
  useEffect(() => {
    if (!isExpanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isExpanded]);

  const showToast = (msg: string) => {
    setPasteNotice(msg);
    window.setTimeout(() => {
      setPasteNotice((cur) => (cur === msg ? null : cur));
    }, 2800);
  };

  const syncFromVisualDom = (): string => {
    const el = editorRef.current;
    if (!el) return latestValueRef.current;
    const clean = sanitizeRichHtmlServer(el.innerHTML);
    latestValueRef.current = clean;
    setIsEmpty(
      stripHtmlToPlainText(clean).length === 0 && !/<img\b/i.test(clean)
    );
    onChange(clean);
    return clean;
  };

  const switchMode = (target: EditorViewMode) => {
    if (target === viewMode) return;
    setActivePopover(null);

    if (viewMode === "visual") {
      saveSelection();
      const clean = syncFromVisualDom();
      setHtmlDraft(formatHtmlPretty(clean));
    } else if (viewMode === "html") {
      const cleaned = renderArticleContentToHtml(htmlDraft);
      latestValueRef.current = cleaned;
      setIsEmpty(
        stripHtmlToPlainText(cleaned).length === 0 && !/<img\b/i.test(cleaned)
      );
      onChange(cleaned);
      if (target === "html") {
        setHtmlDraft(formatHtmlPretty(cleaned));
      }
    } else if (viewMode === "preview") {
      if (target === "html") {
        setHtmlDraft(formatHtmlPretty(renderArticleContentToHtml(latestValueRef.current)));
      }
    }

    setViewMode(target);
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    const el = editorRef.current;
    if (!sel || !el || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (el.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const restoreSelection = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel) return;
    if (
      savedRangeRef.current &&
      el.contains(savedRangeRef.current.commonAncestorContainer)
    ) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    } else {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  };

  const execFormat = (command: string, commandVal?: string) => {
    if (viewMode !== "visual") return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    try {
      document.execCommand(command, false, commandVal);
    } catch {}
    syncFromVisualDom();
  };

  const applyHighlightMark = () => {
    if (viewMode !== "visual") return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      showToast("হাইলাইট করতে প্রথমে যেকোনো লেখা সিলেক্ট করুন");
      return;
    }
    const range = sel.getRangeAt(0);
    if (!el.contains(range.commonAncestorContainer)) return;

    const parentMark =
      range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
        ? (range.commonAncestorContainer as HTMLElement).closest("mark")
        : range.commonAncestorContainer.parentElement?.closest("mark");

    if (parentMark && el.contains(parentMark)) {
      // Unwrap highlight cleanly
      const frag = document.createDocumentFragment();
      while (parentMark.firstChild) {
        frag.appendChild(parentMark.firstChild);
      }
      parentMark.replaceWith(frag);
    } else {
      const text = sel.toString();
      if (!text.trim()) return;
      insertHtmlAtCursor(`<mark>${escapeHtmlText(text)}</mark>`);
      return;
    }
    syncFromVisualDom();
  };

  const insertHtmlAtCursor = (htmlSnippet: string) => {
    if (viewMode !== "visual") return;
    const el = editorRef.current;
    if (!el) return;
    restoreSelection();

    let inserted = false;
    try {
      inserted = document.execCommand("insertHTML", false, htmlSnippet);
    } catch {
      inserted = false;
    }

    if (!inserted) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        const frag = range.createContextualFragment(htmlSnippet);
        const lastNode = frag.lastChild;
        range.insertNode(frag);
        if (lastNode) {
          const nextRange = document.createRange();
          nextRange.setStartAfter(lastNode);
          nextRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(nextRange);
        }
      } else {
        el.innerHTML += htmlSnippet;
      }
    }

    syncFromVisualDom();
  };

  /**
   * Adjusts line-height or paragraph gap (margin-top/bottom) on selected blocks,
   * or across all editorial blocks if nothing specific is highlighted.
   */
  const adjustLineOrParaSpacing = (
    kind: "lineHeight" | "paraGap",
    nextVal: number
  ) => {
    if (viewMode === "preview") {
      switchMode("visual");
      return;
    }

    const clamped =
      kind === "lineHeight"
        ? clampNum(nextVal, 1.15, 2.5)
        : clampNum(nextVal, 0, 1.6);

    if (kind === "lineHeight") setLineHeightVal(clamped);
    else setParaGapVal(clamped);

    const el = editorRef.current;
    if (!el) return;

    // Wrap bare direct text nodes in <p> so spacing styles attach predictably
    Array.from(el.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE && child.textContent?.trim()) {
        const p = document.createElement("p");
        p.textContent = child.textContent;
        child.replaceWith(p);
      }
    });

    const allBlocks = Array.from(el.querySelectorAll<HTMLElement>(BLOCK_SELECTOR));
    let targetBlocks: HTMLElement[] = [];
    let scopedToSelection = false;

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
      const range = sel.getRangeAt(0);
      if (el.contains(range.commonAncestorContainer)) {
        targetBlocks = allBlocks.filter((blk) => {
          try {
            return range.intersectsNode(blk);
          } catch {
            return false;
          }
        });
        scopedToSelection = targetBlocks.length > 0;
      }
    }

    if (targetBlocks.length === 0) {
      targetBlocks = allBlocks;
    }

    for (const blk of targetBlocks) {
      if (kind === "lineHeight") {
        blk.style.lineHeight = String(clamped);
      } else {
        const half = Number((clamped * 0.45).toFixed(2));
        blk.style.marginTop = `${half}em`;
        blk.style.marginBottom = `${clamped}em`;
      }
    }

    syncFromVisualDom();
    const label =
      kind === "lineHeight"
        ? `লাইন-হাইট: ${toBengaliDigits(clamped)}`
        : `লাইন/প্যারা গ্যাপ: ${toBengaliDigits(clamped)}em`;
    showToast(
      `✓ ${scopedToSelection ? "নির্বাচিত অংশে " : "সম্পূর্ণ লেখায় "}${label}`
    );
  };

  const handleTidyBlankGaps = () => {
    const el = editorRef.current;
    if (!el) return;
    const cleaned = sanitizeRichHtmlServer(el.innerHTML)
      .replace(/(?:<br\s*\/?>\s*){2,}/gi, "<br />")
      .replace(/<p(?:\s+style="[^"]*")?>\s*(?:&nbsp;|\u00a0|<br\s*\/?>|\s)*<\/p>/gi, "");
    el.innerHTML = cleaned;
    syncFromVisualDom();
    showToast("✓ বাড়তি ফাঁকা লাইন পরিষ্কার করা হয়েছে");
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const dt = e.clipboardData;
    if (!dt) return;
    isComposingRef.current = false;

    const items = Array.from(dt.items || []);
    const imgItem = items.find((item) => item.type.startsWith("image/"));
    const htmlClip = dt.getData("text/html") ?? "";
    const plainClip = dt.getData("text/plain") ?? "";

    if (imgItem && !plainClip.trim() && !htmlClip.trim()) {
      const file = imgItem.getAsFile();
      if (file) {
        e.preventDefault();
        saveSelection();
        setUploadingImg(true);
        try {
          const { secureUrl } = await uploadFileToCloudinary(file, {
            folder: "news",
          });
          insertHtmlAtCursor(
            `<figure><img src="${escapeHtmlAttr(secureUrl)}" alt="সংবাদ ছবি" /></figure><p><br /></p>`
          );
          showToast("✓ পেস্ট করা ছবি আপলোড ও যুক্ত হয়েছে");
        } catch (err) {
          setImgError(
            err instanceof Error ? err.message : "ছবি আপলোড করা যায়নি।"
          );
          setActivePopover("image");
        } finally {
          setUploadingImg(false);
        }
        return;
      }
    }

    e.preventDefault();
    const cleanedHtml = preparePastedContentInBrowser(htmlClip, plainClip);
    if (!cleanedHtml) return;

    saveSelection();
    insertHtmlAtCursor(cleanedHtml);
    showToast("✓ ChatGPT / Gemini / Docs ফরম্যাটিং ঠিক রেখে পেস্ট সম্পন্ন");
  };

  const handleOpenImagePopover = () => {
    if (viewMode !== "visual") switchMode("visual");
    saveSelection();
    setImgError(null);
    setImgUrlInput("");
    setImgCaptionInput("");
    setActivePopover((prev) => (prev === "image" ? null : "image"));
  };

  const handleOpenLinkPopover = () => {
    if (viewMode !== "visual") switchMode("visual");
    saveSelection();
    const selectedText = window.getSelection()?.toString().trim() ?? "";
    setLinkTextInput(selectedText);
    setLinkUrlInput("");
    setLinkError(null);
    setActivePopover((prev) => (prev === "link" ? null : "link"));
  };

  const handleImageFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgError(null);
    setUploadingImg(true);
    try {
      const { secureUrl, sizeKb } = await uploadFileToCloudinary(file, {
        folder: "news",
      });
      setImgUrlInput(secureUrl);
      showToast(`✓ ছবি অপ্টিমাইজ হয়ে তৈরি (${sizeKb} KB)`);
    } catch (err) {
      setImgError(
        err instanceof Error ? err.message : "ছবি আপলোড করা যায়নি।"
      );
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const handleInsertImageConfirm = () => {
    const url = imgUrlInput.trim();
    if (!isSafeImageUrl(url)) {
      setImgError("অনুগ্রহ করে আগে একটি ছবি আপলোড করুন অথবা সঠিক HTTPS URL দিন।");
      return;
    }
    const caption = imgCaptionInput.trim();
    const safeSrc = escapeHtmlAttr(url);
    const safeAlt = escapeHtmlAttr(caption || "সংবাদের ছবি");
    const html = caption
      ? `<figure><img src="${safeSrc}" alt="${safeAlt}" /><figcaption>${escapeHtmlText(
          caption
        )}</figcaption></figure><p><br /></p>`
      : `<figure><img src="${safeSrc}" alt="${safeAlt}" /></figure><p><br /></p>`;

    insertHtmlAtCursor(html);
    setActivePopover(null);
    setImgUrlInput("");
    setImgCaptionInput("");
  };

  const handleInsertLinkConfirm = () => {
    const url = linkUrlInput.trim();
    if (!isSafeUrl(url, true)) {
      setLinkError("অনুগ্রহ করে https:// বা সঠিক লিংক দিন।");
      return;
    }
    const label = linkTextInput.trim() || url;
    insertHtmlAtCursor(
      `<a href="${escapeHtmlAttr(url)}" target="_blank" rel="noopener noreferrer">${escapeHtmlText(
        label
      )}</a> `
    );
    setActivePopover(null);
    setLinkUrlInput("");
    setLinkTextInput("");
  };

  const handleCleanWholeDocument = () => {
    const el = editorRef.current;
    if (!el) return;
    const normalized = preparePastedContentInBrowser(el.innerHTML, el.innerText);
    el.innerHTML = normalized;
    syncFromVisualDom();
    showToast("✓ ফরম্যাটিং পরিষ্কার ও সুন্দর করা হয়েছে");
  };

  const insertHtmlSnippetInCodeMode = (snippet: string) => {
    const area = htmlAreaRef.current;
    if (!area) {
      const next = `${htmlDraft}\n${snippet}`.trim();
      setHtmlDraft(next);
      latestValueRef.current = next;
      onChange(next);
      return;
    }
    const start = area.selectionStart ?? htmlDraft.length;
    const end = area.selectionEnd ?? htmlDraft.length;
    const next = `${htmlDraft.slice(0, start)}${snippet}${htmlDraft.slice(end)}`;
    setHtmlDraft(next);
    latestValueRef.current = next;
    onChange(next);
    window.requestAnimationFrame(() => {
      area.focus();
      const pos = start + snippet.length;
      area.setSelectionRange(pos, pos);
    });
  };

  const stats = useMemo(() => {
    const activeText = viewMode === "html" ? htmlDraft : value;
    const plain = stripHtmlToPlainText(activeText);
    const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
    const chars = plain.length;
    return {
      words,
      chars,
      readingTime: estimateReadingTimeBn(plain),
    };
  }, [value, htmlDraft, viewMode]);

  const previewHtml = useMemo(() => {
    if (viewMode !== "preview") return "";
    const src = value || htmlDraft;
    return renderArticleContentToHtml(src);
  }, [viewMode, value, htmlDraft]);

  const btnCls =
    "inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg border border-transparent px-1.5 text-slate-700 transition hover:border-[#D7E4DE] hover:bg-white hover:text-[#033F2D] active:scale-95 disabled:opacity-35 sm:h-8 sm:min-w-[30px]";

  const isVisual = viewMode === "visual";

  return (
    <div
      data-testid="rich-news-editor"
      className={
        isExpanded
          ? "fixed inset-2.5 z-[75] flex flex-col overflow-hidden rounded-2xl border-2 border-[#006A4E] bg-white shadow-2xl sm:inset-6"
          : "flex flex-col overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white focus-within:border-[#006A4E] focus-within:ring-2 focus-within:ring-[#006A4E]/15"
      }
    >
      {/* Row 1: Mode Switcher + Spacing Controls + Fullscreen */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3EDE8] bg-[#ECF4F0] px-2.5 py-2">
        {/* 3-Way Smart Mode Switcher: Visual | HTML | Preview */}
        <div
          role="tablist"
          aria-label="সম্পাদনা মোড"
          className="inline-flex items-center rounded-xl bg-white p-0.5 shadow-2xs ring-1 ring-[#D7E4DE]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "visual"}
            data-testid="editor-mode-visual"
            onClick={() => switchMode("visual")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition ${
              viewMode === "visual"
                ? "bg-[#006A4E] text-white shadow-xs"
                : "text-slate-600 hover:text-[#033F2D]"
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>ভিজ্যুয়াল</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "html"}
            data-testid="editor-mode-html"
            onClick={() => switchMode("html")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition ${
              viewMode === "html"
                ? "bg-[#0F2920] text-emerald-100 shadow-xs"
                : "text-slate-600 hover:text-[#033F2D]"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>HTML</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "preview"}
            data-testid="editor-mode-preview"
            onClick={() => switchMode("preview")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition ${
              viewMode === "preview"
                ? "bg-[#C82834] text-white shadow-xs"
                : "text-slate-600 hover:text-[#033F2D]"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>প্রিভিউ</span>
          </button>
        </div>

        {/* Line Spacing & Paragraph Gap Controls + Expand */}
        <div className="flex flex-wrap items-center gap-1.5">
          {isVisual && (
            <>
              {/* Line Height Stepper */}
              <div
                title="এক লাইন থেকে আরেক লাইনের দূরত্ব (Line Height)"
                className="inline-flex items-center rounded-xl bg-white p-0.5 text-[11px] font-bold text-[#033F2D] ring-1 ring-[#D7E4DE]"
              >
                <span className="hidden px-1.5 text-slate-500 sm:inline">
                  লাইন:
                </span>
                <button
                  type="button"
                  data-testid="spacing-lh-dec"
                  title="লাইনের দূরত্ব কমান"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() =>
                    adjustLineOrParaSpacing("lineHeight", lineHeightVal - 0.15)
                  }
                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg hover:bg-emerald-50"
                >
                  -
                </button>
                <span
                  data-testid="spacing-lh-value"
                  className="min-w-[34px] text-center font-mono text-[11px] font-extrabold text-[#006A4E]"
                >
                  {toBengaliDigits(lineHeightVal.toFixed(2))}
                </span>
                <button
                  type="button"
                  data-testid="spacing-lh-inc"
                  title="লাইনের দূরত্ব বাড়ান"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() =>
                    adjustLineOrParaSpacing("lineHeight", lineHeightVal + 0.15)
                  }
                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg hover:bg-emerald-50"
                >
                  +
                </button>
              </div>

              {/* Paragraph Gap Stepper */}
              <div
                title="দুই অনুচ্ছেদ/লাইনের মধ্যবর্তী ফাঁকা স্থান (Paragraph Gap)"
                className="inline-flex items-center rounded-xl bg-white p-0.5 text-[11px] font-bold text-[#033F2D] ring-1 ring-[#D7E4DE]"
              >
                <span className="px-1.5 text-slate-500">গ্যাপ:</span>
                <button
                  type="button"
                  data-testid="spacing-gap-dec"
                  title="লাইন/প্যারা গ্যাপ কমান"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() =>
                    adjustLineOrParaSpacing("paraGap", paraGapVal - 0.2)
                  }
                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg hover:bg-emerald-50"
                >
                  -
                </button>
                <span
                  data-testid="spacing-gap-value"
                  className="min-w-[34px] text-center font-mono text-[11px] font-extrabold text-[#006A4E]"
                >
                  {toBengaliDigits(paraGapVal.toFixed(2))}
                </span>
                <button
                  type="button"
                  data-testid="spacing-gap-inc"
                  title="লাইন/প্যারা গ্যাপ বাড়ান"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() =>
                    adjustLineOrParaSpacing("paraGap", paraGapVal + 0.2)
                  }
                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg hover:bg-emerald-50"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                data-testid="editor-btn-tidy"
                title="অতিরিক্ত ফাঁকা লাইন সরিয়ে পরিচ্ছন্ন করুন"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleTidyBlankGaps}
                className="inline-flex h-7 items-center gap-1 rounded-xl border border-[#D7E4DE] bg-white px-2 text-[11px] font-bold text-[#033F2D] transition hover:bg-emerald-50"
              >
                <Sparkles className="h-3 w-3 text-[#006A4E]" />
                <span className="hidden md:inline">ফাঁকা কমান</span>
              </button>
            </>
          )}

          <button
            type="button"
            data-testid="editor-btn-expand"
            title={isExpanded ? "ছোট স্ক্রিন (Esc)" : "বড় স্ক্রিনে লিখুন"}
            onClick={() => setIsExpanded((v) => !v)}
            className="inline-flex h-7 items-center gap-1 rounded-xl border border-[#D7E4DE] bg-white px-2 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50"
          >
            {isExpanded ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">ছোট করুন</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">বড় স্ক্রিন</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Row 2: Rich Formatting Toolbar (Visual mode) OR HTML Snippet Helpers (HTML mode) */}
      {isVisual && (
        <div className="flex flex-wrap items-center gap-1 border-b border-[#E3EDE8] bg-[#F4F8F6] px-2.5 py-1.5">
          {/* Headings / Paragraph */}
          <div className="flex items-center gap-0.5 rounded-xl bg-white/80 p-0.5 ring-1 ring-[#DCE8E2]">
            <button
              type="button"
              title="সাধারণ অনুচ্ছেদ (Paragraph)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("formatBlock", "p")}
              className={btnCls}
            >
              <Pilcrow className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="বড় শিরোনাম (Heading 2)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("formatBlock", "h2")}
              className={btnCls}
            >
              <Heading2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="উপ-শিরোনাম (Heading 3)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("formatBlock", "h3")}
              className={btnCls}
            >
              <Heading3 className="h-4 w-4" />
            </button>
          </div>

          {/* Inline Styles */}
          <div className="flex items-center gap-0.5 rounded-xl bg-white/80 p-0.5 ring-1 ring-[#DCE8E2]">
            <button
              type="button"
              data-testid="editor-btn-bold"
              title="মোটা লেখা / Bold (Ctrl+B)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("bold")}
              className={btnCls}
            >
              <Bold className="h-4 w-4" />
            </button>
            <button
              type="button"
              data-testid="editor-btn-italic"
              title="বাঁকা লেখা / Italic (Ctrl+I)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("italic")}
              className={btnCls}
            >
              <Italic className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="আন্ডারলাইন / Underline (Ctrl+U)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("underline")}
              className={btnCls}
            >
              <Underline className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="কাটা দাগ (Strikethrough)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("strikeThrough")}
              className={btnCls}
            >
              <Strikethrough className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="গুরুত্বপূর্ণ অংশ হাইলাইট করুন"
              onMouseDown={(e) => e.preventDefault()}
              onClick={applyHighlightMark}
              className={btnCls}
            >
              <Highlighter className="h-4 w-4 text-amber-600" />
            </button>
          </div>

          {/* Lists, Quote & Divider */}
          <div className="flex items-center gap-0.5 rounded-xl bg-white/80 p-0.5 ring-1 ring-[#DCE8E2]">
            <button
              type="button"
              title="বুলেট তালিকা"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("insertUnorderedList")}
              className={btnCls}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="নম্বর তালিকা"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("insertOrderedList")}
              className={btnCls}
            >
              <ListOrdered className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="উদ্ধৃতি (Quote)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("formatBlock", "blockquote")}
              className={btnCls}
            >
              <Quote className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="বিভাজক লাইন (Divider)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insertHtmlAtCursor("<hr /><p><br /></p>")}
              className={btnCls}
            >
              <Minus className="h-4 w-4" />
            </button>
          </div>

          {/* Alignment */}
          <div className="hidden items-center gap-0.5 rounded-xl bg-white/80 p-0.5 ring-1 ring-[#DCE8E2] sm:flex">
            <button
              type="button"
              title="বামে সারিবদ্ধ"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("justifyLeft")}
              className={btnCls}
            >
              <AlignLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="মাঝে সারিবদ্ধ"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("justifyCenter")}
              className={btnCls}
            >
              <AlignCenter className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="ডানে সারিবদ্ধ"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("justifyRight")}
              className={btnCls}
            >
              <AlignRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="সমানভাবে সাজান (Justify)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("justifyFull")}
              className={btnCls}
            >
              <AlignJustify className="h-4 w-4" />
            </button>
          </div>

          {/* Insert Image & Link */}
          <div className="flex items-center gap-1 rounded-xl bg-white/80 p-0.5 ring-1 ring-[#DCE8E2]">
            <button
              type="button"
              data-testid="editor-btn-image"
              title="ভেতরে ছবি যোগ করুন"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleOpenImagePopover}
              className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-bold transition sm:h-8 ${
                activePopover === "image"
                  ? "bg-[#006A4E] text-white"
                  : "text-[#033F2D] hover:bg-emerald-50"
              }`}
            >
              <ImagePlus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>ছবি</span>
            </button>
            <button
              type="button"
              title="লিংক যোগ করুন"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleOpenLinkPopover}
              className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-bold transition sm:h-8 ${
                activePopover === "link"
                  ? "bg-[#006A4E] text-white"
                  : "text-[#033F2D] hover:bg-emerald-50"
              }`}
            >
              <Link2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">লিংক</span>
            </button>
          </div>

          {/* Undo, Redo & Clean */}
          <div className="ml-auto flex items-center gap-0.5 rounded-xl bg-white/80 p-0.5 ring-1 ring-[#DCE8E2]">
            <button
              type="button"
              title="Undo"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("undo")}
              className={btnCls}
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="Redo"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat("redo")}
              className={btnCls}
            >
              <Redo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="অপ্রয়োজনীয় কপি-পেস্ট ফরম্যাট পরিষ্কার"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleCleanWholeDocument}
              className={btnCls}
            >
              <Eraser className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* HTML Source Toolbar */}
      {viewMode === "html" && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-950/15 bg-[#112A22] px-3 py-2 text-xs text-emerald-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-emerald-300">HTML স্নিপেট:</span>
            <button
              type="button"
              onClick={() => insertHtmlSnippetInCodeMode("<p>\n  \n</p>")}
              className="rounded-lg bg-white/10 px-2 py-1 font-mono text-[11px] hover:bg-white/20"
            >
              + &lt;p&gt;
            </button>
            <button
              type="button"
              onClick={() => insertHtmlSnippetInCodeMode("<h2>শিরোনাম</h2>")}
              className="rounded-lg bg-white/10 px-2 py-1 font-mono text-[11px] hover:bg-white/20"
            >
              + &lt;h2&gt;
            </button>
            <button
              type="button"
              onClick={() => insertHtmlSnippetInCodeMode("<strong>বোল্ড</strong>")}
              className="rounded-lg bg-white/10 px-2 py-1 font-mono text-[11px] hover:bg-white/20"
            >
              + &lt;strong&gt;
            </button>
            <button
              type="button"
              onClick={() =>
                insertHtmlSnippetInCodeMode(
                  '<p style="line-height:1.5;margin-bottom:0.4em">\n  \n</p>'
                )
              }
              className="rounded-lg bg-white/10 px-2 py-1 font-mono text-[11px] hover:bg-white/20"
            >
              + স্পেসিং প্যারা
            </button>
          </div>

          <button
            type="button"
            onClick={() => setHtmlDraft(formatHtmlPretty(htmlDraft))}
            className="rounded-lg border border-emerald-400/30 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/30"
          >
            HTML কোড সাজান
          </button>
        </div>
      )}

      {/* Inline Image Insert Panel */}
      {activePopover === "image" && isVisual && (
        <div className="space-y-2.5 border-b border-[#E3EDE8] bg-emerald-50/55 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#033F2D]">
              সংবাদের ভেতরে ছবি যুক্ত করুন
            </span>
            <button
              type="button"
              onClick={() => setActivePopover(null)}
              className="rounded-md p-1 text-slate-500 hover:bg-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <input
              type="url"
              value={imgUrlInput}
              onChange={(e) => setImgUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleInsertImageConfirm();
                }
              }}
              placeholder="ছবির URL পেস্ট করুন অথবা পাশে আপলোড করুন..."
              className="rounded-xl border border-[#D7E4DE] bg-white px-3 py-2 text-xs focus:border-[#006A4E] focus:outline-hidden"
            />
            <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#006A4E] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#004D38]">
              {uploadingImg ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>আপলোড হচ্ছে...</span>
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  <span>ডিভাইস থেকে ছবি</span>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFileSelect}
                disabled={uploadingImg}
                className="sr-only"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-[#033F2D]">
              ছবির শিরোনাম / ক্যাপশন / সূত্র (ঐচ্ছিক)
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                value={imgCaptionInput}
                onChange={(e) => setImgCaptionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleInsertImageConfirm();
                  }
                }}
                placeholder="যেমন: সংগৃহীত, ফাইল ছবি বা ছবির বিবরণ"
                className="flex-1 rounded-xl border border-[#D7E4DE] bg-white px-3 py-2 text-xs focus:border-[#006A4E] focus:outline-hidden"
              />
              <button
                type="button"
                onClick={handleInsertImageConfirm}
                disabled={uploadingImg}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#033F2D] px-4 py-2 text-xs font-bold text-white hover:bg-[#05513A] disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                <span>কার্সারে ছবি বসান</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10.5px] font-semibold text-slate-500">
                দ্রুত সূত্র:
              </span>
              {IMAGE_CREDIT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setImgCaptionInput(preset)}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
                    imgCaptionInput.trim() === preset
                      ? "border-[#006A4E] bg-[#006A4E] text-white"
                      : "border-[#D7E4DE] bg-white text-[#033F2D] hover:bg-emerald-50"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {imgError && (
            <p className="text-xs font-semibold text-[#C82834]">{imgError}</p>
          )}
        </div>
      )}

      {/* Inline Link Insert Panel */}
      {activePopover === "link" && isVisual && (
        <div className="space-y-2 border-b border-[#E3EDE8] bg-emerald-50/55 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#033F2D]">
              সংবাদের ভেতরে লিংক যুক্ত করুন
            </span>
            <button
              type="button"
              onClick={() => setActivePopover(null)}
              className="rounded-md p-1 text-slate-500 hover:bg-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input
              type="text"
              value={linkTextInput}
              onChange={(e) => setLinkTextInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleInsertLinkConfirm();
                }
              }}
              placeholder="প্রদর্শিত লেখা"
              className="rounded-xl border border-[#D7E4DE] bg-white px-3 py-2 text-xs focus:border-[#006A4E] focus:outline-hidden"
            />
            <input
              type="url"
              value={linkUrlInput}
              onChange={(e) => setLinkUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleInsertLinkConfirm();
                }
              }}
              placeholder="https://ncpbakalia.site/..."
              className="rounded-xl border border-[#D7E4DE] bg-white px-3 py-2 text-xs focus:border-[#006A4E] focus:outline-hidden"
            />
            <button
              type="button"
              onClick={handleInsertLinkConfirm}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#033F2D] px-4 py-2 text-xs font-bold text-white hover:bg-[#05513A]"
            >
              <Check className="h-3.5 w-3.5" />
              <span>যুক্ত করুন</span>
            </button>
          </div>

          {linkError && (
            <p className="text-xs font-semibold text-[#C82834]">{linkError}</p>
          )}
        </div>
      )}

      {/* Feedback Banner */}
      {(pasteNotice || uploadingImg) && (
        <div className="flex items-center gap-2 border-b border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-900">
          {uploadingImg ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#006A4E]" />
              <span>ছবি Cloudinary-তে অপ্টিমাইজ ও আপলোড হচ্ছে...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 text-[#006A4E]" />
              <span>{pasteNotice}</span>
            </>
          )}
        </div>
      )}

      {/* MAIN SURFACE: Visual | HTML | Preview */}
      {viewMode === "preview" && (
        <div
          data-testid="rich-news-preview"
          className={`${
            isExpanded ? "flex-1" : "min-h-[340px] max-h-[600px]"
          } overflow-y-auto bg-white px-4 py-5 sm:px-6`}
        >
          {(previewTitle.trim() ||
            previewThumbnailUrl.trim() ||
            previewExcerpt.trim()) && (
            <div className="mb-5 space-y-3 border-b border-slate-200 pb-4">
              {previewTitle.trim() && (
                <h2 className="text-xl font-extrabold leading-snug text-[#0D1B16] sm:text-2xl">
                  {previewTitle}
                </h2>
              )}
              {previewThumbnailUrl.trim() && isSafeImageUrl(previewThumbnailUrl) && (
                <figure className="space-y-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewThumbnailUrl}
                    alt={previewThumbnailCaption.trim() || previewTitle || "প্রচ্ছদ ছবি"}
                    className="max-h-72 w-full rounded-2xl border border-[#DBE7E1] object-cover"
                  />
                  {previewThumbnailCaption.trim() && (
                    <figcaption className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      <Camera className="h-3.5 w-3.5 shrink-0 text-[#006A4E]" />
                      <span>{previewThumbnailCaption.trim()}</span>
                    </figcaption>
                  )}
                </figure>
              )}
              {previewExcerpt.trim() && (
                <p className="rounded-r-xl border-l-4 border-[#006A4E] bg-[#F4F8F6] px-3.5 py-2 text-sm font-medium text-slate-700">
                  {previewExcerpt}
                </p>
              )}
            </div>
          )}

          {stripHtmlToPlainText(previewHtml).length === 0 &&
          !/<img\b/i.test(previewHtml) ? (
            <p className="text-sm text-slate-400">
              এখনও বিস্তারিত সংবাদ লেখা হয়নি। &ldquo;ভিজ্যুয়াল&rdquo; বা &ldquo;HTML&rdquo; ট্যাবে লিখুন।
            </p>
          ) : (
            <div
              className="ncp-article-content"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
          )}
        </div>
      )}

      {viewMode === "html" && (
        <textarea
          ref={htmlAreaRef}
          data-testid="rich-news-html-input"
          value={htmlDraft}
          onChange={(e) => {
            const next = e.target.value;
            setHtmlDraft(next);
            latestValueRef.current = next;
            onChange(next);
          }}
          placeholder="<p>এখানে সরাসরি HTML লিখুন অথবা পেস্ট করুন...</p>"
          spellCheck={false}
          className={`${
            isExpanded ? "flex-1" : "min-h-[340px] max-h-[600px]"
          } w-full resize-y bg-[#0B1C16] p-4 font-mono text-xs leading-relaxed text-emerald-100 placeholder:text-emerald-200/40 focus:outline-hidden sm:text-[13px]`}
        />
      )}

      {viewMode === "visual" && (
        <div className="relative flex-1">
          {isEmpty && (
            <div className="pointer-events-none absolute left-4 top-3.5 right-4 text-sm text-slate-400">
              {placeholder}
            </div>
          )}
          <div
            ref={editorRef}
            data-testid="rich-news-editable"
            contentEditable
            suppressContentEditableWarning
            onCompositionStart={() => {
              isComposingRef.current = true;
            }}
            onCompositionEnd={() => {
              isComposingRef.current = false;
              syncFromVisualDom();
            }}
            onInput={() => {
              if (!isComposingRef.current) {
                syncFromVisualDom();
              }
            }}
            onBlur={() => saveSelection()}
            onKeyUp={() => saveSelection()}
            onMouseUp={() => saveSelection()}
            onPaste={(e) => void handlePaste(e)}
            className={`ncp-article-content ${
              isExpanded ? "h-full" : "min-h-[340px] max-h-[600px]"
            } overflow-y-auto px-4 py-3.5 focus:outline-hidden sm:px-5`}
          />
        </div>
      )}

      {/* Bottom Smart Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E3EDE8] bg-[#F9FCFA] px-3.5 py-2 text-[11px] text-slate-600">
        <span>
          Enter = নতুন প্যারা • Shift+Enter = পরের লাইন • ChatGPT / Gemini / Docs পেস্ট সাপোর্টেড
        </span>
        <span className="font-semibold text-[#033F2D] tabular-nums">
          শব্দ: {toBengaliDigits(stats.words)} • অক্ষর: {toBengaliDigits(stats.chars)} • {stats.readingTime}
        </span>
      </div>
    </div>
  );
}
