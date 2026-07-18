"use client";

import { useMemo, type MouseEvent } from "react";
import {
  enhanceCodeBlocks,
  richTextClassName,
  sanitizeRichTextMarkup,
} from "@/lib/rich-text/sanitize";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type RichTextContentProps = {
  value: string;
  emptyText?: string;
  className?: string;
};

export function RichTextContent({
  value,
  emptyText = "No content yet.",
  className,
}: RichTextContentProps) {
  const html = useMemo(
    () =>
      enhanceCodeBlocks(
        sanitizeRichTextMarkup(value || emptyText, {
          addHeadingIds: true,
          renderDropdownsAsText: true,
        }),
      ),
    [emptyText, value],
  );

  function downloadTextFile(filename: string, value: string) {
    const blob = new Blob([value], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  function codeFilename(title: string) {
    const safeTitle = title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (!safeTitle) return "code.txt";
    return /\.[a-z0-9]{1,12}$/i.test(safeTitle) ? safeTitle : `${safeTitle}.txt`;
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

  async function handleClick(event: MouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const tabTrigger = target.closest<HTMLDivElement>("div[data-tab-trigger='true']");
    const tabsBlock = tabTrigger?.closest<HTMLDivElement>("div[data-tabs='true']");
    if (tabTrigger && tabsBlock) {
      const previousHeight = tabsBlock.getBoundingClientRect().height;
      const scrollX = window.scrollX;
      const scrollY = window.scrollY;
      const index = Number.parseInt(tabTrigger.getAttribute("data-tab-index") ?? "0", 10);
      const tabIndex = Number.isFinite(index) && index >= 0 ? index : 0;
      const triggers = Array.from(
        tabsBlock.querySelectorAll<HTMLDivElement>("div[data-tab-trigger='true']"),
      );
      const panels = Array.from(tabsBlock.querySelectorAll<HTMLDivElement>("div[data-tab-panel='true']"));
      const previousIndex = panels.findIndex((panel) => panel.getAttribute("data-active") === "true");

      triggers.forEach((trigger) => {
        if (Number.parseInt(trigger.getAttribute("data-tab-index") ?? "0", 10) === tabIndex) {
          trigger.setAttribute("data-active", "true");
        } else {
          trigger.removeAttribute("data-active");
        }
      });

      panels.forEach((panel) => {
        if (Number.parseInt(panel.getAttribute("data-tab-index") ?? "0", 10) === tabIndex) {
          panel.setAttribute("data-active", "true");
        } else {
          panel.removeAttribute("data-active");
        }
      });
      const activePanel = panels.find((panel) => Number.parseInt(panel.getAttribute("data-tab-index") ?? "0", 10) === tabIndex);
      if (activePanel && previousIndex !== tabIndex) {
        animateTabsHeight(tabsBlock, previousHeight);
        animateTabPanel(activePanel, tabIndex > previousIndex ? 1 : -1);
        window.requestAnimationFrame(() => window.scrollTo(scrollX, scrollY));
      }
      return;
    }

    const checklistItem = target.closest<HTMLLIElement>("ul[data-list='check'] > li");
    if (checklistItem) {
      const checked = checklistItem.getAttribute("data-checked") === "true";
      if (checked) {
        checklistItem.removeAttribute("data-checked");
      } else {
        checklistItem.setAttribute("data-checked", "true");
      }
      return;
    }

    const button = target.closest<HTMLButtonElement>("[data-copy-code], [data-download-code]");
    if (!button) return;

    const card = button.closest(".rich-code-card");
    const code = card?.querySelector("code")?.innerText ?? "";
    if (!code.trim()) return;

    if (button.hasAttribute("data-download-code")) {
      const title = card?.querySelector(".rich-code-card__title")?.textContent ?? "code";
      downloadTextFile(codeFilename(title), code);
      return;
    }

    await navigator.clipboard.writeText(code);
    toast.success("Code copied.");
  }

  return (
    <div
      className={cn(
        richTextClassName,
        "[&_.rich-code-card]:my-4 [&_.rich-code-card]:overflow-hidden [&_.rich-code-card]:rounded-lg [&_.rich-code-card]:border [&_.rich-code-card]:border-border [&_.rich-code-card]:bg-card [&_.rich-code-card__actions]:ml-auto [&_.rich-code-card__actions]:flex [&_.rich-code-card__actions]:items-center [&_.rich-code-card__actions]:gap-2 [&_.rich-code-card__header]:flex [&_.rich-code-card__header]:items-center [&_.rich-code-card__header]:gap-3 [&_.rich-code-card__header]:border-b [&_.rich-code-card__header]:border-border [&_.rich-code-card__header]:bg-muted [&_.rich-code-card__header]:px-3 [&_.rich-code-card__header]:py-2 [&_.rich-code-card__header]:text-xs [&_.rich-code-card__header]:font-medium [&_.rich-code-card__header]:text-muted-foreground [&_.rich-code-card__title]:min-w-0 [&_.rich-code-card__title]:truncate [&_[data-copy-code]]:rounded-md [&_[data-copy-code]]:border [&_[data-copy-code]]:border-border [&_[data-copy-code]]:bg-background [&_[data-copy-code]]:px-2 [&_[data-copy-code]]:py-1 [&_[data-copy-code]]:text-xs [&_[data-copy-code]]:text-foreground [&_[data-copy-code]]:transition-colors [&_[data-copy-code]]:hover:bg-accent [&_[data-download-code]]:rounded-md [&_[data-download-code]]:border [&_[data-download-code]]:border-border [&_[data-download-code]]:bg-background [&_[data-download-code]]:px-2 [&_[data-download-code]]:py-1 [&_[data-download-code]]:text-xs [&_[data-download-code]]:text-foreground [&_[data-download-code]]:transition-colors [&_[data-download-code]]:hover:bg-accent",
        className,
      )}
      onClick={handleClick}
      dangerouslySetInnerHTML={{
        __html: html,
      }}
    />
  );
}
