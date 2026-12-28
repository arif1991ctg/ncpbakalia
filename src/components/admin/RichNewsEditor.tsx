"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Eraser,
  Eye,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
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
  isSafeImageUrl,
  isSafeUrl,
  preparePastedContentInBrowser,
  renderArticleContentToHtml,
  sanitizeRichHtmlServer,
  stripHtmlToPlainText,
} from "@/lib/news/rich-content";
import { estimateReadingTimeBn, toBengaliDigits } from "@/lib/utils/bengali";

interface RichNewsEditorProps {
  value: string;
  syncKey: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export function RichNewsEditor({
  value,
  syncKey,
  onChange,
  placeholder = "সম্পূর্ণ সংবাদ এখানে লিখুন বা ChatGPT / Gemini / Docs থেকে সরাসরি পেস্ট করুন...",
}: RichNewsEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const isComposingRef = useRef(false);

  const [previewMode, setPreviewMode] = useState(false);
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

  const [isEmpty, setIsEmpty] = useState(
    () =>
      stripHtmlToPlainText(value).length === 0 && !/<img\b/i.test(value)
  );

  // Sync initial / external article switches cleanly without breaking cursor
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const normalized = renderArticleContentToHtml(value);
    el.innerHTML = normalized;
    setIsEmpty(
      stripHtmlToPlainText(normalized).length === 0 &&
        !/<img\b/i.test(normalized)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncKey]);

  const showToast = (msg: string) => {
    setPasteNotice(msg);
    window.setTimeout(() => {
      setPasteNotice((cur) => (cur === msg ? null : cur));
    }, 3000);
  };

  const syncToParent = () => {
    const el = editorRef.current;
    if (!el) return;
    const clean = sanitizeRichHtmlServer(el.innerHTML);
    setIsEmpty(
      stripHtmlToPlainText(clean).length === 0 && !/<img\b/i.test(clean)
    );
    onChange(clean);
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
    if (savedRangeRef.current && el.contains(savedRangeRef.current.commonAncestorContainer)) {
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
    if (previewMode) return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    try {
      document.execCommand(command, false, commandVal);
    } catch {}
    syncToParent();
  };

  const insertHtmlAtCursor = (htmlSnippet: string) => {
    if (previewMode) setPreviewMode(false);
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

    syncToParent();
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const dt = e.clipboardData;
    if (!dt) return;

    // 1. Direct clipboard image/screenshot upload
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

    // 2. Smart HTML / ChatGPT / Gemini / Google Docs paste normalization
    e.preventDefault();
    const cleanedHtml = preparePastedContentInBrowser(htmlClip, plainClip);
    if (!cleanedHtml) return;

    saveSelection();
    insertHtmlAtCursor(cleanedHtml);
    showToast("✓ ফরম্যাটিং ঠিক রেখে স্মার্ট পেস্ট সম্পন্ন");
  };

  const handleOpenImagePopover = () => {
    if (previewMode) setPreviewMode(false);
    saveSelection();
    setImgError(null);
    setImgUrlInput("");
    setImgCaptionInput("");
    setActivePopover((prev) => (prev === "image" ? null : "image"));
  };

  const handleOpenLinkPopover = () => {
    if (previewMode) setPreviewMode(false);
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
    syncToParent();
    showToast("✓ ফরম্যাটিং পরিষ্কার ও সুন্দর করা হয়েছে");
  };

  const stats = useMemo(() => {
    const plain = stripHtmlToPlainText(value);
    const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
    return {
      words,
      readingTime: estimateReadingTimeBn(plain),
    };
  }, [value]);

  const previewHtml = useMemo(
    () => (previewMode ? renderArticleContentToHtml(value) : ""),
    [previewMode, value]
  );

  const btnCls =
    "inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg border border-transparent px-1.5 text-slate-700 transition hover:border-[#D7E4DE] hover:bg-white hover:text-[#033F2D] active:scale-95 disabled:opacity-40";

  return (
    <div
      data-testid="rich-news-editor"
      className="overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white focus-within:border-[#006A4E] focus-within:ring-2 focus-within:ring-[#006A4E]/15"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[#E3EDE8] bg-[#F4F8F6] px-2.5 py-2">
        {/* Headings / Paragraph */}
        <div className="flex items-center gap-0.5 rounded-xl bg-white/75 p-0.5 ring-1 ring-[#DCE8E2]">
          <button
            type="button"
            title="সাধারণ অনুচ্ছেদ (Paragraph)"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("formatBlock", "p")}
            className={btnCls}
          >
            <Pilcrow className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="বড় শিরোনাম (Heading 2)"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("formatBlock", "h2")}
            className={btnCls}
          >
            <Heading2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="উপ-শিরোনাম (Heading 3)"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("formatBlock", "h3")}
            className={btnCls}
          >
            <Heading3 className="h-4 w-4" />
          </button>
        </div>

        {/* Inline Styles */}
        <div className="flex items-center gap-0.5 rounded-xl bg-white/75 p-0.5 ring-1 ring-[#DCE8E2]">
          <button
            type="button"
            data-testid="editor-btn-bold"
            title="মোটা লেখা / Bold (Ctrl+B)"
            disabled={previewMode}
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
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("italic")}
            className={btnCls}
          >
            <Italic className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="আন্ডারলাইন / Underline (Ctrl+U)"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("underline")}
            className={btnCls}
          >
            <Underline className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="কাটা দাগ (Strikethrough)"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("strikeThrough")}
            className={btnCls}
          >
            <Strikethrough className="h-4 w-4" />
          </button>
        </div>

        {/* Lists, Quote & Divider */}
        <div className="flex items-center gap-0.5 rounded-xl bg-white/75 p-0.5 ring-1 ring-[#DCE8E2]">
          <button
            type="button"
            title="বুলেট তালিকা (Bullet List)"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("insertUnorderedList")}
            className={btnCls}
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="নম্বর তালিকা (Numbered List)"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("insertOrderedList")}
            className={btnCls}
          >
            <ListOrdered className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="উদ্ধৃতি (Blockquote)"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("formatBlock", "blockquote")}
            className={btnCls}
          >
            <Quote className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="অনুভূমিক রেখা (Divider)"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insertHtmlAtCursor("<hr /><p><br /></p>")}
            className={btnCls}
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>

        {/* Alignment */}
        <div className="hidden items-center gap-0.5 rounded-xl bg-white/75 p-0.5 ring-1 ring-[#DCE8E2] sm:flex">
          <button
            type="button"
            title="বামে সারিবদ্ধ"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("justifyLeft")}
            className={btnCls}
          >
            <AlignLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="মাঝে সারিবদ্ধ"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("justifyCenter")}
            className={btnCls}
          >
            <AlignCenter className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="ডানে সারিবদ্ধ"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("justifyRight")}
            className={btnCls}
          >
            <AlignRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="উভয় পাশে সমান"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("justifyFull")}
            className={btnCls}
          >
            <AlignJustify className="h-4 w-4" />
          </button>
        </div>

        {/* Insert Image & Link */}
        <div className="flex items-center gap-1 rounded-xl bg-white/75 p-0.5 ring-1 ring-[#DCE8E2]">
          <button
            type="button"
            data-testid="editor-btn-image"
            title="ভেতরে ছবি যোগ করুন"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleOpenImagePopover}
            className={`inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold transition ${
              activePopover === "image"
                ? "bg-[#006A4E] text-white"
                : "text-[#033F2D] hover:bg-emerald-50"
            }`}
          >
            <ImagePlus className="h-4 w-4" />
            <span>ছবি</span>
          </button>
          <button
            type="button"
            title="লিংক যোগ করুন"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleOpenLinkPopover}
            className={`inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold transition ${
              activePopover === "link"
                ? "bg-[#006A4E] text-white"
                : "text-[#033F2D] hover:bg-emerald-50"
            }`}
          >
            <Link2 className="h-4 w-4" />
            <span className="hidden sm:inline">লিংক</span>
          </button>
        </div>

        {/* Undo, Redo, Smart Clean, Preview Toggle */}
        <div className="ml-auto flex items-center gap-0.5 rounded-xl bg-white/75 p-0.5 ring-1 ring-[#DCE8E2]">
          <button
            type="button"
            title="Undo"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("undo")}
            className={btnCls}
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Redo"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat("redo")}
            className={btnCls}
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="কপি-পেস্ট ফরম্যাট পরিষ্কার করুন"
            disabled={previewMode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleCleanWholeDocument}
            className={btnCls}
          >
            <Eraser className="h-4 w-4" />
          </button>
          <button
            type="button"
            data-testid="editor-btn-preview"
            title={previewMode ? "সম্পাদনায় ফিরে যান" : "পাঠক প্রিভিউ দেখুন"}
            onClick={() => {
              if (!previewMode) saveSelection();
              setActivePopover(null);
              setPreviewMode((p) => !p);
            }}
            className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition ${
              previewMode
                ? "bg-[#033F2D] text-white"
                : "text-[#033F2D] hover:bg-emerald-50"
            }`}
          >
            {previewMode ? (
              <>
                <Pencil className="h-3.5 w-3.5" />
                <span>লিখুন</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                <span>প্রিভিউ</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Inline Image Insert Panel */}
      {activePopover === "image" && (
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

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={imgCaptionInput}
              onChange={(e) => setImgCaptionInput(e.target.value)}
              placeholder="ছবির ক্যাপশন / বিবরণ (ঐচ্ছিক)"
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

          {imgError && (
            <p className="text-xs font-semibold text-[#C82834]">{imgError}</p>
          )}
        </div>
      )}

      {/* Inline Link Insert Panel */}
      {activePopover === "link" && (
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
              placeholder="প্রদর্শিত লেখা (যেমন: বিস্তারিত দেখুন)"
              className="rounded-xl border border-[#D7E4DE] bg-white px-3 py-2 text-xs focus:border-[#006A4E] focus:outline-hidden"
            />
            <input
              type="url"
              value={linkUrlInput}
              onChange={(e) => setLinkUrlInput(e.target.value)}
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

      {/* Paste / Upload Feedback Strip */}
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

      {/* Editable Surface or Live Reader Preview */}
      {previewMode ? (
        <div
          data-testid="rich-news-preview"
          className="min-h-[290px] max-h-[460px] overflow-y-auto bg-white px-4 py-4 sm:px-5"
        >
          {isEmpty ? (
            <p className="text-sm text-slate-400">
              এখনও কোনো সংবাদ লেখা হয়নি।
            </p>
          ) : (
            <div
              className="ncp-article-content"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
          )}
        </div>
      ) : (
        <div className="relative">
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
              syncToParent();
            }}
            onInput={() => {
              if (!isComposingRef.current) {
                syncToParent();
              }
            }}
            onBlur={() => saveSelection()}
            onKeyUp={() => saveSelection()}
            onMouseUp={() => saveSelection()}
            onPaste={(e) => void handlePaste(e)}
            className="ncp-article-content min-h-[290px] max-h-[460px] overflow-y-auto px-4 py-3.5 focus:outline-hidden sm:px-5"
          />
        </div>
      )}

      {/* Bottom Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E3EDE8] bg-[#F9FCFA] px-3.5 py-2 text-[11px] text-slate-600">
        <span>
          ChatGPT, Gemini ও Google Docs থেকে কপি-পেস্ট করলে ফরম্যাট অটুট থাকবে।
        </span>
        <span className="font-semibold text-[#033F2D] tabular-nums">
          শব্দ: {toBengaliDigits(stats.words)} • {stats.readingTime}
        </span>
      </div>
    </div>
  );
}
