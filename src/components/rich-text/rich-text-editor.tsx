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

type SelectedTabsState = {
  activeLabel: string;
  count: number;
};

type SelectedTableState = {
  cellColor: string;
  columns: number;
  rows: number;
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
  const selectedTabsBlockRef = useRef<HTMLDivElement | null>(null);
  const selectedTableCellRef = useRef<HTMLTableCellElement | null>(null);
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
  const [tabsBlockState, setTabsBlockState] = useState<SelectedTabsState | null>(null);
  const [tabNameDialogOpen, setTabNameDialogOpen] = useState(false);
  const [tabNameDraft, setTabNameDraft] = useState("");
  const [tableState, setTableState] = useState<SelectedTableState | null>(null);
  const [tableCellColorDraft, setTableCellColorDraft] = useState("#fff7cc");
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

  function isTabsStructuralElement(element: Element) {
    return (
      element.hasAttribute("data-tabs") ||
      element.hasAttribute("data-tab-list") ||
      element.hasAttribute("data-tab-trigger") ||
      element.hasAttribute("data-tab-panels") ||
      element.hasAttribute("data-tab-panel")
    );
  }

  function tabIndexFromElement(element: Element | null) {
    if (!element) return 0;
    const index = Number.parseInt(element.getAttribute("data-tab-index") ?? "0", 10);
    return Number.isFinite(index) && index >= 0 ? index : 0;
  }

  function tabsParts(block: HTMLDivElement) {
    const list = block.querySelector<HTMLDivElement>(":scope > div[data-tab-list='true']");
    const panelsRoot = block.querySelector<HTMLDivElement>(":scope > div[data-tab-panels='true']");
    return {
      list,
      panelsRoot,
      triggers: Array.from(list?.querySelectorAll<HTMLDivElement>(":scope > div[data-tab-trigger='true']") ?? []),
      panels: Array.from(panelsRoot?.querySelectorAll<HTMLDivElement>(":scope > div[data-tab-panel='true']") ?? []),
    };
  }

  function normalizeTabsBlock(block: HTMLDivElement) {
    const { triggers, panels } = tabsParts(block);
    const tabCount = Math.min(triggers.length, panels.length);
    if (!tabCount) return;

    let activeIndex = triggers.findIndex((trigger) => trigger.getAttribute("data-active") === "true");
    if (activeIndex < 0 || activeIndex >= tabCount) {
      activeIndex = panels.findIndex((panel) => panel.getAttribute("data-active") === "true");
    }
    if (activeIndex < 0 || activeIndex >= tabCount) activeIndex = 0;

    triggers.forEach((trigger, index) => {
      trigger.setAttribute("data-tab-index", String(index));
      trigger.setAttribute("contenteditable", "false");
      if (index === activeIndex) {
        trigger.setAttribute("data-active", "true");
      } else {
        trigger.removeAttribute("data-active");
      }
    });

    panels.forEach((panel, index) => {
      panel.setAttribute("data-tab-index", String(index));
      if (!panel.innerHTML.trim()) panel.innerHTML = "<p><br></p>";
      if (index === activeIndex) {
        panel.setAttribute("data-active", "true");
      } else {
        panel.removeAttribute("data-active");
      }
    });
  }

  function getSelectedTabsBlock() {
    const editor = editorRef.current;
    const selected = selectedTabsBlockRef.current;
    if (selected && editor?.contains(selected)) return selected;
    const element = getSelectedElement();
    const block = element?.closest<HTMLDivElement>("div[data-tabs='true']");
    return block && editor?.contains(block) ? block : null;
  }

  function updateSelectedTabsState(block = getSelectedTabsBlock()) {
    const editor = editorRef.current;
    if (!block || !editor?.contains(block)) {
      selectedTabsBlockRef.current = null;
      setTabsBlockState(null);
      return;
    }

    normalizeTabsBlock(block);
    selectedTabsBlockRef.current = block;
    const { triggers } = tabsParts(block);
    const activeTrigger =
      triggers.find((trigger) => trigger.getAttribute("data-active") === "true") ?? triggers[0] ?? null;
    setTabsBlockState({
      activeLabel: activeTrigger?.textContent?.trim() || "Tab",
      count: triggers.length,
    });
  }

  function setActiveTab(block: HTMLDivElement, tabIndex: number, moveCaret = false) {
    const { triggers, panels } = tabsParts(block);
    const safeIndex = Math.max(0, Math.min(tabIndex, Math.min(triggers.length, panels.length) - 1));

    triggers.forEach((trigger, index) => {
      if (index === safeIndex) {
        trigger.setAttribute("data-active", "true");
      } else {
        trigger.removeAttribute("data-active");
      }
    });

    panels.forEach((panel, index) => {
      if (index === safeIndex) {
        panel.setAttribute("data-active", "true");
      } else {
        panel.removeAttribute("data-active");
      }
    });

    selectedTabsBlockRef.current = block;
    updateSelectedTabsState(block);
    if (moveCaret) {
      const panel = panels[safeIndex];
      if (panel) placeCaretInElement(panel, true);
    }
  }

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

  function getSelectedTableCell() {
    const editor = editorRef.current;
    const selected = selectedTableCellRef.current;
    if (selected && editor?.contains(selected)) return selected;
    const element = getSelectedElement();
    const cell = element?.closest<HTMLTableCellElement>("td, th");
    return cell && editor?.contains(cell) ? cell : null;
  }

  function updateSelectedTableState(cell = getSelectedTableCell()) {
    const editor = editorRef.current;
    if (!cell || !editor?.contains(cell)) {
      selectedTableCellRef.current = null;
      setTableState(null);
      return;
    }

    const table = cell.closest("table");
    if (!table || !editor.contains(table)) {
      selectedTableCellRef.current = null;
      setTableState(null);
      return;
    }

    selectedTableCellRef.current = cell;
    const rows = Array.from(table.querySelectorAll("tr"));
    const columns = Math.max(...rows.map((row) => row.cells.length), 0);
    const cellColor = cell.getAttribute("data-cell-color") || "#fff7cc";
    setTableCellColorDraft(cellColor);
    setTableState({ cellColor, columns, rows: rows.length });
  }

  function tableEditContext() {
    const editor = editorRef.current;
    const cell = getSelectedTableCell();
    const row = cell?.parentElement instanceof HTMLTableRowElement ? cell.parentElement : null;
    const table = cell?.closest("table") ?? null;
    if (!editor || !cell || !row || !table || !editor.contains(table)) return null;
    return { cell, row, table };
  }

  function createTableCell(source: HTMLTableCellElement) {
    const cell = document.createElement(source.tagName.toLowerCase() === "th" ? "th" : "td");
    cell.innerHTML = "<br>";
    return cell;
  }

  function addTableRow() {
    const context = tableEditContext();
    if (!context) {
      toast.error("Click inside a table cell first.");
      return;
    }

    const row = document.createElement("tr");
    const sourceCells = Array.from(context.row.cells);
    if (!sourceCells.length) {
      row.appendChild(document.createElement("td")).innerHTML = "<br>";
    } else {
      sourceCells.forEach((cell) => row.appendChild(createTableCell(cell)));
    }
    context.row.after(row);
    const firstCell = row.cells[0];
    if (firstCell) {
      selectedTableCellRef.current = firstCell;
      placeCaretInElement(firstCell, true);
    }
    emitChange();
    updateSelectedTableState(firstCell ?? context.cell);
  }

  function removeTableRow() {
    const context = tableEditContext();
    if (!context) {
      toast.error("Click inside a table cell first.");
      return;
    }

    const rows = Array.from(context.table.querySelectorAll("tr"));
    if (rows.length <= 1) {
      toast.error("A table needs at least one row.");
      return;
    }

    const rowIndex = rows.indexOf(context.row);
    const nextRow = rows[rowIndex + 1] ?? rows[rowIndex - 1] ?? null;
    context.row.remove();
    const nextCell = nextRow?.cells[Math.min(context.cell.cellIndex, nextRow.cells.length - 1)] ?? null;
    if (nextCell) {
      selectedTableCellRef.current = nextCell;
      placeCaretInElement(nextCell, true);
    }
    emitChange();
    updateSelectedTableState(nextCell);
  }

  function addTableColumn() {
    const context = tableEditContext();
    if (!context) {
      toast.error("Click inside a table cell first.");
      return;
    }

    const columnIndex = Math.max(0, context.cell.cellIndex);
    const rows = Array.from(context.table.querySelectorAll("tr"));
    let insertedCell: HTMLTableCellElement | null = null;

    rows.forEach((row) => {
      const sourceCell =
        row.cells[Math.min(columnIndex, row.cells.length - 1)] ??
        context.cell;
      const cell = createTableCell(sourceCell);
      const anchor = row.cells[columnIndex] ?? row.cells[row.cells.length - 1] ?? null;
      if (anchor) {
        anchor.after(cell);
      } else {
        row.appendChild(cell);
      }
      if (row === context.row) insertedCell = cell;
    });

    if (insertedCell) {
      selectedTableCellRef.current = insertedCell;
      placeCaretInElement(insertedCell, true);
    }
    emitChange();
    updateSelectedTableState(insertedCell ?? context.cell);
  }

  function removeTableColumn() {
    const context = tableEditContext();
    if (!context) {
      toast.error("Click inside a table cell first.");
      return;
    }

    const columnIndex = Math.max(0, context.cell.cellIndex);
    const rows = Array.from(context.table.querySelectorAll("tr"));
    const columns = Math.max(...rows.map((row) => row.cells.length), 0);
    if (columns <= 1) {
      toast.error("A table needs at least one column.");
      return;
    }

    let nextCell: HTMLTableCellElement | null = null;
    rows.forEach((row) => {
      const cell = row.cells[columnIndex] ?? null;
      const fallback = row.cells[columnIndex + 1] ?? row.cells[columnIndex - 1] ?? null;
      if (row === context.row) nextCell = fallback;
      cell?.remove();
    });

    if (nextCell) {
      selectedTableCellRef.current = nextCell;
      placeCaretInElement(nextCell, true);
    }
    emitChange();
    updateSelectedTableState(nextCell);
  }

  function normalizeTableCellColor(value: string) {
    const color = value.trim().toLowerCase();
    return /^#[0-9a-f]{6}$/.test(color) ? color : "";
  }

  function applyTableCellColor() {
    const cell = getSelectedTableCell();
    const color = normalizeTableCellColor(tableCellColorDraft);
    if (!cell) {
      toast.error("Click inside a table cell first.");
      return;
    }
    if (!color) {
      toast.error("Choose a valid cell colour.");
      return;
    }

    cell.setAttribute("data-cell-color", color);
    cell.style.backgroundColor = color;
    selectedTableCellRef.current = cell;
    emitChange();
    updateSelectedTableState(cell);
  }

  function clearTableCellColor() {
    const cell = getSelectedTableCell();
    if (!cell) {
      toast.error("Click inside a table cell first.");
      return;
    }

    cell.removeAttribute("data-cell-color");
    cell.style.backgroundColor = "";
    selectedTableCellRef.current = cell;
    emitChange();
    updateSelectedTableState(cell);
  }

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

    if (editor && block && editor.contains(block) && block !== editor && !isTabsStructuralElement(block)) {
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

  function insertTabsBlock() {
    insertHtml(
      `<div data-tabs="true">` +
        `<div data-tab-list="true">` +
        `<div data-tab-trigger="true" data-tab-index="0" data-active="true">Tab 1</div>` +
        `<div data-tab-trigger="true" data-tab-index="1">Tab 2</div>` +
        `<div data-tab-trigger="true" data-tab-index="2">Tab 3</div>` +
        `</div>` +
        `<div data-tab-panels="true">` +
        `<div data-tab-panel="true" data-tab-index="0" data-active="true"><p>Tab 1 content...</p></div>` +
        `<div data-tab-panel="true" data-tab-index="1"><p>Tab 2 content...</p></div>` +
        `<div data-tab-panel="true" data-tab-index="2"><p>Tab 3 content...</p></div>` +
        `</div>` +
        `</div><p><br></p>`,
    );
  }

  function addTabToSelectedBlock() {
    const block = getSelectedTabsBlock();
    if (!block) {
      toast.error("Click inside a tabs block first.");
      return;
    }

    normalizeTabsBlock(block);
    const { list, panelsRoot, triggers } = tabsParts(block);
    if (!list || !panelsRoot) return;

    const nextIndex = triggers.length;
    const trigger = document.createElement("div");
    trigger.setAttribute("data-tab-trigger", "true");
    trigger.setAttribute("data-tab-index", String(nextIndex));
    trigger.setAttribute("contenteditable", "false");
    trigger.textContent = `Tab ${nextIndex + 1}`;

    const panel = document.createElement("div");
    panel.setAttribute("data-tab-panel", "true");
    panel.setAttribute("data-tab-index", String(nextIndex));
    panel.innerHTML = "<p><br></p>";

    list.appendChild(trigger);
    panelsRoot.appendChild(panel);
    setActiveTab(block, nextIndex, true);
    emitChange();
    toast.success("Tab added.");
  }

  function openRenameTabDialog() {
    const block = getSelectedTabsBlock();
    if (!block) {
      toast.error("Click inside a tabs block first.");
      return;
    }

    updateSelectedTabsState(block);
    const { triggers } = tabsParts(block);
    const activeTrigger =
      triggers.find((trigger) => trigger.getAttribute("data-active") === "true") ?? triggers[0] ?? null;
    setTabNameDraft(activeTrigger?.textContent?.trim() || "");
    setTabNameDialogOpen(true);
  }

  function saveTabName() {
    const block = getSelectedTabsBlock();
    if (!block) {
      toast.error("Click inside a tabs block first.");
      return;
    }

    const { triggers } = tabsParts(block);
    const activeTrigger =
      triggers.find((trigger) => trigger.getAttribute("data-active") === "true") ?? triggers[0] ?? null;
    if (!activeTrigger) return;

    activeTrigger.textContent = tabNameDraft.trim() || "Tab";
    emitChange();
    updateSelectedTabsState(block);
    setTabNameDialogOpen(false);
    toast.success("Tab renamed.");
  }

  function removeActiveTab() {
    const block = getSelectedTabsBlock();
    if (!block) {
      toast.error("Click inside a tabs block first.");
      return;
    }

    normalizeTabsBlock(block);
    const { triggers, panels } = tabsParts(block);
    if (triggers.length <= 1 || panels.length <= 1) {
      toast.error("A tabs block needs at least one tab.");
      return;
    }

    const activeIndex = Math.max(
      0,
      triggers.findIndex((trigger) => trigger.getAttribute("data-active") === "true"),
    );
    triggers[activeIndex]?.remove();
    panels[activeIndex]?.remove();
    normalizeTabsBlock(block);
    const nextIndex = Math.min(activeIndex, tabsParts(block).triggers.length - 1);
    setActiveTab(block, nextIndex, true);
    emitChange();
    toast.success("Tab removed.");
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
        <Button
          type="button"
          variant="outline"
          size="sm"
          onMouseDown={(event) => {
            event.preventDefault();
            saveCurrentSelection();
          }}
          onClick={insertTabsBlock}
        >
          Tabs
        </Button>
      </div>

      {tabsBlockState ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/30 px-3 py-2 text-xs">
          <span className="font-medium text-muted-foreground">
            Editing tabs: {tabsBlockState.activeLabel}
          </span>
          <Button type="button" variant="outline" size="sm" onMouseDown={(event) => event.preventDefault()} onClick={addTabToSelectedBlock}>
            Add tab
          </Button>
          <Button type="button" variant="outline" size="sm" onMouseDown={(event) => event.preventDefault()} onClick={openRenameTabDialog}>
            Rename tab
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={tabsBlockState.count <= 1}
            onMouseDown={(event) => event.preventDefault()}
            onClick={removeActiveTab}
          >
            Remove tab
          </Button>
        </div>
      ) : null}

      {tableState ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/30 px-3 py-2 text-xs">
          <span className="font-medium text-muted-foreground">
            Editing table: {tableState.rows} rows x {tableState.columns} columns
          </span>
          <label className="flex items-center gap-2 text-muted-foreground">
            Cell colour
            <Input
              type="color"
              value={tableCellColorDraft}
              onChange={(event) => setTableCellColorDraft(event.target.value)}
              className="h-8 w-12 p-1"
            />
          </label>
          <Button type="button" variant="outline" size="sm" onMouseDown={(event) => event.preventDefault()} onClick={applyTableCellColor}>
            Apply colour
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!tableState.cellColor}
            onMouseDown={(event) => event.preventDefault()}
            onClick={clearTableCellColor}
          >
            Clear colour
          </Button>
          <Button type="button" variant="outline" size="sm" onMouseDown={(event) => event.preventDefault()} onClick={addTableRow}>
            Add row
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={tableState.rows <= 1}
            onMouseDown={(event) => event.preventDefault()}
            onClick={removeTableRow}
          >
            Remove row
          </Button>
          <Button type="button" variant="outline" size="sm" onMouseDown={(event) => event.preventDefault()} onClick={addTableColumn}>
            Add column
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={tableState.columns <= 1}
            onMouseDown={(event) => event.preventDefault()}
            onClick={removeTableColumn}
          >
            Remove column
          </Button>
        </div>
      ) : null}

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
          const target = event.target;
          if (target instanceof HTMLElement) {
            const trigger = target.closest<HTMLDivElement>("div[data-tab-trigger='true']");
            const triggerBlock = trigger?.closest<HTMLDivElement>("div[data-tabs='true']");
            if (trigger && triggerBlock && editorRef.current?.contains(triggerBlock)) {
              event.preventDefault();
              setActiveTab(triggerBlock, tabIndexFromElement(trigger), true);
              emitChange();
              updateWikiLinkMenu();
              return;
            }

            const tabsBlock = target.closest<HTMLDivElement>("div[data-tabs='true']");
            updateSelectedTabsState(tabsBlock && editorRef.current?.contains(tabsBlock) ? tabsBlock : null);
            const tableCell = target.closest<HTMLTableCellElement>("td, th");
            updateSelectedTableState(
              tableCell && editorRef.current?.contains(tableCell) ? tableCell : null,
            );
          } else {
            updateSelectedTabsState(null);
            updateSelectedTableState(null);
          }
          updateWikiLinkMenu();
        }}
        onMouseUp={() => {
          saveCurrentSelection();
          updateSelectedTableState();
        }}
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

      <Dialog open={tabNameDialogOpen} onOpenChange={setTabNameDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename tab</DialogTitle>
            <DialogDescription>Update the label for the active tab in the selected tabs block.</DialogDescription>
          </DialogHeader>
          <Input
            value={tabNameDraft}
            onChange={(event) => setTabNameDraft(event.target.value)}
            placeholder="Tab name"
          />
          <Button type="button" onClick={saveTabName}>
            Save tab name
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
