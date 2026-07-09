"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  CircleIcon,
  Code2Icon,
  ImageIcon,
  LinkIcon,
  Maximize2Icon,
  PencilIcon,
  PlayIcon,
  Table2Icon,
  Trash2Icon,
} from "lucide-react";
import { ImageUrlOrUpload } from "@/components/edgestore/image-url-or-upload";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  escapeHtml,
  formatCodeBlockText,
  getYouTubeEmbedUrl,
  normalizeEditorHtml,
  richTextClassName,
  sanitizeRichTextMarkup,
  stripClipboardMarkers,
} from "@/lib/rich-text/sanitize";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { useImageUpload } from "@/lib/edgestore/use-image-upload";

type ActiveFormats = {
  bold: boolean;
  italic: boolean;
  orderedList: boolean;
  strikeThrough: boolean;
  underline: boolean;
  unorderedList: boolean;
  checklist: boolean;
  block: string;
};

const emptyActiveFormats: ActiveFormats = {
  bold: false,
  italic: false,
  orderedList: false,
  strikeThrough: false,
  underline: false,
  unorderedList: false,
  checklist: false,
  block: "p",
};

export type WikiLinkOption = {
  title: string;
  href: string;
  subtitle?: string;
};

type RichTextEditorProps = {
  value: string;
  onChange: (value: string) => void;
  minHeightClassName?: string;
  wikiLinkOptions?: WikiLinkOption[];
};

export function RichTextEditor({
  value,
  onChange,
  minHeightClassName = "min-h-56",
  wikiLinkOptions = [],
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const selectedCodeBlockRef = useRef<HTMLPreElement | null>(null);
  const selectedImageRef = useRef<HTMLImageElement | null>(null);
  const selectedLinkRef = useRef<HTMLAnchorElement | null>(null);
  const [activeFormats, setActiveFormats] = useState<ActiveFormats>(emptyActiveFormats);
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [imageWidth, setImageWidth] = useState("100");
  const [imageSizeDialogOpen, setImageSizeDialogOpen] = useState(false);
  const [imageWidthDraft, setImageWidthDraft] = useState("100");
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [editingExistingLink, setEditingExistingLink] = useState(false);
  const [linkText, setLinkText] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [youtubeDialogOpen, setYoutubeDialogOpen] = useState(false);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [codeDialogOpen, setCodeDialogOpen] = useState(false);
  const [codeTitleDialogOpen, setCodeTitleDialogOpen] = useState(false);
  const [codeTitle, setCodeTitle] = useState("");
  const [codeTitleDraft, setCodeTitleDraft] = useState("");
  const [codeText, setCodeText] = useState("");
  const [wikiLinkMenu, setWikiLinkMenu] = useState<{
    query: string;
    left: number;
    top: number;
  } | null>(null);
  const [wikiLinkActiveIndex, setWikiLinkActiveIndex] = useState(0);
  const [pastingImages, setPastingImages] = useState(false);
  const uploadImage = useImageUpload();
  const filteredWikiLinkOptions = useMemo(() => {
    const query = wikiLinkMenu?.query.trim().toLowerCase() ?? "";
    const options = query
      ? wikiLinkOptions.filter(
          (option) =>
            option.title.toLowerCase().includes(query) ||
            option.href.toLowerCase().includes(query) ||
            option.subtitle?.toLowerCase().includes(query),
        )
      : wikiLinkOptions;

    return options.slice(0, 8);
  }, [wikiLinkMenu?.query, wikiLinkOptions]);

  const saveCurrentSelection = useCallback(() => {
    if (typeof document === "undefined") return;
    const editor = editorRef.current;
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    if (!editor || !range) return;

    const container = range.commonAncestorContainer;
    if (editor.contains(container.nodeType === Node.ELEMENT_NODE ? container : container.parentNode)) {
      savedRangeRef.current = range.cloneRange();
    }
  }, []);

  const restoreSavedSelection = useCallback(() => {
    const editor = editorRef.current;
    const range = savedRangeRef.current;
    const selection = window.getSelection();
    if (!editor || !range || !selection) {
      editor?.focus();
      return;
    }

    editor.focus();
    selection.removeAllRanges();
    selection.addRange(range);
  }, []);

  const updateActiveFormats = useCallback(() => {
    if (typeof document === "undefined") return;
    saveCurrentSelection();
    const block = String(document.queryCommandValue("formatBlock") || "p")
      .replace(/[<>]/g, "")
      .toLowerCase();
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : savedRangeRef.current;
    const container = range?.commonAncestorContainer;
    const element =
      container?.nodeType === Node.ELEMENT_NODE
        ? (container as Element)
        : container?.parentElement ?? null;
    const checklist = Boolean(element?.closest("ul[data-list='check']"));

    setActiveFormats({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      orderedList: document.queryCommandState("insertOrderedList"),
      strikeThrough: document.queryCommandState("strikeThrough"),
      underline: document.queryCommandState("underline"),
      unorderedList: document.queryCommandState("insertUnorderedList"),
      checklist,
      block,
    });
  }, [saveCurrentSelection]);

  const emitChange = useCallback(() => {
    const nextValue = normalizeEditorHtml(editorRef.current?.innerHTML ?? "");
    onChange(nextValue);
    updateActiveFormats();
  }, [onChange, updateActiveFormats]);

  const runCommand = useCallback(
    (command: string, commandValue?: string) => {
      restoreSavedSelection();
      document.execCommand(command, false, commandValue);
      emitChange();
    },
    [emitChange, restoreSavedSelection],
  );

  const insertHtml = useCallback(
    (html: string) => {
      restoreSavedSelection();
      document.execCommand("insertHTML", false, sanitizeRichTextMarkup(html));
      emitChange();
    },
    [emitChange, restoreSavedSelection],
  );

  function getWikiLinkTriggerRange(sourceRange?: Range | null) {
    const editor = editorRef.current;
    const range = sourceRange ?? savedRangeRef.current;
    if (!editor || !range?.collapsed || range.startContainer.nodeType !== Node.TEXT_NODE) return null;
    if (!editor.contains(range.startContainer)) return null;

    const textNode = range.startContainer;
    const textBeforeCaret = textNode.textContent?.slice(0, range.startOffset) ?? "";
    const match = textBeforeCaret.match(/(^|[\s(])@([^\n@]{0,60})$/);
    if (!match) return null;

    const query = match[2] ?? "";
    const triggerRange = range.cloneRange();
    triggerRange.setStart(textNode, textBeforeCaret.length - query.length - 1);
    triggerRange.setEnd(textNode, range.startOffset);

    return { range: triggerRange, query: query.trim() };
  }

  function updateWikiLinkMenu() {
    if (!wikiLinkOptions.length) {
      setWikiLinkMenu(null);
      return;
    }

    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : savedRangeRef.current;
    const trigger = getWikiLinkTriggerRange(range);
    if (!trigger) {
      setWikiLinkMenu(null);
      return;
    }

    const rect = trigger.range.getBoundingClientRect();
    const hasMatches = wikiLinkOptions.some((option) => {
      const query = trigger.query.toLowerCase();
      return (
        !query ||
        option.title.toLowerCase().includes(query) ||
        option.href.toLowerCase().includes(query) ||
        option.subtitle?.toLowerCase().includes(query)
      );
    });
    if (!hasMatches) {
      setWikiLinkMenu(null);
      return;
    }

    setWikiLinkActiveIndex(0);
    setWikiLinkMenu({
      query: trigger.query,
      left: Math.max(8, rect.left),
      top: rect.bottom + 6,
    });
  }

  function insertWikiLink(option: WikiLinkOption) {
    const trigger = getWikiLinkTriggerRange(savedRangeRef.current);
    if (!trigger) return;

    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(trigger.range);
    document.execCommand(
      "insertHTML",
      false,
      sanitizeRichTextMarkup(
        `<a href="${escapeHtml(option.href)}" data-wiki-link="true">${escapeHtml(option.title)}</a>&nbsp;`,
      ),
    );
    setWikiLinkMenu(null);
    emitChange();
  }

  const getSelectedCodeBlock = useCallback(() => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : savedRangeRef.current;
    if (!editor || !range) return null;

    const container = range.commonAncestorContainer;
    const element =
      container.nodeType === Node.ELEMENT_NODE ? (container as Element) : container.parentElement;
    const codeBlock = element?.closest("pre");
    return codeBlock && editor.contains(codeBlock) ? codeBlock : null;
  }, []);

  const getSelectedElement = useCallback(() => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : savedRangeRef.current;
    if (!editor || !range) return null;
    const container = range.commonAncestorContainer;
    const element =
      container.nodeType === Node.ELEMENT_NODE ? (container as Element) : container.parentElement;
    return element && editor.contains(element) ? element : null;
  }, []);

  const getSelectedImage = useCallback(() => {
    const editor = editorRef.current;
    const selected = selectedImageRef.current;
    if (selected && editor?.contains(selected)) return selected;
    const element = getSelectedElement();
    const image = element?.closest("img");
    return image && editor?.contains(image) ? image : null;
  }, [getSelectedElement]);

  const getSelectedLink = useCallback(() => {
    const editor = editorRef.current;
    const selected = selectedLinkRef.current;
    if (selected && editor?.contains(selected)) return selected;
    const element = getSelectedElement();
    const link = element?.closest("a");
    return link && editor?.contains(link) ? link : null;
  }, [getSelectedElement]);

  function normalizeLinkUrl(value: string) {
    const rawUrl = value.trim();
    if (!rawUrl) return "";
    if (/^\/wiki(?:\/[a-z0-9_/-]+)?$/i.test(rawUrl)) return rawUrl;
    const withProtocol = /^[a-z][a-z0-9+.-]*:/i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    try {
      const url = new URL(withProtocol);
      return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : "";
    } catch {
      return "";
    }
  }

  function setAlignmentAttributes(element: Element, alignment: "left" | "center" | "right") {
    element.setAttribute("data-align", alignment);
    if (element instanceof HTMLElement) {
      if (element.tagName.toLowerCase() === "table" || element.tagName.toLowerCase() === "pre") {
        element.style.marginLeft = alignment === "right" || alignment === "center" ? "auto" : "0";
        element.style.marginRight = alignment === "left" || alignment === "center" ? "auto" : "0";
      } else {
        element.style.textAlign = alignment;
      }
    }
  }

  function applyAlignment(alignment: "left" | "center" | "right") {
    restoreSavedSelection();
    const selected = getSelectedElement();
    const selectedImage = getSelectedImage();
    const target =
      selectedImage?.closest("figure") ??
      selectedImage ??
      selected?.closest("figure, table, pre, blockquote, h2, h3, h4, p, li, div") ??
      null;
    if (!target || !editorRef.current?.contains(target)) {
      toast.error("Click inside the content you want to align first.");
      return;
    }

    setAlignmentAttributes(target, alignment);
    emitChange();
  }

  function applyParagraphBlock() {
    restoreSavedSelection();
    const editor = editorRef.current;
    const selected = getSelectedElement();
    const block = selected?.closest("h2, h3, h4, blockquote, div");

    if (editor && block && editor.contains(block) && block !== editor) {
      const paragraph = document.createElement("p");
      const align = block.getAttribute("data-align");
      while (block.firstChild) {
        paragraph.appendChild(block.firstChild);
      }
      if (align) {
        paragraph.setAttribute("data-align", align);
        paragraph.setAttribute("style", `text-align:${align};`);
      }
      block.replaceWith(paragraph);

      const range = document.createRange();
      range.selectNodeContents(paragraph);
      range.collapse(false);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      savedRangeRef.current = range.cloneRange();
      emitChange();
      return;
    }

    runCommand("formatBlock", "p");
  }

  function normalizeWidthInput(value: string) {
    const width = Number.parseInt(value, 10);
    if (!Number.isFinite(width)) return "100";
    return String(Math.max(10, Math.min(100, width)));
  }

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const nextHtml = sanitizeRichTextMarkup(value);
    if (editor.innerHTML !== nextHtml && document.activeElement !== editor) {
      editor.innerHTML = nextHtml;
    }
  }, [value]);

  useEffect(() => {
    document.addEventListener("selectionchange", updateActiveFormats);
    return () => document.removeEventListener("selectionchange", updateActiveFormats);
  }, [updateActiveFormats]);

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (wikiLinkMenu && filteredWikiLinkOptions.length) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setWikiLinkActiveIndex((index) => (index + 1) % filteredWikiLinkOptions.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setWikiLinkActiveIndex(
          (index) => (index - 1 + filteredWikiLinkOptions.length) % filteredWikiLinkOptions.length,
        );
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        const option = filteredWikiLinkOptions[wikiLinkActiveIndex] ?? filteredWikiLinkOptions[0];
        if (option) insertWikiLink(option);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setWikiLinkMenu(null);
        return;
      }
    }

    const modifier = event.ctrlKey || event.metaKey;
    if (!modifier) {
      if (event.key === "Enter" && !event.shiftKey) {
        const checklistItem = getSelectedElement()?.closest<HTMLLIElement>("ul[data-list='check'] > li");
        if (checklistItem) {
          event.preventDefault();
          if (isEmptyListItem(checklistItem)) {
            exitChecklistAtItem(checklistItem);
          } else {
            insertEmptyChecklistItem(checklistItem);
          }
          emitChange();
          return;
        }
      }
      return;
    }

    const key = event.key.toLowerCase();
    if (key === "b" || key === "i" || key === "u") {
      event.preventDefault();
      runCommand(key === "b" ? "bold" : key === "i" ? "italic" : "underline");
    }
  }

  async function uploadAndInsertPastedImages(files: File[]) {
    if (!files.length) return;
    setPastingImages(true);

    try {
      for (const file of files) {
        const url = await uploadImage(file, "wiki");
        insertHtml(`<figure><img src="${escapeHtml(url)}" alt="" data-width="100"></figure>`);
      }
      toast.success(files.length === 1 ? "Image pasted." : `${files.length} images pasted.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Image paste upload failed.");
    } finally {
      setPastingImages(false);
    }
  }

  function handlePaste(event: ReactClipboardEvent<HTMLDivElement>) {
    const pastedImages = Array.from(event.clipboardData.items)
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter((file): file is File => Boolean(file));

    if (pastedImages.length) {
      event.preventDefault();
      saveCurrentSelection();
      void uploadAndInsertPastedImages(pastedImages);
      return;
    }

    event.preventDefault();
    const html = event.clipboardData.getData("text/html");
    const text = stripClipboardMarkers(event.clipboardData.getData("text/plain"));
    const nextHtml = html
      ? sanitizeRichTextMarkup(html)
      : escapeHtml(text).replace(/\r?\n/g, "<br>");
    document.execCommand("insertHTML", false, nextHtml);
    emitChange();
  }

  function insertImage() {
    if (!imageUrl.trim()) return;
    const width = normalizeWidthInput(imageWidth);
    insertHtml(`<figure><img src="${imageUrl.trim()}" alt="" data-width="${width}"></figure>`);
    setImageUrl("");
    setImageWidth("100");
    setImageDialogOpen(false);
  }

  function openLinkDialog() {
    restoreSavedSelection();
    const link = getSelectedLink();
    selectedLinkRef.current = link;
    setEditingExistingLink(Boolean(link));
    setLinkText(link?.textContent ?? savedRangeRef.current?.toString() ?? "");
    setLinkUrl(link?.getAttribute("href") ?? "");
    setLinkDialogOpen(true);
  }

  function saveLink() {
    const url = normalizeLinkUrl(linkUrl);
    if (!url) {
      toast.error("Enter a valid http or https link.");
      return;
    }

    const text = linkText.trim();
    const existingLink = selectedLinkRef.current;
    if (existingLink && editorRef.current?.contains(existingLink)) {
      existingLink.setAttribute("href", url);
      if (url.startsWith("/wiki")) {
        existingLink.setAttribute("data-wiki-link", "true");
        existingLink.removeAttribute("target");
        existingLink.removeAttribute("rel");
      } else {
        existingLink.removeAttribute("data-wiki-link");
        existingLink.setAttribute("target", "_blank");
        existingLink.setAttribute("rel", "noreferrer");
      }
      if (text) existingLink.textContent = text;
      emitChange();
      setLinkDialogOpen(false);
      selectedLinkRef.current = null;
      toast.success("Link updated.");
      return;
    }

    const selectedText = savedRangeRef.current?.toString().trim() ?? "";
    const linkLabel = text || selectedText;
    if (!linkLabel) {
      toast.error("Enter link text or highlight text first.");
      return;
    }

    insertHtml(
      url.startsWith("/wiki")
        ? `<a href="${escapeHtml(url)}" data-wiki-link="true">${escapeHtml(linkLabel)}</a>`
        : `<a href="${escapeHtml(url)}">${escapeHtml(linkLabel)}</a>`,
    );
    setLinkText("");
    setLinkUrl("");
    setLinkDialogOpen(false);
  }

  function insertYoutube() {
    const embedUrl = getYouTubeEmbedUrl(youtubeUrl);
    if (!embedUrl) {
      toast.error("Enter a valid YouTube URL.");
      return;
    }
    insertHtml(`<figure><iframe src="${embedUrl}"></iframe></figure>`);
    setYoutubeUrl("");
    setYoutubeDialogOpen(false);
  }

  function insertCodeBlock() {
    const code = codeText.trimEnd();
    if (!code.trim()) {
      toast.error("Enter code to insert.");
      return;
    }

    const title = codeTitle.trim();
    const titleAttr = title ? ` data-title="${escapeHtml(title)}"` : "";
    insertHtml(`<pre${titleAttr}><code>${formatCodeBlockText(code)}</code></pre><p><br></p>`);
    setCodeTitle("");
    setCodeText("");
    setCodeDialogOpen(false);
  }

  function removeSelectedCodeBlock() {
    restoreSavedSelection();
    const codeBlock = getSelectedCodeBlock();
    if (!codeBlock) {
      toast.error("Click inside a code block first.");
      return;
    }

    codeBlock.remove();
    emitChange();
    toast.success("Code block removed.");
  }

  function openCodeTitleDialog() {
    restoreSavedSelection();
    const codeBlock = getSelectedCodeBlock();
    if (!codeBlock) {
      toast.error("Click inside a code block first.");
      return;
    }

    selectedCodeBlockRef.current = codeBlock;
    setCodeTitleDraft(codeBlock.getAttribute("data-title") ?? "");
    setCodeTitleDialogOpen(true);
  }

  function saveCodeBlockTitle() {
    const codeBlock = selectedCodeBlockRef.current ?? getSelectedCodeBlock();
    if (!codeBlock) {
      toast.error("Click inside a code block first.");
      return;
    }

    const title = codeTitleDraft.trim();
    if (title) {
      codeBlock.setAttribute("data-title", title);
    } else {
      codeBlock.removeAttribute("data-title");
    }
    emitChange();
    setCodeTitleDialogOpen(false);
    selectedCodeBlockRef.current = null;
    toast.success("Code title updated.");
  }

  function openImageSizeDialog() {
    restoreSavedSelection();
    const image = getSelectedImage();
    if (!image) {
      toast.error("Click an image first.");
      return;
    }

    selectedImageRef.current = image;
    setImageWidthDraft(image.getAttribute("data-width") ?? "100");
    setImageSizeDialogOpen(true);
  }

  function saveImageSize() {
    const image = selectedImageRef.current ?? getSelectedImage();
    if (!image) {
      toast.error("Click an image first.");
      return;
    }

    const width = normalizeWidthInput(imageWidthDraft);
    image.setAttribute("data-width", width);
    image.setAttribute("style", `width:${width}%;max-width:100%;height:auto;`);
    emitChange();
    setImageSizeDialogOpen(false);
    selectedImageRef.current = null;
    toast.success("Image size updated.");
  }

  function insertTable() {
    insertHtml(
      `<table><thead><tr><th>Heading</th><th>Heading</th><th>Heading</th></tr></thead>` +
        `<tbody><tr><td>Cell</td><td>Cell</td><td>Cell</td></tr><tr><td>Cell</td><td>Cell</td><td>Cell</td></tr></tbody></table>`,
    );
  }

  function isEmptyListItem(item: HTMLLIElement) {
    return !item.textContent?.replace(/\u00a0/g, " ").replace(/\u200B/g, "").trim();
  }

  function placeCaretInElement(element: HTMLElement, atStart = false) {
    const range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(atStart);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    savedRangeRef.current = range.cloneRange();
  }

  function placeCaretInListItem(item: HTMLLIElement) {
    placeCaretInElement(item);
  }

  function exitChecklistAtItem(checklistItem: HTMLLIElement) {
    const list = checklistItem.closest("ul[data-list='check']");
    if (!list || !editorRef.current?.contains(list)) return;

    const isOnlyItem = list.querySelectorAll(":scope > li").length === 1;
    checklistItem.remove();

    const paragraph = document.createElement("p");
    paragraph.innerHTML = "<br>";

    if (isOnlyItem) {
      list.replaceWith(paragraph);
    } else {
      list.after(paragraph);
    }

    placeCaretInElement(paragraph);
  }

  function insertEmptyChecklistItem(afterItem?: HTMLLIElement | null) {
    const item = document.createElement("li");
    item.innerHTML = "<br>";
    if (afterItem?.parentElement) {
      afterItem.after(item);
    } else {
      insertHtml(`<ul data-list="check"><li><br></li></ul>`);
      const list = editorRef.current?.querySelector("ul[data-list='check']");
      const createdItem = list?.querySelector("li");
      if (createdItem instanceof HTMLLIElement) {
        placeCaretInListItem(createdItem);
      }
      return;
    }
    placeCaretInListItem(item);
  }

  function applyChecklist() {
    restoreSavedSelection();
    const editor = editorRef.current;
    if (!editor) return;

    const selected = getSelectedElement();
    const existingList = selected?.closest("ul, ol");

    if (existingList?.matches("ul[data-list='check']")) {
      existingList.removeAttribute("data-list");
      emitChange();
      return;
    }

    if (existingList?.matches("ul")) {
      existingList.setAttribute("data-list", "check");
      emitChange();
      return;
    }

    if (existingList?.tagName.toLowerCase() === "ol") {
      document.execCommand("insertUnorderedList", false);
    } else if (!selected?.closest("ul[data-list='check']")) {
      document.execCommand("insertUnorderedList", false);
    }

    const list = getSelectedElement()?.closest("ul");
    if (list && editor.contains(list)) {
      list.setAttribute("data-list", "check");
      const item = list.querySelector("li");
      if (item instanceof HTMLLIElement && !item.textContent?.trim() && !item.querySelector("br")) {
        item.innerHTML = "<br>";
      }
      emitChange();
      return;
    }

    insertEmptyChecklistItem();
    emitChange();
  }

  return (
    <div className="rounded-md border border-input bg-background">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-2">
        <ToggleGroup variant="outline" size="sm" spacing={0} className="flex-wrap">
          <ToggleGroupItem
            aria-label="Bold"
            pressed={activeFormats.bold}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() => runCommand("bold")}
          >
            <strong>B</strong>
          </ToggleGroupItem>
          <ToggleGroupItem
            aria-label="Italic"
            pressed={activeFormats.italic}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() => runCommand("italic")}
          >
            <em>I</em>
          </ToggleGroupItem>
          <ToggleGroupItem
            aria-label="Underline"
            pressed={activeFormats.underline}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() => runCommand("underline")}
          >
            <span className="underline">U</span>
          </ToggleGroupItem>
          <ToggleGroupItem
            aria-label="Strikethrough"
            pressed={activeFormats.strikeThrough}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() => runCommand("strikeThrough")}
          >
            <span className="line-through">S</span>
          </ToggleGroupItem>
        </ToggleGroup>

        <Separator orientation="vertical" className="h-7" />

        <ToggleGroup variant="outline" size="sm" spacing={0} className="flex-wrap">
          <ToggleGroupItem
            aria-label="Bulleted list"
            pressed={activeFormats.unorderedList}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() => runCommand("insertUnorderedList")}
          >
            Bullets
          </ToggleGroupItem>
          <ToggleGroupItem
            aria-label="Numbered list"
            pressed={activeFormats.orderedList}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() => runCommand("insertOrderedList")}
          >
            1.
          </ToggleGroupItem>
          <ToggleGroupItem
            aria-label="Circular checklist"
            pressed={activeFormats.checklist}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={applyChecklist}
          >
            <CircleIcon />
          </ToggleGroupItem>
          <ToggleGroupItem
            aria-label="Separator"
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() => runCommand("insertHorizontalRule")}
          >
            Rule
          </ToggleGroupItem>
        </ToggleGroup>

        <Separator orientation="vertical" className="h-7" />

        <ToggleGroup variant="outline" size="sm" spacing={0} className="flex-wrap">
          <ToggleGroupItem
            aria-label="Paragraph"
            pressed={activeFormats.block === "p" || activeFormats.block === "div"}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={applyParagraphBlock}
          >
            P
          </ToggleGroupItem>
          <ToggleGroupItem
            aria-label="Heading 2"
            pressed={activeFormats.block === "h2"}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() => runCommand("formatBlock", "h2")}
          >
            H2
          </ToggleGroupItem>
          <ToggleGroupItem
            aria-label="Heading 3"
            pressed={activeFormats.block === "h3"}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() => runCommand("formatBlock", "h3")}
          >
            H3
          </ToggleGroupItem>
          <ToggleGroupItem
            aria-label="Quote"
            pressed={activeFormats.block === "blockquote"}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() => runCommand("formatBlock", "blockquote")}
          >
            Quote
          </ToggleGroupItem>
        </ToggleGroup>

        <Separator orientation="vertical" className="h-7" />

        <Button
          type="button"
          variant="outline"
          size="sm"
          onMouseDown={(event) => {
            event.preventDefault();
            saveCurrentSelection();
          }}
          onClick={openLinkDialog}
        >
          <LinkIcon />
          Link
        </Button>

        <Separator orientation="vertical" className="h-7" />

        <ToggleGroup variant="outline" size="sm" spacing={0} className="flex-wrap">
          <ToggleGroupItem
            aria-label="Align left"
            onMouseDown={(event) => {
              event.preventDefault();
              saveCurrentSelection();
            }}
            onPressedChange={() => applyAlignment("left")}
          >
            <AlignLeftIcon />
          </ToggleGroupItem>
          <ToggleGroupItem
            aria-label="Align center"
            onMouseDown={(event) => {
              event.preventDefault();
              saveCurrentSelection();
            }}
            onPressedChange={() => applyAlignment("center")}
          >
            <AlignCenterIcon />
          </ToggleGroupItem>
          <ToggleGroupItem
            aria-label="Align right"
            onMouseDown={(event) => {
              event.preventDefault();
              saveCurrentSelection();
            }}
            onPressedChange={() => applyAlignment("right")}
          >
            <AlignRightIcon />
          </ToggleGroupItem>
        </ToggleGroup>

        <Separator orientation="vertical" className="h-7" />

        <Button
          type="button"
          variant="outline"
          size="sm"
          onMouseDown={(event) => {
            event.preventDefault();
            saveCurrentSelection();
          }}
          onClick={() => setImageDialogOpen(true)}
        >
          <ImageIcon />
          Image
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onMouseDown={(event) => {
            event.preventDefault();
            saveCurrentSelection();
          }}
          onClick={openImageSizeDialog}
        >
          <Maximize2Icon />
          Image size
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onMouseDown={(event) => {
            event.preventDefault();
            saveCurrentSelection();
          }}
          onClick={() => setYoutubeDialogOpen(true)}
        >
          <PlayIcon />
          YouTube
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onMouseDown={(event) => {
            event.preventDefault();
            saveCurrentSelection();
          }}
          onClick={() => setCodeDialogOpen(true)}
        >
          <Code2Icon />
          Code
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onMouseDown={(event) => {
            event.preventDefault();
            saveCurrentSelection();
          }}
          onClick={openCodeTitleDialog}
        >
          <PencilIcon />
          Code title
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onMouseDown={(event) => {
            event.preventDefault();
            saveCurrentSelection();
          }}
          onClick={removeSelectedCodeBlock}
        >
          <Trash2Icon />
          Remove code
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onMouseDown={(event) => {
            event.preventDefault();
            saveCurrentSelection();
          }}
          onClick={insertTable}
        >
          <Table2Icon />
          Table
        </Button>
      </div>

      {pastingImages ? (
        <p className="text-xs text-muted-foreground">Uploading pasted image to EdgeStore...</p>
      ) : null}

      <div
        ref={editorRef}
        className={cn(
          richTextClassName,
          "max-h-[34rem] overflow-y-auto px-3 py-2 text-sm leading-relaxed outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          minHeightClassName,
        )}
        contentEditable
        role="textbox"
        aria-multiline="true"
        suppressContentEditableWarning
        onInput={() => {
          emitChange();
          updateWikiLinkMenu();
        }}
        onBlur={() => {
          emitChange();
          window.setTimeout(() => setWikiLinkMenu(null), 120);
        }}
        onFocus={updateActiveFormats}
        onKeyUp={() => {
          saveCurrentSelection();
          updateWikiLinkMenu();
        }}
        onKeyDown={handleKeyDown}
        onClick={(event) => {
          selectedImageRef.current =
            event.target instanceof HTMLImageElement ? event.target : null;
          updateWikiLinkMenu();
        }}
        onMouseUp={saveCurrentSelection}
        onPaste={handlePaste}
      />

      {wikiLinkMenu && filteredWikiLinkOptions.length ? (
        <div
          className="fixed z-50 w-72 overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-md"
          style={{ left: wikiLinkMenu.left, top: wikiLinkMenu.top }}
          role="listbox"
        >
          <div className="border-b border-border px-3 py-2 text-xs text-muted-foreground">
            Link a Wiki page
          </div>
          {filteredWikiLinkOptions.map((option, index) => (
            <button
              key={option.href}
              type="button"
              className={cn(
                "flex w-full flex-col gap-0.5 px-3 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground",
                index === wikiLinkActiveIndex && "bg-accent text-accent-foreground",
              )}
              onMouseDown={(event) => {
                event.preventDefault();
                insertWikiLink(option);
              }}
              role="option"
              aria-selected={index === wikiLinkActiveIndex}
            >
              <span className="font-medium">{option.title}</span>
              {option.subtitle ? (
                <span className="text-xs text-muted-foreground">{option.subtitle}</span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}

      <Dialog open={imageDialogOpen} onOpenChange={setImageDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert image</DialogTitle>
            <DialogDescription>Upload an image to EdgeStore or paste an image URL.</DialogDescription>
          </DialogHeader>
          <ImageUrlOrUpload value={imageUrl} onChange={setImageUrl} folder="wiki" />
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="rich-text-image-width">
              Width percentage
            </label>
            <Input
              id="rich-text-image-width"
              type="number"
              min={10}
              max={100}
              value={imageWidth}
              onChange={(event) => setImageWidth(event.target.value)}
              placeholder="100"
            />
          </div>
          <Button type="button" onClick={insertImage} disabled={!imageUrl.trim()}>
            Insert image
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog
        open={imageSizeDialogOpen}
        onOpenChange={(open) => {
          setImageSizeDialogOpen(open);
          if (!open) selectedImageRef.current = null;
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit image size</DialogTitle>
            <DialogDescription>
              Click an image, then set its width as a percentage of the content area.
            </DialogDescription>
          </DialogHeader>
          <Input
            type="number"
            min={10}
            max={100}
            value={imageWidthDraft}
            onChange={(event) => setImageWidthDraft(event.target.value)}
            placeholder="100"
          />
          <Button type="button" onClick={saveImageSize}>
            Save image size
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog
        open={linkDialogOpen}
        onOpenChange={(open) => {
          setLinkDialogOpen(open);
          if (!open) {
            selectedLinkRef.current = null;
            setEditingExistingLink(false);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingExistingLink ? "Edit hyperlink" : "Insert hyperlink"}</DialogTitle>
            <DialogDescription>
              Highlight text before opening this dialog, or enter both text and a link.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={linkText}
            onChange={(event) => setLinkText(event.target.value)}
            placeholder="Link text"
          />
          <Input
            value={linkUrl}
            onChange={(event) => setLinkUrl(event.target.value)}
            placeholder="https://example.com or /wiki/page"
          />
          <Button type="button" onClick={saveLink} disabled={!linkUrl.trim()}>
            Save link
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={youtubeDialogOpen} onOpenChange={setYoutubeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Embed YouTube video</DialogTitle>
            <DialogDescription>Paste a YouTube, youtu.be, Shorts, or embed URL.</DialogDescription>
          </DialogHeader>
          <Input
            value={youtubeUrl}
            onChange={(event) => setYoutubeUrl(event.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
          />
          <Button type="button" onClick={insertYoutube}>
            Insert video
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={codeDialogOpen} onOpenChange={setCodeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert code block</DialogTitle>
            <DialogDescription>
              Paste the code or command text. It will render as a copyable card.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={codeTitle}
            onChange={(event) => setCodeTitle(event.target.value)}
            placeholder="Code title, e.g. server.cfg"
          />
          <Textarea
            value={codeText}
            onChange={(event) => setCodeText(event.target.value)}
            placeholder="Paste code here..."
            className="min-h-40 font-mono"
          />
          <Button type="button" onClick={insertCodeBlock} disabled={!codeText.trim()}>
            Insert code block
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog
        open={codeTitleDialogOpen}
        onOpenChange={(open) => {
          setCodeTitleDialogOpen(open);
          if (!open) selectedCodeBlockRef.current = null;
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit code title</DialogTitle>
            <DialogDescription>
              Click inside a code block, then update the title shown above the code.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={codeTitleDraft}
            onChange={(event) => setCodeTitleDraft(event.target.value)}
            placeholder="Code title, e.g. server.cfg"
          />
          <Button type="button" onClick={saveCodeBlockTitle}>
            Save code title
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
