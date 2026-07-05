"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Code2Icon, ImageIcon, PencilIcon, PlayIcon, Table2Icon, Trash2Icon } from "lucide-react";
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
} from "@/lib/rich-text/sanitize";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type ActiveFormats = {
  bold: boolean;
  italic: boolean;
  orderedList: boolean;
  strikeThrough: boolean;
  underline: boolean;
  unorderedList: boolean;
  block: string;
};

const emptyActiveFormats: ActiveFormats = {
  bold: false,
  italic: false,
  orderedList: false,
  strikeThrough: false,
  underline: false,
  unorderedList: false,
  block: "p",
};

type RichTextEditorProps = {
  value: string;
  onChange: (value: string) => void;
  minHeightClassName?: string;
};

export function RichTextEditor({
  value,
  onChange,
  minHeightClassName = "min-h-56",
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const selectedCodeBlockRef = useRef<HTMLPreElement | null>(null);
  const [activeFormats, setActiveFormats] = useState<ActiveFormats>(emptyActiveFormats);
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [youtubeDialogOpen, setYoutubeDialogOpen] = useState(false);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [codeDialogOpen, setCodeDialogOpen] = useState(false);
  const [codeTitleDialogOpen, setCodeTitleDialogOpen] = useState(false);
  const [codeTitle, setCodeTitle] = useState("");
  const [codeTitleDraft, setCodeTitleDraft] = useState("");
  const [codeText, setCodeText] = useState("");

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

    setActiveFormats({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      orderedList: document.queryCommandState("insertOrderedList"),
      strikeThrough: document.queryCommandState("strikeThrough"),
      underline: document.queryCommandState("underline"),
      unorderedList: document.queryCommandState("insertUnorderedList"),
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
    const modifier = event.ctrlKey || event.metaKey;
    if (!modifier) return;

    const key = event.key.toLowerCase();
    if (key === "b" || key === "i" || key === "u") {
      event.preventDefault();
      runCommand(key === "b" ? "bold" : key === "i" ? "italic" : "underline");
    }
  }

  function handlePaste(event: ReactClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    const html = event.clipboardData.getData("text/html");
    const text = event.clipboardData.getData("text/plain");
    const nextHtml = html
      ? sanitizeRichTextMarkup(html)
      : text.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "<br>");
    document.execCommand("insertHTML", false, nextHtml);
    emitChange();
  }

  function insertImage() {
    if (!imageUrl.trim()) return;
    insertHtml(`<figure><img src="${imageUrl.trim()}" alt=""></figure>`);
    setImageUrl("");
    setImageDialogOpen(false);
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

  function insertTable() {
    insertHtml(
      `<table><thead><tr><th>Heading</th><th>Heading</th><th>Heading</th></tr></thead>` +
        `<tbody><tr><td>Cell</td><td>Cell</td><td>Cell</td></tr><tr><td>Cell</td><td>Cell</td><td>Cell</td></tr></tbody></table>`,
    );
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
            onPressedChange={() => runCommand("formatBlock", "p")}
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
        onInput={emitChange}
        onBlur={emitChange}
        onFocus={updateActiveFormats}
        onKeyUp={saveCurrentSelection}
        onKeyDown={handleKeyDown}
        onMouseUp={saveCurrentSelection}
        onPaste={handlePaste}
      />

      <Dialog open={imageDialogOpen} onOpenChange={setImageDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Insert image</DialogTitle>
            <DialogDescription>Upload an image to EdgeStore or paste an image URL.</DialogDescription>
          </DialogHeader>
          <ImageUrlOrUpload value={imageUrl} onChange={setImageUrl} folder="wiki" />
          <Button type="button" onClick={insertImage} disabled={!imageUrl.trim()}>
            Insert image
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
