"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  AlertTriangleIcon,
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
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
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
  selectedCells: number;
};

type TableSelectionState = {
  startRow: number;
  endRow: number;
  startColumn: number;
  endColumn: number;
};

type TableResizeHandle = {
  index: number;
  left: number;
  top: number;
  height: number;
};

type TableResizeState = {
  table: HTMLTableElement;
  columnIndex: number;
  startX: number;
  tableWidth: number;
  leftWidth: number;
  rightWidth: number;
};

type DropdownApplyScope = "cell" | "selection" | "row" | "column";
type AlertTone = "blue" | "green" | "yellow" | "red";

type TableDropdownMenuState = {
  options: string[];
  activeValue: string;
  left: number;
  top: number;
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
  const selectedTableRef = useRef<HTMLTableElement | null>(null);
  const tableSelectionAnchorRef = useRef<HTMLTableCellElement | null>(null);
  const tableResizeStateRef = useRef<TableResizeState | null>(null);
  const tableDropdownCellRef = useRef<HTMLTableCellElement | null>(null);
  const dropdownApplyScopeRef = useRef<DropdownApplyScope>("cell");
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
  const [alertDialogOpen, setAlertDialogOpen] = useState(false);
  const [alertTone, setAlertTone] = useState<AlertTone>("blue");
  const [alertTitle, setAlertTitle] = useState("Info");
  const [alertDescription, setAlertDescription] = useState("Add your alert details here.");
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
  const [tableSelection, setTableSelection] = useState<TableSelectionState | null>(null);
  const [tableResizeHandles, setTableResizeHandles] = useState<TableResizeHandle[]>([]);
  const [dropdownDialogOpen, setDropdownDialogOpen] = useState(false);
  const [dropdownOptionsDraft, setDropdownOptionsDraft] = useState("Option 1\nOption 2\nOption 3");
  const [dropdownDefaultDraft, setDropdownDefaultDraft] = useState("Option 1");
  const [tableDropdownMenu, setTableDropdownMenu] = useState<TableDropdownMenuState | null>(null);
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

  function animateTabPanel(panel: HTMLElement, direction: number) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    panel.animate(
      [
        { opacity: 0, transform: `translateY(${direction * 10}px)`, filter: "blur(2px)" },
        { opacity: 1, transform: "translateY(0)", filter: "blur(0)" },
      ],
      {
        duration: 260,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    );
  }

  function animateTabsHeight(block: HTMLElement, previousHeight: number) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const nextHeight = block.getBoundingClientRect().height;
    if (!previousHeight || !nextHeight || Math.abs(previousHeight - nextHeight) < 2) return;
    block.style.height = `${previousHeight}px`;
    block.style.overflow = "hidden";
    const animation = block.animate(
      [{ height: `${previousHeight}px` }, { height: `${nextHeight}px` }],
      {
        duration: 260,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    );
    block.style.height = `${nextHeight}px`;
    animation.finished
      .catch(() => undefined)
      .finally(() => {
        block.style.height = "";
        block.style.overflow = "";
      });
  }

  function setActiveTab(block: HTMLDivElement, tabIndex: number, moveCaret = false) {
    const { triggers, panels } = tabsParts(block);
    const safeIndex = Math.max(0, Math.min(tabIndex, Math.min(triggers.length, panels.length) - 1));
    const previousIndex = panels.findIndex((panel) => panel.getAttribute("data-active") === "true");
    const previousHeight = block.getBoundingClientRect().height;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;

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
    if (panels[safeIndex] && previousIndex !== safeIndex) {
      animateTabsHeight(block, previousHeight);
      animateTabPanel(panels[safeIndex], safeIndex > previousIndex ? 1 : -1);
      window.requestAnimationFrame(() => window.scrollTo(scrollX, scrollY));
    }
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

  function tableRows(table: HTMLTableElement) {
    return Array.from(table.querySelectorAll("tr"));
  }

  function tableColumnCount(table: HTMLTableElement) {
    return Math.max(...tableRows(table).map((row) => row.cells.length), 0);
  }

  function normalizePercent(value: number, min = 5, max = 95) {
    return Math.max(min, Math.min(max, value));
  }

  function formatPercent(value: number) {
    return normalizePercent(value).toFixed(2).replace(/\.?0+$/, "");
  }

  function parseColumnWidth(column: HTMLTableColElement | null, fallback: number) {
    const raw = column?.getAttribute("data-width") ?? column?.style.width ?? "";
    const width = Number.parseFloat(raw);
    return Number.isFinite(width) && width > 0 ? width : fallback;
  }

  function setColumnWidth(column: HTMLTableColElement, width: number) {
    const value = formatPercent(width);
    column.setAttribute("data-width", value);
    column.style.width = `${value}%`;
  }

  function ensureTableColgroup(table: HTMLTableElement) {
    const columns = tableColumnCount(table);
    let colgroup = table.querySelector<HTMLTableColElement>(":scope > colgroup");
    if (!colgroup) {
      colgroup = document.createElement("colgroup");
      table.insertBefore(colgroup, table.firstChild);
    }

    const existingColumns = Array.from(colgroup.querySelectorAll<HTMLTableColElement>(":scope > col"));
    const fallbackWidth = columns ? 100 / columns : 100;
    while (existingColumns.length < columns) {
      const column = document.createElement("col");
      setColumnWidth(column, fallbackWidth);
      colgroup.appendChild(column);
      existingColumns.push(column);
    }
    while (existingColumns.length > columns) {
      existingColumns.pop()?.remove();
    }

    const cols = Array.from(colgroup.querySelectorAll<HTMLTableColElement>(":scope > col"));
    if (cols.length) {
      const widths = cols.map((column) => parseColumnWidth(column, fallbackWidth));
      const total = widths.reduce((sum, width) => sum + width, 0) || 100;
      cols.forEach((column, index) => setColumnWidth(column, (widths[index] / total) * 100));
    }
    return colgroup;
  }

  function tableCellPosition(cell: HTMLTableCellElement) {
    const row = cell.parentElement instanceof HTMLTableRowElement ? cell.parentElement : null;
    const table = cell.closest("table");
    if (!row || !(table instanceof HTMLTableElement)) return null;
    const rows = tableRows(table);
    const rowIndex = rows.indexOf(row);
    return rowIndex === -1 ? null : { table, row, rowIndex, columnIndex: cell.cellIndex };
  }

  function cellsInRange(table: HTMLTableElement, selection: TableSelectionState | null) {
    if (!selection) return [];
    const minRow = Math.min(selection.startRow, selection.endRow);
    const maxRow = Math.max(selection.startRow, selection.endRow);
    const minColumn = Math.min(selection.startColumn, selection.endColumn);
    const maxColumn = Math.max(selection.startColumn, selection.endColumn);
    return tableRows(table).flatMap((row, rowIndex) => {
      if (rowIndex < minRow || rowIndex > maxRow) return [];
      return Array.from(row.cells).filter(
        (cell) => cell.cellIndex >= minColumn && cell.cellIndex <= maxColumn,
      );
    });
  }

  function clearTableSelectionMarkers(table: HTMLTableElement | null = selectedTableRef.current) {
    table?.querySelectorAll("[data-editor-selected='true']").forEach((cell) => {
      cell.removeAttribute("data-editor-selected");
    });
  }

  function markTableSelection(table: HTMLTableElement, selection: TableSelectionState | null) {
    clearTableSelectionMarkers(table);
    cellsInRange(table, selection).forEach((cell) => {
      cell.setAttribute("data-editor-selected", "true");
    });
  }

  function updateTableResizeHandles(table: HTMLTableElement | null = selectedTableRef.current) {
    if (!table || !editorRef.current?.contains(table)) {
      setTableResizeHandles([]);
      return;
    }
    const colgroup = ensureTableColgroup(table);
    const columns = Array.from(colgroup.querySelectorAll<HTMLTableColElement>(":scope > col"));
    if (columns.length <= 1) {
      setTableResizeHandles([]);
      return;
    }
    const rect = table.getBoundingClientRect();
    let runningWidth = 0;
    setTableResizeHandles(
      columns.slice(0, -1).map((column, index) => {
        runningWidth += parseColumnWidth(column, 100 / columns.length);
        return {
          index,
          left: rect.left + rect.width * (runningWidth / 100),
          top: rect.top,
          height: rect.height,
        };
      }),
    );
  }

  function selectedTableCells() {
    const table = selectedTableRef.current;
    const fallbackCell = getSelectedTableCell();
    if (!table) return fallbackCell ? [fallbackCell] : [];
    const cells = cellsInRange(table, tableSelection);
    return cells.length ? cells : fallbackCell ? [fallbackCell] : [];
  }

  function updateSelectedTableState(
    cell = getSelectedTableCell(),
    selectionOverride: TableSelectionState | null = tableSelection,
  ) {
    const editor = editorRef.current;
    if (!cell || !editor?.contains(cell)) {
      const previousTable = selectedTableRef.current;
      selectedTableCellRef.current = null;
      selectedTableRef.current = null;
      tableSelectionAnchorRef.current = null;
      clearTableSelectionMarkers(previousTable);
      setTableSelection(null);
      setTableResizeHandles([]);
      setTableState(null);
      return;
    }

    const table = cell.closest("table");
    if (!table || !editor.contains(table)) {
      const previousTable = selectedTableRef.current;
      selectedTableCellRef.current = null;
      selectedTableRef.current = null;
      tableSelectionAnchorRef.current = null;
      clearTableSelectionMarkers(previousTable);
      setTableSelection(null);
      setTableResizeHandles([]);
      setTableState(null);
      return;
    }

    selectedTableCellRef.current = cell;
    selectedTableRef.current = table;
    ensureTableColgroup(table);
    const rows = tableRows(table);
    const columns = tableColumnCount(table);
    const cellColor = cell.getAttribute("data-cell-color") || "#fff7cc";
    setTableCellColorDraft(cellColor);
    const selectedCells = cellsInRange(table, selectionOverride).length || 1;
    setTableState({ cellColor, columns, rows: rows.length, selectedCells });
    updateTableResizeHandles(table);
  }

  function selectTableCell(cell: HTMLTableCellElement, extendSelection: boolean) {
    const position = tableCellPosition(cell);
    if (!position) return;
    const { table, rowIndex, columnIndex } = position;
    selectedTableCellRef.current = cell;
    selectedTableRef.current = table;
    ensureTableColgroup(table);

    const anchor = tableSelectionAnchorRef.current;
    const anchorPosition = anchor && table.contains(anchor) ? tableCellPosition(anchor) : null;
    const selection =
      extendSelection && anchorPosition?.table === table
        ? {
            startRow: anchorPosition.rowIndex,
            endRow: rowIndex,
            startColumn: anchorPosition.columnIndex,
            endColumn: columnIndex,
          }
        : {
            startRow: rowIndex,
            endRow: rowIndex,
            startColumn: columnIndex,
            endColumn: columnIndex,
          };

    if (!extendSelection || anchorPosition?.table !== table) {
      tableSelectionAnchorRef.current = cell;
    }
    setTableSelection(selection);
    markTableSelection(table, selection);
    updateSelectedTableState(cell, selection);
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
    ensureTableColgroup(context.table);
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
    ensureTableColgroup(context.table);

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
    const cells = selectedTableCells();
    const color = normalizeTableCellColor(tableCellColorDraft);
    if (!cells.length) {
      toast.error("Click inside a table cell first.");
      return;
    }
    if (!color) {
      toast.error("Choose a valid cell colour.");
      return;
    }

    cells.forEach((cell) => {
      cell.setAttribute("data-cell-color", color);
      cell.style.backgroundColor = color;
    });
    selectedTableCellRef.current = cells[0] ?? null;
    emitChange();
    updateSelectedTableState(cells[0] ?? null);
  }

  function clearTableCellColor() {
    const cells = selectedTableCells();
    if (!cells.length) {
      toast.error("Click inside a table cell first.");
      return;
    }

    cells.forEach((cell) => {
      cell.removeAttribute("data-cell-color");
      cell.style.backgroundColor = "";
    });
    selectedTableCellRef.current = cells[0] ?? null;
    emitChange();
    updateSelectedTableState(cells[0] ?? null);
  }

  function startColumnResize(index: number, event: ReactMouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    const table = selectedTableRef.current;
    if (!table) return;
    const colgroup = ensureTableColgroup(table);
    const columns = Array.from(colgroup.querySelectorAll<HTMLTableColElement>(":scope > col"));
    const leftColumn = columns[index];
    const rightColumn = columns[index + 1];
    if (!leftColumn || !rightColumn) return;

    const rect = table.getBoundingClientRect();
    tableResizeStateRef.current = {
      table,
      columnIndex: index,
      startX: event.clientX,
      tableWidth: rect.width || 1,
      leftWidth: parseColumnWidth(leftColumn, 100 / columns.length),
      rightWidth: parseColumnWidth(rightColumn, 100 / columns.length),
    };
  }

  useEffect(() => {
    function moveColumnResize(event: MouseEvent) {
      const state = tableResizeStateRef.current;
      if (!state) return;
      const colgroup = ensureTableColgroup(state.table);
      const columns = Array.from(colgroup.querySelectorAll<HTMLTableColElement>(":scope > col"));
      const leftColumn = columns[state.columnIndex];
      const rightColumn = columns[state.columnIndex + 1];
      if (!leftColumn || !rightColumn) return;

      const combinedWidth = state.leftWidth + state.rightWidth;
      const delta = ((event.clientX - state.startX) / state.tableWidth) * 100;
      const minWidth = Math.min(8, combinedWidth / 2);
      const leftWidth = Math.max(minWidth, Math.min(combinedWidth - minWidth, state.leftWidth + delta));
      setColumnWidth(leftColumn, leftWidth);
      setColumnWidth(rightColumn, combinedWidth - leftWidth);
      updateTableResizeHandles(state.table);
    }

    function stopColumnResize() {
      const state = tableResizeStateRef.current;
      if (!state) return;
      tableResizeStateRef.current = null;
      emitChange();
      updateSelectedTableState(selectedTableCellRef.current);
    }

    window.addEventListener("mousemove", moveColumnResize);
    window.addEventListener("mouseup", stopColumnResize);
    return () => {
      window.removeEventListener("mousemove", moveColumnResize);
      window.removeEventListener("mouseup", stopColumnResize);
    };
  });

  useEffect(() => {
    function refreshResizeHandles() {
      updateTableResizeHandles();
    }

    window.addEventListener("resize", refreshResizeHandles);
    window.addEventListener("scroll", refreshResizeHandles, true);
    return () => {
      window.removeEventListener("resize", refreshResizeHandles);
      window.removeEventListener("scroll", refreshResizeHandles, true);
    };
  });

  function tableCellsForScope(scope: DropdownApplyScope) {
    const context = tableEditContext();
    if (!context) return [];
    if (scope === "selection") return selectedTableCells();
    if (scope === "row") return Array.from(context.row.cells);
    if (scope === "column") {
      return tableRows(context.table)
        .map((row) => row.cells[context.cell.cellIndex] ?? null)
        .filter((cell): cell is HTMLTableCellElement => Boolean(cell) && cell.tagName.toLowerCase() !== "th");
    }
    return [context.cell];
  }

  function applyColorToScope(scope: DropdownApplyScope) {
    const color = normalizeTableCellColor(tableCellColorDraft);
    const cells = tableCellsForScope(scope);
    if (!cells.length) {
      toast.error("Click inside a table cell first.");
      return;
    }
    if (!color) {
      toast.error("Choose a valid cell colour.");
      return;
    }
    cells.forEach((cell) => {
      cell.setAttribute("data-cell-color", color);
      cell.style.backgroundColor = color;
    });
    emitChange();
    updateSelectedTableState(cells[0] ?? null);
  }

  function clearColorForScope(scope: DropdownApplyScope) {
    const cells = tableCellsForScope(scope);
    if (!cells.length) {
      toast.error("Click inside a table cell first.");
      return;
    }
    cells.forEach((cell) => {
      cell.removeAttribute("data-cell-color");
      cell.style.backgroundColor = "";
    });
    emitChange();
    updateSelectedTableState(cells[0] ?? null);
  }

  function setTableSeparator(scope: "row" | "column", enabled: boolean) {
    const context = tableEditContext();
    if (!context) {
      toast.error("Click inside a table cell first.");
      return;
    }

    const attribute =
      scope === "row" ? "data-separator-after-row" : "data-separator-after-column";
    const cells =
      scope === "row"
        ? Array.from(context.row.cells)
        : tableRows(context.table)
            .map((row) => row.cells[context.cell.cellIndex] ?? null)
            .filter((cell): cell is HTMLTableCellElement => Boolean(cell));

    cells.forEach((cell) => {
      if (enabled) {
        cell.setAttribute(attribute, "true");
      } else {
        cell.removeAttribute(attribute);
      }
    });
    emitChange();
    updateSelectedTableState(context.cell);
  }

  function dropdownOptionsFromCell(cell: HTMLTableCellElement | null) {
    const options = (cell?.getAttribute("data-dropdown-options") ?? "")
      .split("|")
      .map((option) => option.trim())
      .filter(Boolean);
    return options.length ? options : ["Option 1", "Option 2", "Option 3"];
  }

  function openTableDropdownMenu(cell: HTMLTableCellElement) {
    const options = dropdownOptionsFromCell(cell);
    if (!cell.hasAttribute("data-dropdown-options") || !options.length) {
      setTableDropdownMenu(null);
      return;
    }
    const rect = cell.getBoundingClientRect();
    tableDropdownCellRef.current = cell;
    setTableDropdownMenu({
      options,
      activeValue: cell.getAttribute("data-dropdown-default") || cell.textContent?.trim() || options[0] || "",
      left: Math.max(8, rect.left),
      top: rect.bottom + 6,
    });
  }

  function selectTableDropdownOption(option: string) {
    const cell = tableDropdownCellRef.current;
    if (!cell || !editorRef.current?.contains(cell)) {
      tableDropdownCellRef.current = null;
      setTableDropdownMenu(null);
      return;
    }
    cell.setAttribute("data-dropdown-default", option);
    cell.textContent = option;
    selectedTableCellRef.current = cell;
    tableDropdownCellRef.current = null;
    setTableDropdownMenu(null);
    emitChange();
    updateSelectedTableState(cell);
  }

  function normalizeDropdownOptionsDraft(value: string) {
    return value
      .split(/\r?\n/)
      .map((option) => option.trim().replace(/\|/g, ""))
      .filter(Boolean)
      .slice(0, 20)
      .map((option) => option.slice(0, 80));
  }

  function openDropdownOptionsDialog(scope: DropdownApplyScope) {
    const context = tableEditContext();
    if (!context) {
      toast.error("Click inside a table cell first.");
      return;
    }
    dropdownApplyScopeRef.current = scope;
    const options = dropdownOptionsFromCell(context.cell);
    const defaultValue = context.cell.getAttribute("data-dropdown-default") || options[0] || "";
    setDropdownOptionsDraft(options.join("\n"));
    setDropdownDefaultDraft(defaultValue);
    setDropdownDialogOpen(true);
  }

  function saveDropdownOptions() {
    const options = normalizeDropdownOptionsDraft(dropdownOptionsDraft);
    if (!options.length) {
      toast.error("Add at least one dropdown option.");
      return;
    }

    const defaultValue = options.includes(dropdownDefaultDraft.trim())
      ? dropdownDefaultDraft.trim()
      : options[0] ?? "";
    const cells = tableCellsForScope(dropdownApplyScopeRef.current);
    if (!cells.length) {
      toast.error("Click inside a table cell first.");
      return;
    }

    cells.forEach((cell) => {
      cell.setAttribute("data-dropdown-options", options.join("|"));
      cell.setAttribute("data-dropdown-default", defaultValue);
      cell.textContent = defaultValue;
    });
    setTableDropdownMenu(null);
    emitChange();
    updateSelectedTableState(cells[0] ?? null);
    setDropdownDialogOpen(false);
    toast.success("Dropdown options updated.");
  }

  function clearDropdownForScope(scope: DropdownApplyScope) {
    const cells = tableCellsForScope(scope);
    if (!cells.length) {
      toast.error("Click inside a table cell first.");
      return;
    }
    cells.forEach((cell) => {
      cell.removeAttribute("data-dropdown-options");
      cell.removeAttribute("data-dropdown-default");
    });
    setTableDropdownMenu(null);
    emitChange();
    updateSelectedTableState(cells[0] ?? null);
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

  function alertIconForTone(tone: AlertTone) {
    if (tone === "green") return "+";
    if (tone === "yellow") return "!";
    if (tone === "red") return "x";
    return "i";
  }

  function insertAlertBanner() {
    const title = alertTitle.trim() || "Info";
    const description = alertDescription.trim() || "Add your alert details here.";
    insertHtml(
      `<div data-alert="true" data-alert-tone="${alertTone}">` +
        `<div data-alert-icon="true">${escapeHtml(alertIconForTone(alertTone))}</div>` +
        `<div data-alert-content="true">` +
        `<strong>${escapeHtml(title)}</strong>` +
        `<p>${escapeHtml(description).replace(/\r?\n/g, "<br>")}</p>` +
        `</div>` +
        `</div><p><br></p>`,
    );
    setAlertDialogOpen(false);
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
      `<table><colgroup><col data-width="33.33"><col data-width="33.33"><col data-width="33.34"></colgroup><thead><tr><th>Heading</th><th>Heading</th><th>Heading</th></tr></thead>` +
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
          onClick={() => setAlertDialogOpen(true)}
        >
          <AlertTriangleIcon />
          Alert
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
            {tableState.selectedCells > 1 ? `, ${tableState.selectedCells} cells selected` : ""}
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

      <ContextMenu>
        <ContextMenuTrigger
          render={
            <div
              ref={editorRef}
              className={cn(
                richTextClassName,
                "max-h-[34rem] overflow-y-auto px-3 py-2 text-sm leading-relaxed outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_[data-editor-selected=true]]:outline [&_[data-editor-selected=true]]:outline-2 [&_[data-editor-selected=true]]:outline-secondary",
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
              onContextMenu={(event) => {
                const target = event.target;
                if (!(target instanceof HTMLElement)) return;
                const tableCell = target.closest<HTMLTableCellElement>("td, th");
                if (tableCell && editorRef.current?.contains(tableCell)) {
                  selectTableCell(tableCell, event.shiftKey);
                }
              }}
              onClick={(event) => {
                selectedImageRef.current =
                  event.target instanceof HTMLImageElement ? event.target : null;
                const target = event.target;
                if (target instanceof HTMLElement) {
                  const trigger = target.closest<HTMLDivElement>("div[data-tab-trigger='true']");
                  const triggerBlock = trigger?.closest<HTMLDivElement>("div[data-tabs='true']");
                  if (trigger && triggerBlock && editorRef.current?.contains(triggerBlock)) {
                    event.preventDefault();
                    setActiveTab(triggerBlock, tabIndexFromElement(trigger));
                    emitChange();
                    updateWikiLinkMenu();
                    return;
                  }

                  const tabsBlock = target.closest<HTMLDivElement>("div[data-tabs='true']");
                  updateSelectedTabsState(tabsBlock && editorRef.current?.contains(tabsBlock) ? tabsBlock : null);
                  const tableCell = target.closest<HTMLTableCellElement>("td, th");
                  if (tableCell && editorRef.current?.contains(tableCell)) {
                    selectTableCell(tableCell, event.shiftKey);
                    if (!event.shiftKey && tableCell.hasAttribute("data-dropdown-options")) {
                      event.preventDefault();
                      openTableDropdownMenu(tableCell);
                      return;
                    }
                    setTableDropdownMenu(null);
                  } else {
                    setTableDropdownMenu(null);
                    updateSelectedTableState(null);
                  }
                } else {
                  setTableDropdownMenu(null);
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
          }
        />
        <ContextMenuContent className="w-56">
          <ContextMenuGroup>
            <ContextMenuLabel>Table actions</ContextMenuLabel>
            <ContextMenuItem onClick={addTableRow}>Add row</ContextMenuItem>
            <ContextMenuItem disabled={Boolean(tableState && tableState.rows <= 1)} onClick={removeTableRow}>
              Remove row
            </ContextMenuItem>
            <ContextMenuItem onClick={addTableColumn}>Add column</ContextMenuItem>
            <ContextMenuItem disabled={Boolean(tableState && tableState.columns <= 1)} onClick={removeTableColumn}>
              Remove column
            </ContextMenuItem>
          </ContextMenuGroup>
          <ContextMenuSeparator />
          <ContextMenuSub>
            <ContextMenuSubTrigger>Apply colour</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem onClick={() => applyColorToScope("cell")}>Cell</ContextMenuItem>
              <ContextMenuItem onClick={() => applyColorToScope("selection")}>Selection</ContextMenuItem>
              <ContextMenuItem onClick={() => applyColorToScope("row")}>Row</ContextMenuItem>
              <ContextMenuItem onClick={() => applyColorToScope("column")}>Column</ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
          <ContextMenuSub>
            <ContextMenuSubTrigger>Clear colour</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem onClick={() => clearColorForScope("cell")}>Cell</ContextMenuItem>
              <ContextMenuItem onClick={() => clearColorForScope("selection")}>Selection</ContextMenuItem>
              <ContextMenuItem onClick={() => clearColorForScope("row")}>Row</ContextMenuItem>
              <ContextMenuItem onClick={() => clearColorForScope("column")}>Column</ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
          <ContextMenuSub>
            <ContextMenuSubTrigger>Separator</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem onClick={() => setTableSeparator("row", true)}>
                Add after row
              </ContextMenuItem>
              <ContextMenuItem onClick={() => setTableSeparator("row", false)}>
                Clear row separator
              </ContextMenuItem>
              <ContextMenuItem onClick={() => setTableSeparator("column", true)}>
                Add after column
              </ContextMenuItem>
              <ContextMenuItem onClick={() => setTableSeparator("column", false)}>
                Clear column separator
              </ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
          <ContextMenuSeparator />
          <ContextMenuSub>
            <ContextMenuSubTrigger>Dropdown options</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem onClick={() => openDropdownOptionsDialog("cell")}>Edit cell</ContextMenuItem>
              <ContextMenuItem onClick={() => openDropdownOptionsDialog("selection")}>Edit selection</ContextMenuItem>
              <ContextMenuItem onClick={() => openDropdownOptionsDialog("row")}>Edit row</ContextMenuItem>
              <ContextMenuItem onClick={() => openDropdownOptionsDialog("column")}>Edit column</ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
          <ContextMenuSub>
            <ContextMenuSubTrigger>Clear dropdown</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem onClick={() => clearDropdownForScope("cell")}>Cell</ContextMenuItem>
              <ContextMenuItem onClick={() => clearDropdownForScope("selection")}>Selection</ContextMenuItem>
              <ContextMenuItem onClick={() => clearDropdownForScope("row")}>Row</ContextMenuItem>
              <ContextMenuItem onClick={() => clearDropdownForScope("column")}>Column</ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        </ContextMenuContent>
      </ContextMenu>

      {tableResizeHandles.map((handle) => (
        <button
          key={handle.index}
          type="button"
          aria-label={`Resize column ${handle.index + 1}`}
          className="fixed z-50 w-2 -translate-x-1 cursor-col-resize rounded-full bg-secondary/70 opacity-70 hover:opacity-100"
          style={{ left: handle.left, top: handle.top, height: handle.height }}
          onMouseDown={(event) => startColumnResize(handle.index, event)}
        />
      ))}

      {tableDropdownMenu ? (
        <div
          className="fixed z-50 min-w-40 overflow-hidden rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10"
          style={{ left: tableDropdownMenu.left, top: tableDropdownMenu.top }}
          role="listbox"
        >
          {tableDropdownMenu.options.map((option) => {
            const active = tableDropdownMenu.activeValue === option;
            return (
              <button
                key={option}
                type="button"
                className={cn(
                  "flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground",
                  active && "bg-accent text-accent-foreground",
                )}
                onMouseDown={(event) => {
                  event.preventDefault();
                  selectTableDropdownOption(option);
                }}
                role="option"
                aria-selected={active}
              >
                {option}
              </button>
            );
          })}
        </div>
      ) : null}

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

      <Dialog open={alertDialogOpen} onOpenChange={setAlertDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert alert banner</DialogTitle>
            <DialogDescription>
              Add a square banner with an icon, title, and description.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-4">
            {(["blue", "green", "yellow", "red"] as const).map((tone) => (
              <Button
                key={tone}
                type="button"
                variant={alertTone === tone ? "secondary" : "outline"}
                onClick={() => setAlertTone(tone)}
                className="capitalize"
              >
                {alertIconForTone(tone)} {tone}
              </Button>
            ))}
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="rich-text-alert-title">
              Title
            </label>
            <Input
              id="rich-text-alert-title"
              value={alertTitle}
              onChange={(event) => setAlertTitle(event.target.value)}
              placeholder="Info"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="rich-text-alert-description">
              Description
            </label>
            <Textarea
              id="rich-text-alert-description"
              value={alertDescription}
              onChange={(event) => setAlertDescription(event.target.value)}
              className="min-h-28"
              placeholder="Add your alert details here."
            />
          </div>
          <Button type="button" onClick={insertAlertBanner}>
            Insert alert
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

      <Dialog open={dropdownDialogOpen} onOpenChange={setDropdownDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit table dropdown</DialogTitle>
            <DialogDescription>
              Add one option per line. The selected default is saved as plain text for viewers.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="rich-text-dropdown-options">
              Options
            </label>
            <Textarea
              id="rich-text-dropdown-options"
              value={dropdownOptionsDraft}
              onChange={(event) => setDropdownOptionsDraft(event.target.value)}
              className="min-h-32"
              placeholder={"Option 1\nOption 2\nOption 3"}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="rich-text-dropdown-default">
              Default value
            </label>
            <Input
              id="rich-text-dropdown-default"
              value={dropdownDefaultDraft}
              onChange={(event) => setDropdownDefaultDraft(event.target.value)}
              placeholder="Option 1"
            />
          </div>
          <Button type="button" onClick={saveDropdownOptions}>
            Save dropdown
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
