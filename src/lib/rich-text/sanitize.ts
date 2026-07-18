import { slugifyInput } from "@/lib/sr-settings/slug";

export type RichTextHeading = {
  id: string;
  text: string;
  level: 2 | 3 | 4;
};

const allowedTags = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "code",
  "col",
  "colgroup",
  "div",
  "em",
  "figure",
  "h2",
  "h3",
  "h4",
  "hr",
  "i",
  "iframe",
  "img",
  "li",
  "ol",
  "p",
  "pre",
  "s",
  "strong",
  "table",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "u",
  "ul",
]);

const selfClosingTags = new Set(["br", "col", "hr", "img"]);
const alignableTags = new Set(["blockquote", "div", "figure", "h2", "h3", "h4", "li", "p", "pre", "table"]);

const richTextChecklistClassName =
  "[&_ul[data-list=check]]:list-none [&_ul[data-list=check]]:pl-0 " +
  "[&_ul[data-list=check]>li]:relative [&_ul[data-list=check]>li]:min-h-[1.5em] [&_ul[data-list=check]>li]:cursor-pointer [&_ul[data-list=check]>li]:list-none [&_ul[data-list=check]>li]:pl-7 " +
  "[&_ul[data-list=check]>li]:before:absolute [&_ul[data-list=check]>li]:before:top-[0.35em] [&_ul[data-list=check]>li]:before:left-0 [&_ul[data-list=check]>li]:before:box-border [&_ul[data-list=check]>li]:before:size-4 [&_ul[data-list=check]>li]:before:rounded-full [&_ul[data-list=check]>li]:before:border-2 [&_ul[data-list=check]>li]:before:border-secondary [&_ul[data-list=check]>li]:before:bg-background [&_ul[data-list=check]>li]:before:content-[''] " +
  "[&_ul[data-list=check]>li[data-checked=true]]:text-muted-foreground [&_ul[data-list=check]>li[data-checked=true]]:line-through " +
  "[&_ul[data-list=check]>li[data-checked=true]]:before:bg-secondary [&_ul[data-list=check]>li[data-checked=true]]:before:shadow-[inset_0_0_0_3px_var(--background)]";

const richTextTabsClassName =
  "[&_div[data-tabs=true]]:my-4 [&_div[data-tabs=true]]:overflow-hidden [&_div[data-tabs=true]]:rounded-lg [&_div[data-tabs=true]]:border [&_div[data-tabs=true]]:border-border [&_div[data-tabs=true]]:bg-card " +
  "[&_div[data-tab-list=true]]:flex [&_div[data-tab-list=true]]:flex-wrap [&_div[data-tab-list=true]]:items-center [&_div[data-tab-list=true]]:gap-1 [&_div[data-tab-list=true]]:border-b [&_div[data-tab-list=true]]:border-border [&_div[data-tab-list=true]]:bg-muted [&_div[data-tab-list=true]]:p-1 " +
  "[&_div[data-tab-trigger=true]]:cursor-pointer [&_div[data-tab-trigger=true]]:rounded-sm [&_div[data-tab-trigger=true]]:px-3 [&_div[data-tab-trigger=true]]:py-1.5 [&_div[data-tab-trigger=true]]:text-sm [&_div[data-tab-trigger=true]]:font-medium [&_div[data-tab-trigger=true]]:text-muted-foreground [&_div[data-tab-trigger=true]]:transition-all [&_div[data-tab-trigger=true]]:duration-200 [&_div[data-tab-trigger=true]]:ease-out " +
  "[&_div[data-tab-trigger=true]:hover]:bg-background/70 [&_div[data-tab-trigger=true]:hover]:text-foreground [&_div[data-tab-trigger=true][data-active=true]]:scale-[1.02] [&_div[data-tab-trigger=true][data-active=true]]:bg-secondary [&_div[data-tab-trigger=true][data-active=true]]:text-secondary-foreground [&_div[data-tab-trigger=true][data-active=true]]:shadow-sm " +
  "[&_div[data-tab-panel=true]]:p-4 [&_div[data-tab-panel=true]:not([data-active=true])]:hidden";

const richTextAlertClassName =
  "[&_div[data-alert=true]]:my-4 [&_div[data-alert=true]]:flex [&_div[data-alert=true]]:items-start [&_div[data-alert=true]]:gap-3 [&_div[data-alert=true]]:rounded-none [&_div[data-alert=true]]:border [&_div[data-alert=true]]:border-l-4 [&_div[data-alert=true]]:p-4 " +
  "[&_div[data-alert-icon=true]]:flex [&_div[data-alert-icon=true]]:size-7 [&_div[data-alert-icon=true]]:shrink-0 [&_div[data-alert-icon=true]]:items-center [&_div[data-alert-icon=true]]:justify-center [&_div[data-alert-icon=true]]:rounded-full [&_div[data-alert-icon=true]]:font-semibold " +
  "[&_div[data-alert-content=true]]:min-w-0 [&_div[data-alert-content=true]]:space-y-1 [&_div[data-alert-content=true]>p]:my-0 " +
  "[&_div[data-alert=true][data-alert-tone=blue]]:border-blue-500/70 [&_div[data-alert=true][data-alert-tone=blue]]:bg-blue-500/10 [&_div[data-alert=true][data-alert-tone=blue]_[data-alert-icon=true]]:bg-blue-500/20 [&_div[data-alert=true][data-alert-tone=blue]_[data-alert-icon=true]]:text-blue-300 " +
  "[&_div[data-alert=true][data-alert-tone=green]]:border-emerald-500/70 [&_div[data-alert=true][data-alert-tone=green]]:bg-emerald-500/10 [&_div[data-alert=true][data-alert-tone=green]_[data-alert-icon=true]]:bg-emerald-500/20 [&_div[data-alert=true][data-alert-tone=green]_[data-alert-icon=true]]:text-emerald-300 " +
  "[&_div[data-alert=true][data-alert-tone=yellow]]:border-yellow-500/70 [&_div[data-alert=true][data-alert-tone=yellow]]:bg-yellow-500/10 [&_div[data-alert=true][data-alert-tone=yellow]_[data-alert-icon=true]]:bg-yellow-500/20 [&_div[data-alert=true][data-alert-tone=yellow]_[data-alert-icon=true]]:text-yellow-300 " +
  "[&_div[data-alert=true][data-alert-tone=red]]:border-red-500/70 [&_div[data-alert=true][data-alert-tone=red]]:bg-red-500/10 [&_div[data-alert=true][data-alert-tone=red]_[data-alert-icon=true]]:bg-red-500/20 [&_div[data-alert=true][data-alert-tone=red]_[data-alert-icon=true]]:text-red-300";

export const richTextClassName =
  "rich-text-content max-w-none [&_a]:text-secondary [&_a]:underline [&_a]:underline-offset-4 [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em] [&_figure]:my-4 [&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:scroll-mt-24 [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:scroll-mt-24 [&_h3]:text-xl [&_h3]:font-semibold [&_h4]:mb-2 [&_h4]:mt-4 [&_h4]:scroll-mt-24 [&_h4]:font-semibold [&_hr]:my-4 [&_hr]:border-border [&_iframe]:aspect-video [&_iframe]:w-full [&_iframe]:rounded-lg [&_iframe]:border [&_iframe]:border-border [&_img]:my-4 [&_img]:max-h-[520px] [&_img]:rounded-lg [&_img]:border [&_img]:border-border [&_img]:object-contain [&_li]:mt-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_pre]:my-0 [&_pre]:overflow-x-auto [&_pre]:whitespace-pre-wrap [&_pre]:rounded-b-lg [&_pre]:bg-muted/50 [&_pre]:p-4 [&_pre]:font-mono [&_pre]:text-sm [&_pre[data-title]]:before:mb-3 [&_pre[data-title]]:before:block [&_pre[data-title]]:before:border-b [&_pre[data-title]]:before:border-border [&_pre[data-title]]:before:pb-2 [&_pre[data-title]]:before:text-xs [&_pre[data-title]]:before:font-semibold [&_pre[data-title]]:before:text-muted-foreground [&_pre[data-title]]:before:content-[attr(data-title)] [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_strong]:font-semibold [&_table]:my-4 [&_table]:w-full [&_table]:table-fixed [&_table]:border-separate [&_table]:border-spacing-0 [&_table]:overflow-hidden [&_table]:rounded-lg [&_td]:border [&_td]:border-border [&_td]:p-2 [&_td[data-dropdown-options]]:after:ml-2 [&_td[data-dropdown-options]]:after:text-muted-foreground [&_td[data-dropdown-options]]:after:content-['v'] [&_td[data-separator-after-column=true]]:border-r-4 [&_td[data-separator-after-column=true]]:border-r-secondary [&_td[data-separator-after-row=true]]:border-b-4 [&_td[data-separator-after-row=true]]:border-b-secondary [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:p-2 [&_th]:text-left [&_th[data-dropdown-options]]:after:ml-2 [&_th[data-dropdown-options]]:after:text-muted-foreground [&_th[data-dropdown-options]]:after:content-['v'] [&_th[data-separator-after-column=true]]:border-r-4 [&_th[data-separator-after-column=true]]:border-r-secondary [&_th[data-separator-after-row=true]]:border-b-4 [&_th[data-separator-after-row=true]]:border-b-secondary [&_thead]:bg-muted [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 " +
  richTextChecklistClassName +
  " " +
  richTextTabsClassName +
  " " +
  richTextAlertClassName;

export function escapeHtml(value: string) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function enhanceCodeBlocks(html: string) {
  return html.replace(
    /<pre(?:\s+data-title="([^"]*)")?><code>([\s\S]*?)<\/code><\/pre>/gi,
    (_match, title: string | undefined, code: string) => (
      `<div class="rich-code-card">` +
      `<div class="rich-code-card__header">` +
      `<span class="rich-code-card__title">${title?.trim() || "Code"}</span>` +
      `<span class="rich-code-card__actions">` +
      `<button type="button" data-copy-code>Copy</button>` +
      `<button type="button" data-download-code>Download</button>` +
      `</span>` +
      `</div>` +
      `<pre><code>${code}</code></pre>` +
      `</div>`
    ),
  );
}

export function formatCodeBlockText(value: string) {
  return escapeHtml(value.trimEnd()).replace(/\r\n?/g, "\n").replace(/\n/g, "<br>");
}

function escapeTextSegment(value: string) {
  return String(value || "").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function decodeBasicEntities(value: string) {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'");
}

function stripTags(value: string) {
  return decodeBasicEntities(value.replace(/<[^>]+>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

export function stripClipboardMarkers(value: string) {
  return String(value || "")
    .replace(/<!--\s*(?:Start|End)(?:Fragment|Selection|Element)\s*-->/gi, "")
    .replace(/&lt;!--\s*(?:Start|End)(?:Fragment|Selection|Element)\s*--&gt;/gi, "")
    .replace(/<\/?\s*(?:Start|End)(?:Fragment|Selection|Element)\s*\/?\s*>/gi, "")
    .replace(/&lt;\/?\s*(?:Start|End)(?:Fragment|Selection|Element)\s*\/?\s*&gt;/gi, "");
}

function getAttr(rawTag: string, name: string) {
  const pattern = new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s"'=<>` + "`" + `]+))`, "i");
  const match = rawTag.match(pattern);
  return match?.[2] ?? match?.[3] ?? match?.[4] ?? "";
}

function normalizeAlignment(value: string) {
  const align = value.trim().toLowerCase();
  return align === "center" || align === "right" ? align : align === "left" ? "left" : "";
}

function normalizeImageWidth(value: string) {
  const width = Number.parseInt(value.trim(), 10);
  if (!Number.isFinite(width)) return "";
  return String(Math.max(10, Math.min(100, width)));
}

function normalizeTableColumnWidth(value: string) {
  const width = Number.parseFloat(value.trim());
  if (!Number.isFinite(width)) return "";
  return String(Math.max(5, Math.min(95, width)).toFixed(2).replace(/\.?0+$/, ""));
}

function normalizeTabIndex(value: string) {
  const index = Number.parseInt(value.trim(), 10);
  if (!Number.isFinite(index) || index < 0) return "";
  return String(Math.min(index, 99));
}

function normalizeCellColor(value: string) {
  const color = value.trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(color) ? color : "";
}

function normalizeAlertTone(value: string) {
  const tone = value.trim().toLowerCase();
  return tone === "blue" || tone === "green" || tone === "yellow" || tone === "red" ? tone : "";
}

function normalizeDropdownOptions(value: string): string[] {
  return decodeBasicEntities(value)
    .split("|")
    .map((option) => option.trim().replace(/\|/g, ""))
    .filter(Boolean)
    .slice(0, 20)
    .map((option) => option.slice(0, 80));
}

function cellDropdownAttributes(rawTag: string, renderDropdownsAsText: boolean | undefined) {
  if (renderDropdownsAsText) return "";
  const options = normalizeDropdownOptions(getAttr(rawTag, "data-dropdown-options"));
  if (!options.length) return "";
  const rawDefault = decodeBasicEntities(getAttr(rawTag, "data-dropdown-default")).trim();
  const defaultValue = options.includes(rawDefault) ? rawDefault : options[0] ?? "";
  return ` data-dropdown-options="${escapeHtml(options.join("|"))}" data-dropdown-default="${escapeHtml(defaultValue)}"`;
}

function cellSeparatorAttributes(rawTag: string) {
  let attrs = "";
  if (getAttr(rawTag, "data-separator-after-row").trim().toLowerCase() === "true") {
    attrs += ` data-separator-after-row="true"`;
  }
  if (getAttr(rawTag, "data-separator-after-column").trim().toLowerCase() === "true") {
    attrs += ` data-separator-after-column="true"`;
  }
  return attrs;
}

function alignmentAttributes(tag: string, rawTag: string) {
  if (!alignableTags.has(tag)) return "";
  const align = normalizeAlignment(getAttr(rawTag, "data-align") || getAttr(rawTag, "align"));
  if (!align) return "";
  if (tag === "table" || tag === "pre") {
    const margin = align === "center" ? "margin-left:auto;margin-right:auto;" : align === "right" ? "margin-left:auto;margin-right:0;" : "margin-left:0;margin-right:auto;";
    return ` data-align="${align}" style="${margin}"`;
  }
  return ` data-align="${align}" style="text-align:${align};"`;
}

function isSafeHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function isSafeWikiUrl(value: string) {
  return /^\/wiki(?:\/[a-z0-9_/-]+)?$/i.test(value.trim());
}

function isSafeLinkUrl(value: string) {
  return isSafeWikiUrl(value) || isSafeHttpUrl(value);
}

export function getYouTubeEmbedUrl(input: string): string {
  try {
    const url = new URL(input.trim());
    let videoId = "";
    if (url.hostname === "youtu.be") {
      videoId = url.pathname.replace(/^\//, "").split("/")[0] ?? "";
    } else if (url.hostname.endsWith("youtube.com")) {
      if (url.pathname.startsWith("/watch")) {
        videoId = url.searchParams.get("v") ?? "";
      } else if (url.pathname.startsWith("/shorts/") || url.pathname.startsWith("/embed/")) {
        videoId = url.pathname.split("/")[2] ?? "";
      }
    }

    return /^[a-zA-Z0-9_-]{6,}$/.test(videoId)
      ? `https://www.youtube-nocookie.com/embed/${videoId}`
      : "";
  } catch {
    return "";
  }
}

type SanitizeRichTextOptions = {
  addHeadingIds?: boolean;
  renderDropdownsAsText?: boolean;
};

function sanitizeOpeningTag(rawTag: string, tag: string, options?: SanitizeRichTextOptions) {
  if (tag === "a") {
    const href = getAttr(rawTag, "href");
    if (!isSafeLinkUrl(href)) return "<a>";
    return isSafeWikiUrl(href)
      ? `<a href="${escapeHtml(href)}" data-wiki-link="true">`
      : `<a href="${escapeHtml(href)}" target="_blank" rel="noreferrer">`;
  }

  if (tag === "img") {
    const src = getAttr(rawTag, "src");
    if (!isSafeHttpUrl(src)) return "";
    const alt = getAttr(rawTag, "alt");
    const width = normalizeImageWidth(getAttr(rawTag, "data-width") || getAttr(rawTag, "width"));
    const widthAttrs = width
      ? ` data-width="${width}" style="width:${width}%;max-width:100%;height:auto;"`
      : "";
    return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${widthAttrs}>`;
  }

  if (tag === "iframe") {
    const src = getYouTubeEmbedUrl(getAttr(rawTag, "src"));
    return src
      ? `<iframe src="${escapeHtml(src)}" title="YouTube video" loading="lazy" allowfullscreen></iframe>`
      : "";
  }

  if (tag === "pre") {
    const title = decodeBasicEntities(getAttr(rawTag, "data-title")).trim().slice(0, 120);
    return `<pre${title ? ` data-title="${escapeHtml(title)}"` : ""}${alignmentAttributes(tag, rawTag)}>`;
  }

  if (tag === "col") {
    const width = normalizeTableColumnWidth(getAttr(rawTag, "data-width") || getAttr(rawTag, "width"));
    return width ? `<col data-width="${width}" style="width:${width}%;">` : "<col>";
  }

  if (tag === "ul" && getAttr(rawTag, "data-list").trim().toLowerCase() === "check") {
    return `<ul data-list="check">`;
  }

  if (tag === "li" && getAttr(rawTag, "data-checked").trim().toLowerCase() === "true") {
    return `<li data-checked="true"${alignmentAttributes(tag, rawTag)}>`;
  }

  if (tag === "td" || tag === "th") {
    const color = normalizeCellColor(getAttr(rawTag, "data-cell-color"));
    const dropdownAttrs = cellDropdownAttributes(rawTag, options?.renderDropdownsAsText);
    const separatorAttrs = cellSeparatorAttributes(rawTag);
    return color
      ? `<${tag} data-cell-color="${color}"${dropdownAttrs}${separatorAttrs} style="background-color:${color};">`
      : `<${tag}${dropdownAttrs}${separatorAttrs}>`;
  }

  if (tag === "div") {
    let attrs = "";
    if (getAttr(rawTag, "data-tabs").trim().toLowerCase() === "true") attrs += ` data-tabs="true"`;
    if (getAttr(rawTag, "data-tab-list").trim().toLowerCase() === "true") attrs += ` data-tab-list="true"`;
    if (getAttr(rawTag, "data-tab-trigger").trim().toLowerCase() === "true") {
      attrs += ` data-tab-trigger="true" contenteditable="false"`;
    }
    if (getAttr(rawTag, "data-tab-panels").trim().toLowerCase() === "true") attrs += ` data-tab-panels="true"`;
    if (getAttr(rawTag, "data-tab-panel").trim().toLowerCase() === "true") attrs += ` data-tab-panel="true"`;
    const tabIndex = normalizeTabIndex(getAttr(rawTag, "data-tab-index"));
    if (tabIndex) attrs += ` data-tab-index="${tabIndex}"`;
    if (getAttr(rawTag, "data-active").trim().toLowerCase() === "true") attrs += ` data-active="true"`;
    if (getAttr(rawTag, "data-alert").trim().toLowerCase() === "true") {
      const tone = normalizeAlertTone(getAttr(rawTag, "data-alert-tone"));
      attrs += ` data-alert="true"${tone ? ` data-alert-tone="${tone}"` : ""}`;
    }
    if (getAttr(rawTag, "data-alert-icon").trim().toLowerCase() === "true") {
      attrs += ` data-alert-icon="true" contenteditable="false"`;
    }
    if (getAttr(rawTag, "data-alert-content").trim().toLowerCase() === "true") {
      attrs += ` data-alert-content="true"`;
    }
    return `<div${attrs}${alignmentAttributes(tag, rawTag)}>`;
  }

  return `<${tag}${alignmentAttributes(tag, rawTag)}>`;
}

function addHeadingIds(html: string) {
  const seen = new Map<string, number>();

  return html.replace(/<(h[234])>([\s\S]*?)<\/\1>/gi, (_match, tagName: string, content: string) => {
    const text = stripTags(content);
    const base = slugifyInput(text) || "section";
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    const id = count === 0 ? base : `${base}_${count + 1}`;
    return `<${tagName.toLowerCase()} id="${id}">${content}</${tagName.toLowerCase()}>`;
  });
}

export function sanitizeRichTextMarkup(value: string, options?: SanitizeRichTextOptions) {
  const raw = stripClipboardMarkers(value);

  if (!/<\/?[a-z][\s\S]*>/i.test(raw)) {
    return escapeHtml(raw).replace(/\r?\n/g, "<br>");
  }

  const tagPattern = /<\/?([a-z][a-z0-9]*)(?:\s[^>]*)?\/?>/gi;
  let clean = "";
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tagPattern.exec(raw)) !== null) {
    const tag = match[1]?.toLowerCase() ?? "";
    clean += escapeTextSegment(raw.slice(lastIndex, match.index));

    if (allowedTags.has(tag)) {
      const closing = match[0].startsWith("</");
      if (closing && !selfClosingTags.has(tag)) {
        clean += `</${tag}>`;
      } else {
        clean += sanitizeOpeningTag(match[0], tag, options);
      }
    }

    lastIndex = match.index + match[0].length;
  }

  clean += escapeTextSegment(raw.slice(lastIndex));
  return options?.addHeadingIds ? addHeadingIds(clean) : clean;
}

export function normalizeEditorHtml(value: string) {
  return sanitizeRichTextMarkup(value)
    .replace(/^(<br>|\s|&nbsp;)*$/i, "")
    .trim();
}

export function extractRichTextHeadings(value: string): RichTextHeading[] {
  const html = sanitizeRichTextMarkup(value, { addHeadingIds: true });
  const headings: RichTextHeading[] = [];
  const pattern = /<h([234]) id="([^"]+)">([\s\S]*?)<\/h\1>/gi;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(html)) !== null) {
    headings.push({
      level: Number(match[1]) as 2 | 3 | 4,
      id: match[2] ?? "",
      text: stripTags(match[3] ?? ""),
    });
  }

  return headings.filter((heading) => heading.id && heading.text);
}
