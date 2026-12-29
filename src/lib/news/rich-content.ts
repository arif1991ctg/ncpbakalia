/**
 * Rich news editorial content utilities:
 * - XSS-safe HTML sanitization (pure JS/TS for Server Actions & SSR)
 * - Smart paste normalizer (Browser DOMParser for ChatGPT, Gemini, Google Docs, Word)
 * - ChatGPT/Gemini Markdown -> clean semantic HTML converter
 * - Backward-compatible renderer for legacy plain-text news articles
 */

const BLOCK_TAGS = new Set([
  "p",
  "div",
  "h2",
  "h3",
  "blockquote",
  "ul",
  "ol",
  "li",
  "hr",
  "figure",
  "figcaption",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "pre",
]);

const INLINE_TAGS = new Set([
  "strong",
  "em",
  "u",
  "del",
  "s",
  "mark",
  "a",
  "code",
  "br",
  "img",
]);

const STRIP_COMPLETELY_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "canvas",
  "noscript",
  "template",
  "form",
  "input",
  "button",
  "select",
  "textarea",
  "meta",
  "link",
  "title",
]);

const NAMED_ENTITY_MAP: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&ndash;": "–",
  "&mdash;": "—",
  "&rsquo;": "’",
  "&lsquo;": "‘",
  "&rdquo;": "”",
  "&ldquo;": "“",
};

export function decodeBasicHtmlEntities(input: string): string {
  return input
    .replace(/&(nbsp|amp|lt|gt|quot|apos|ndash|mdash|rsquo|lsquo|rdquo|ldquo);|&#(\d+);/gi, (m, name, code) => {
      if (code) {
        const n = Number(code);
        return Number.isFinite(n) ? String.fromCodePoint(n) : m;
      }
      return NAMED_ENTITY_MAP[m.toLowerCase()] ?? m;
    });
}

export function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeHtmlAttr(value: string): string {
  return escapeHtmlText(value).replace(/`/g, "&#96;");
}

export function isSafeUrl(raw: string, allowRelative = true): boolean {
  const cleaned = decodeBasicHtmlEntities(raw).trim();
  if (!cleaned) return false;
  if (/[\u0000-\u001F\u007F]/.test(cleaned)) return false;
  if (allowRelative && (cleaned.startsWith("/") || cleaned.startsWith("#"))) {
    return !cleaned.startsWith("//");
  }
  return /^(https?:|mailto:|tel:)/i.test(cleaned);
}

export function isSafeImageUrl(raw: string): boolean {
  const cleaned = decodeBasicHtmlEntities(raw).trim();
  if (!cleaned || /[\u0000-\u001F\u007F]/.test(cleaned)) return false;
  if (cleaned.startsWith("/") && !cleaned.startsWith("//")) return true;
  return /^https?:\/\//i.test(cleaned);
}

export function isRichHtmlContent(content: string): boolean {
  return /<(p|div|h[1-6]|ul|ol|li|blockquote|figure|img|strong|em|b|i|u|del|s|mark|br|hr|table|a)\b[^>]*>/i.test(
    content
  );
}

export function stripHtmlToPlainText(content: string): string {
  if (!content) return "";
  const withBreaks = content
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h[1-6]|li|blockquote|tr|figure|figcaption|div)>/gi, "\n")
    .replace(/<hr\s*\/?>/gi, "\n");
  const stripped = withBreaks.replace(/<[^>]+>/g, " ");
  return decodeBasicHtmlEntities(stripped)
    .replace(/[ \t\r\f\v]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function parseAttrValue(attrText: string, name: string): string | null {
  const re = new RegExp(
    `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    "i"
  );
  const m = attrText.match(re);
  if (!m) return null;
  return (m[1] ?? m[2] ?? m[3] ?? "").trim();
}

function parseSafeEditorialStyle(attrText: string): string | null {
  const style = parseAttrValue(attrText, "style");
  if (!style) return null;
  const rules: string[] = [];

  const alignMatch = style.match(
    /\btext-align\s*:\s*(left|center|right|justify)\b/i
  );
  if (alignMatch) {
    const val = alignMatch[1]!.toLowerCase();
    if (val !== "left") rules.push(`text-align:${val}`);
  }

  const lhMatch = style.match(/\bline-height\s*:\s*([0-9]+(?:\.[0-9]+)?)\b/i);
  if (lhMatch) {
    const num = Number(lhMatch[1]);
    if (Number.isFinite(num) && num >= 1.0 && num <= 3.0) {
      rules.push(`line-height:${Number(num.toFixed(2))}`);
    }
  }

  for (const prop of ["margin-top", "margin-bottom"] as const) {
    const re = new RegExp(
      `\\b${prop}\\s*:\\s*([0-9]+(?:\\.[0-9]+)?)(em|rem|px)?\\b`,
      "i"
    );
    const m = style.match(re);
    if (m) {
      const val = Number(m[1]);
      const unit = (m[2] ?? "px").toLowerCase();
      if (unit === "px" && Number.isFinite(val) && val >= 0 && val <= 48) {
        rules.push(`${prop}:${Math.round(val)}px`);
      } else if (
        (unit === "em" || unit === "rem") &&
        Number.isFinite(val) &&
        val >= 0 &&
        val <= 3
      ) {
        rules.push(`${prop}:${Number(val.toFixed(2))}${unit}`);
      }
    }
  }

  return rules.length > 0 ? rules.join(";") : null;
}

/**
 * Pure TypeScript server/client HTML sanitizer. Strips dangerous elements &
 * foreign styles/classes while keeping clean editorial markup intact.
 */
export function sanitizeRichHtmlServer(dirtyHtml: string): string {
  if (!dirtyHtml) return "";

  let html = dirtyHtml
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<\/?o:p\b[^>]*>/gi, "")
    .replace(/<(script|style|iframe|object|embed|svg|canvas|noscript|template|form|textarea|select|button)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(meta|link|input)\b[^>]*\/?>/gi, "");

  // Normalize common wrapper tags before tag filtering
  html = html
    .replace(/<h1(\b[^>]*)>/gi, "<h2$1>")
    .replace(/<\/h1>/gi, "</h2>")
    .replace(/<h[4-6](\b[^>]*)>/gi, "<h3$1>")
    .replace(/<\/h[4-6]>/gi, "</h3>")
    .replace(/<b(\b[^>]*)>/gi, "<strong$1>")
    .replace(/<\/b>/gi, "</strong>")
    .replace(/<i(\b[^>]*)>/gi, "<em$1>")
    .replace(/<\/i>/gi, "</em>");

  const out: string[] = [];
  const tokenRe = /<\/?([a-zA-Z0-9:-]+)(\s[^>]*?)?\/?>|[^<]+/g;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(html)) !== null) {
    const rawToken = match[0]!;
    if (!rawToken.startsWith("<")) {
      out.push(rawToken);
      continue;
    }

    const tagName = (match[1] ?? "").toLowerCase();
    const attrs = match[2] ?? "";
    const isClosing = rawToken.startsWith("</");

    if (!BLOCK_TAGS.has(tagName) && !INLINE_TAGS.has(tagName)) {
      // Unwrap unknown spans/fonts/wrappers cleanly, keeping inner text
      continue;
    }

    if (isClosing) {
      if (tagName === "br" || tagName === "hr" || tagName === "img") continue;
      out.push(`</${tagName}>`);
      continue;
    }

    if (tagName === "br") {
      out.push("<br />");
      continue;
    }

    if (tagName === "hr") {
      out.push("<hr />");
      continue;
    }

    if (tagName === "img") {
      const src = parseAttrValue(attrs, "src") ?? "";
      if (!isSafeImageUrl(src)) continue;
      const alt = parseAttrValue(attrs, "alt") ?? "";
      out.push(
        `<img src="${escapeHtmlAttr(decodeBasicHtmlEntities(src))}" alt="${escapeHtmlAttr(
          decodeBasicHtmlEntities(alt).slice(0, 220)
        )}" />`
      );
      continue;
    }

    if (tagName === "a") {
      const href = parseAttrValue(attrs, "href") ?? "";
      if (!isSafeUrl(href, true)) {
        out.push("<a>");
      } else {
        out.push(
          `<a href="${escapeHtmlAttr(
            decodeBasicHtmlEntities(href)
          )}" target="_blank" rel="noopener noreferrer">`
        );
      }
      continue;
    }

    if (
      tagName === "p" ||
      tagName === "div" ||
      tagName === "h2" ||
      tagName === "h3" ||
      tagName === "blockquote" ||
      tagName === "ul" ||
      tagName === "ol" ||
      tagName === "li"
    ) {
      const safeStyle = parseSafeEditorialStyle(attrs);
      out.push(safeStyle ? `<${tagName} style="${safeStyle}">` : `<${tagName}>`);
      continue;
    }

    out.push(`<${tagName}>`);
  }

  return out
    .join("")
    .replace(/<p(?:\s+style="[^"]*")?>\s*(?:<br\s*\/?>\s*)*<\/p>/gi, "")
    .replace(/<div(?:\s+style="[^"]*")?>\s*(?:<br\s*\/?>\s*)*<\/div>/gi, "")
    .replace(/(?:<br\s*\/?>\s*){3,}/gi, "<br /><br />")
    .trim();
}

function formatInlineMarkdown(rawLine: string): string {
  // First escape HTML entities safely, then apply inline markdown tokens
  let text = escapeHtmlText(rawLine);

  // Links [label](url)
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) => {
    const decodedUrl = decodeBasicHtmlEntities(url);
    if (!isSafeUrl(decodedUrl, true)) return label;
    return `<a href="${escapeHtmlAttr(
      decodedUrl
    )}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  // Inline code `code`
  text = text.replace(/`([^`\n]+)`/g, "<code>$1</code>");
  // Bold + Italic ***...***
  text = text.replace(/\*\*\*([^\n*]+?)\*\*\*/g, "<strong><em>$1</em></strong>");
  // Bold **...** or __...__
  text = text.replace(/\*\*([^\n*]+?)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/(^|\s)__([^\n_]+?)__(?=$|[\s.,!?:;।])/g, "$1<strong>$2</strong>");
  // Strikethrough ~~...~~
  text = text.replace(/~~([^\n~]+?)~~/g, "<del>$1</del>");
  // Italic *...* (avoid matching stray single asterisks or multiplication)
  text = text.replace(/(^|[\s(])\*([^\n*]+?)\*(?=$|[\s.,!?:;।)])/g, "$1<em>$2</em>");

  return text;
}

/**
 * Converts plain text or ChatGPT / Gemini Markdown text into clean semantic HTML.
 */
export function smartMarkdownOrTextToHtml(rawText: string): string {
  if (!rawText || !rawText.trim()) return "";

  const normalized = rawText.replace(/\r\n?/g, "\n").trim();
  const lines = normalized.split("\n");
  const blocks: string[] = [];

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i]!;
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(?:---|\*\*\*|___)$/.test(trimmed)) {
      blocks.push("<hr />");
      i += 1;
      continue;
    }

    // Headings (# .. ######)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1]!.length <= 2 ? "h2" : "h3";
      blocks.push(`<${level}>${formatInlineMarkdown(headingMatch[2]!)}</${level}>`);
      i += 1;
      continue;
    }

    // Markdown Table detection: line has pipes and next line is |---|
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      /^\|?[\s:]*-{2,}[\s:]*(?:\|[\s:]*-{2,}[\s:]*)+\|?$/.test(lines[i + 1]!.trim())
    ) {
      const parseCells = (row: string) =>
        row
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => formatInlineMarkdown(c.trim()));

      const headerCells = parseCells(trimmed);
      i += 2; // skip header & separator
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i]!.trim().includes("|")) {
        bodyRows.push(parseCells(lines[i]!));
        i += 1;
      }
      const thead = `<thead><tr>${headerCells
        .map((c) => `<th>${c}</th>`)
        .join("")}</tr></thead>`;
      const tbody =
        bodyRows.length > 0
          ? `<tbody>${bodyRows
              .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
              .join("")}</tbody>`
          : "";
      blocks.push(`<table>${thead}${tbody}</table>`);
      continue;
    }

    // Blockquote (> ...)
    if (/^>\s*/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s*/.test(lines[i]!.trim())) {
        quoteLines.push(formatInlineMarkdown(lines[i]!.trim().replace(/^>\s*/, "")));
        i += 1;
      }
      blocks.push(`<blockquote><p>${quoteLines.join("<br />")}</p></blockquote>`);
      continue;
    }

    // Unordered list (- item | * item | • item)
    if (/^(?:[-*•+])\s+(.+)$/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const m = lines[i]!.trim().match(/^(?:[-*•+])\s+(.+)$/);
        if (!m) break;
        items.push(`<li>${formatInlineMarkdown(m[1]!)}</li>`);
        i += 1;
      }
      blocks.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    // Ordered list (1. item or Bengali ১. item)
    if (/^(?:[0-9০-৯]+)[.)]\s+(.+)$/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const m = lines[i]!.trim().match(/^(?:[0-9০-৯]+)[.)]\s+(.+)$/);
        if (!m) break;
        items.push(`<li>${formatInlineMarkdown(m[1]!)}</li>`);
        i += 1;
      }
      blocks.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    // Regular paragraph until blank line or structural token
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i]!.trim();
      if (
        !cur ||
        /^(#{1,6})\s+/.test(cur) ||
        /^(?:---|\*\*\*|___)$/.test(cur) ||
        /^>\s*/.test(cur) ||
        /^(?:[-*•+])\s+/.test(cur) ||
        /^(?:[0-9০-৯]+)[.)]\s+/.test(cur)
      ) {
        break;
      }
      paraLines.push(formatInlineMarkdown(cur));
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push(`<p>${paraLines.join("<br />")}</p>`);
    }
  }

  return sanitizeRichHtmlServer(blocks.join(""));
}

/**
 * Browser-only clipboard paste normalizer for ChatGPT, Gemini, Google Docs, and Word.
 * Preserves semantic formatting (bold, italic, underline, headings, lists, quotes, tables, links)
 * while removing foreign colors, dark-mode backgrounds, Google Docs weight=normal wrappers, etc.
 */
export function preparePastedContentInBrowser(
  htmlClipboard: string,
  plainTextClipboard: string
): string {
  const plain = plainTextClipboard ?? "";
  const rawHtml = htmlClipboard ?? "";

  if (!rawHtml.trim() || typeof DOMParser === "undefined") {
    return smartMarkdownOrTextToHtml(plain);
  }

  // Detect ChatGPT/Gemini raw markdown accidentally wrapped inside a <pre>/<code> or plain fragment
  const looksLikeRawMarkdown =
    /(?:^|\n)\s*(?:#{1,4}\s+|[-*]\s+|\*\*[^*\n]+\*\*)/m.test(plain) &&
    !/<(h[1-6]|strong|em|b|i|ul|ol|blockquote|table)\b/i.test(rawHtml);
  if (looksLikeRawMarkdown) {
    return smartMarkdownOrTextToHtml(plain);
  }

  const doc = new DOMParser().parseFromString(rawHtml, "text/html");

  const transformNode = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return escapeHtmlText(node.textContent ?? "");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return "";
    }

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (STRIP_COMPLETELY_TAGS.has(tag)) return "";

    const inner = Array.from(el.childNodes).map(transformNode).join("");

    // Google Docs wraps the entire selection inside <b style="font-weight:normal" id="docs-internal-guid-...">
    if (tag === "b" || tag === "strong") {
      const styleAttr = (el.getAttribute("style") ?? "").toLowerCase();
      const fwMatch = styleAttr.match(/font-weight\s*:\s*([^;]+)/);
      const fw = fwMatch?.[1]?.trim() ?? "";
      if (fw === "normal" || fw === "400" || el.id.startsWith("docs-internal-guid")) {
        return inner;
      }
      return inner.trim() ? `<strong>${inner}</strong>` : "";
    }

    if (tag === "i" || tag === "em") {
      const styleAttr = (el.getAttribute("style") ?? "").toLowerCase();
      if (/font-style\s*:\s*normal/.test(styleAttr)) return inner;
      return inner.trim() ? `<em>${inner}</em>` : "";
    }

    if (tag === "u") return inner.trim() ? `<u>${inner}</u>` : "";
    if (tag === "s" || tag === "del" || tag === "strike") {
      return inner.trim() ? `<del>${inner}</del>` : "";
    }

    if (tag === "span" || tag === "font" || tag === "label") {
      const style = (el.getAttribute("style") ?? "").toLowerCase();
      let wrapped = inner;
      if (!wrapped) return "";
      const fwMatch = style.match(/font-weight\s*:\s*([^;]+)/);
      const fw = fwMatch?.[1]?.trim() ?? "";
      if (fw === "bold" || fw === "bolder" || Number(fw) >= 600) {
        wrapped = `<strong>${wrapped}</strong>`;
      }
      if (/font-style\s*:\s*italic/.test(style)) {
        wrapped = `<em>${wrapped}</em>`;
      }
      if (/text-decoration(?:-line)?\s*:[^;]*underline/.test(style)) {
        wrapped = `<u>${wrapped}</u>`;
      }
      if (/text-decoration(?:-line)?\s*:[^;]*line-through/.test(style)) {
        wrapped = `<del>${wrapped}</del>`;
      }
      return wrapped;
    }

    if (tag === "mark") return inner.trim() ? `<mark>${inner}</mark>` : "";

    if (tag === "br") return "<br />";
    if (tag === "hr") return "<hr />";

    if (tag === "img") {
      const src = el.getAttribute("src") ?? "";
      const w = Number(el.getAttribute("width") ?? "0");
      const h = Number(el.getAttribute("height") ?? "0");
      if (!isSafeImageUrl(src) || (w > 0 && w <= 4) || (h > 0 && h <= 4)) {
        return "";
      }
      const alt = el.getAttribute("alt") ?? "";
      return `<img src="${escapeHtmlAttr(src)}" alt="${escapeHtmlAttr(alt)}" />`;
    }

    if (tag === "a") {
      const href = el.getAttribute("href") ?? "";
      if (!inner.trim()) return "";
      if (!isSafeUrl(href, true)) return inner;
      return `<a href="${escapeHtmlAttr(
        href
      )}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
    }

    if (tag === "h1" || tag === "h2") {
      return inner.trim() ? `<h2>${inner}</h2>` : "";
    }
    if (tag === "h3" || tag === "h4" || tag === "h5" || tag === "h6") {
      return inner.trim() ? `<h3>${inner}</h3>` : "";
    }

    if (tag === "p") {
      // Unwrap <p> directly inside <li> (ChatGPT wraps list items in <p>)
      const parentTag = el.parentElement?.tagName.toLowerCase();
      if (parentTag === "li") {
        return inner;
      }
      if (!inner.replace(/<br\s*\/?>/gi, "").trim() && !/<img\b/i.test(inner)) {
        return "";
      }
      const safeStyle = parseSafeEditorialStyle(
        el.getAttribute("style") ? `style="${el.getAttribute("style")}"` : ""
      );
      return safeStyle ? `<p style="${safeStyle}">${inner}</p>` : `<p>${inner}</p>`;
    }

    if (tag === "div" || tag === "section" || tag === "article" || tag === "main" || tag === "header") {
      // If div only contains block children, return children directly without extra <p>
      const hasBlockChild = Array.from(el.children).some((c) =>
        /^(p|div|section|article|h[1-6]|ul|ol|blockquote|table|figure|hr)$/i.test(
          c.tagName
        )
      );
      if (hasBlockChild) return inner;
      return inner.trim() ? `<p>${inner}</p>` : "";
    }

    if (
      tag === "ul" ||
      tag === "ol" ||
      tag === "li" ||
      tag === "blockquote" ||
      tag === "figure" ||
      tag === "figcaption" ||
      tag === "table" ||
      tag === "thead" ||
      tag === "tbody" ||
      tag === "tr" ||
      tag === "th" ||
      tag === "td" ||
      tag === "pre" ||
      tag === "code"
    ) {
      return inner.trim() ? `<${tag}>${inner}</${tag}>` : "";
    }

    return inner;
  };

  const transformed = Array.from(doc.body.childNodes)
    .map(transformNode)
    .join("");
  const sanitized = sanitizeRichHtmlServer(transformed);
  if (!sanitized && plain.trim()) {
    return smartMarkdownOrTextToHtml(plain);
  }
  return sanitized;
}

/**
 * Formats HTML nicely with line breaks between block elements for HTML source mode.
 */
export function formatHtmlPretty(html: string): string {
  const clean = (html ?? "").trim();
  if (!clean) return "";
  return clean
    .replace(/>\s*</g, ">\n<")
    .replace(
      /\n(<\/?(?:strong|em|u|del|s|mark|a|code)\b)/gi,
      "$1"
    )
    .replace(
      /(<\/(?:strong|em|u|del|s|mark|a|code)>)\n/gi,
      "$1"
    )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Normalizes any stored news body (either new rich HTML or legacy plain text/Markdown)
 * into XSS-safe sanitized HTML ready for editorial rendering.
 */
export function renderArticleContentToHtml(storedContent: string): string {
  if (!storedContent || !storedContent.trim()) return "";
  if (isRichHtmlContent(storedContent)) {
    return sanitizeRichHtmlServer(storedContent);
  }
  return smartMarkdownOrTextToHtml(storedContent);
}
