"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Fragment,
  useMemo,
  useState,
  useTransition,
  type CSSProperties,
  type DragEvent,
} from "react";
import { ChevronDownIcon, EyeIcon, SearchIcon } from "lucide-react";
import { saveWikiTreeAction } from "@/app/wiki/actions";
import { ImageUrlOrUpload } from "@/components/edgestore/image-url-or-upload";
import { RichTextContent } from "@/components/rich-text/rich-text-content";
import { RichTextEditor, type WikiLinkOption } from "@/components/rich-text/rich-text-editor";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { slugifyInput } from "@/lib/sr-settings/slug";
import { toast } from "@/lib/toast";
import { WIKI_ACCESS_ROLE_OPTIONS, normalizeWikiAccessRole } from "@/lib/wiki/access";
import type { WikiCategory, WikiDocument, WikiSection, WikiTree } from "@/lib/wiki/types";
import { cn } from "@/lib/utils";

type WikiBoardProps = {
  initialTree: WikiTree;
  activeSlug: string | null;
  activeCategorySlug?: string | null;
  canEdit: boolean;
  reviewByDefault?: boolean;
  missingWarning?: string | null;
  viewMode?: "home" | "category" | "document";
};

type DocumentLocation = {
  categoryIndex: number;
  sectionIndex: number;
  documentIndex: number;
};

type NewDocumentTarget = Pick<DocumentLocation, "categoryIndex" | "sectionIndex">;

type WikiBreadcrumbItem = {
  label: string;
  href?: string;
  current?: boolean;
};

type WikiDragItem =
  | { type: "category"; categoryIndex: number }
  | { type: "section"; categoryIndex: number; sectionIndex: number }
  | { type: "document"; categoryIndex: number; sectionIndex: number; documentIndex: number };

function findCategoryIndex(tree: WikiTree, slug: string | null | undefined): number {
  if (!slug) return -1;
  return tree.categories.findIndex((category) => category.slug === slug);
}

function findCategory(tree: WikiTree, slug: string | null | undefined): WikiCategory | null {
  const index = findCategoryIndex(tree, slug);
  return index === -1 ? null : tree.categories[index];
}

function firstDocument(tree: WikiTree): WikiDocument | null {
  for (const category of tree.categories) {
    for (const section of category.sections) {
      const document = section.documents[0];
      if (document) return document;
    }
  }
  return null;
}

function findDocumentLocation(tree: WikiTree, slug: string | null): DocumentLocation | null {
  if (!slug) return null;

  for (let categoryIndex = 0; categoryIndex < tree.categories.length; categoryIndex += 1) {
    const category = tree.categories[categoryIndex];
    for (let sectionIndex = 0; sectionIndex < category.sections.length; sectionIndex += 1) {
      const section = category.sections[sectionIndex];
      const documentIndex = section.documents.findIndex((document) => document.slug === slug);
      if (documentIndex !== -1) {
        return { categoryIndex, sectionIndex, documentIndex };
      }
    }
  }

  return null;
}

function findDocument(tree: WikiTree, slug: string | null): WikiDocument | null {
  const location = findDocumentLocation(tree, slug);
  if (location) {
    return tree.categories[location.categoryIndex].sections[location.sectionIndex].documents[
      location.documentIndex
    ];
  }
  return firstDocument(tree);
}

function matchesQuery(value: string | null | undefined, query: string) {
  return String(value ?? "").toLowerCase().includes(query);
}

function formatViewCount(viewCount: number) {
  return `${viewCount.toLocaleString()} view${viewCount === 1 ? "" : "s"}`;
}

function WikiViewCount({ viewCount }: { viewCount: number }) {
  return (
    <span className="inline-flex items-center gap-1">
      <EyeIcon className="size-3.5" aria-hidden="true" />
      {formatViewCount(viewCount)}
    </span>
  );
}

function filterWikiTreeBySearch(tree: WikiTree, searchQuery: string): WikiTree {
  const query = searchQuery.trim().toLowerCase();
  if (!query) return tree;

  return {
    categories: tree.categories
      .map((category) => {
        const categoryMatches =
          matchesQuery(category.title, query) || matchesQuery(category.summary, query);

        return {
          ...category,
          sections: category.sections
            .map((section) => {
              const sectionMatches = matchesQuery(section.title, query);
              const documents = categoryMatches || sectionMatches
                ? section.documents
                : section.documents.filter(
                    (document) =>
                      matchesQuery(document.title, query) || matchesQuery(document.summary, query),
                  );

              return { ...section, documents };
            })
            .filter((section) => categoryMatches || matchesQuery(section.title, query) || section.documents.length),
        };
      })
      .filter(
        (category) =>
          matchesQuery(category.title, query) ||
          matchesQuery(category.summary, query) ||
          category.sections.length,
      ),
  };
}

function buildWikiBreadcrumbs({
  tree,
  viewMode,
  activeCategory,
  activeDocument,
  activeLocation,
}: {
  tree: WikiTree;
  viewMode: WikiBoardProps["viewMode"];
  activeCategory: WikiCategory | null;
  activeDocument: WikiDocument | null;
  activeLocation: DocumentLocation | null;
}): WikiBreadcrumbItem[] {
  const items: WikiBreadcrumbItem[] = [
    {
      label: "Home",
      href: viewMode === "home" ? undefined : "/wiki",
      current: viewMode === "home",
    },
  ];

  if (viewMode === "category" && activeCategory) {
    items.push({
      label: activeCategory.title,
      current: true,
    });
  }

  if (viewMode === "document" && activeDocument && activeLocation) {
    const category = tree.categories[activeLocation.categoryIndex];
    const section = category?.sections[activeLocation.sectionIndex];

    if (category) {
      items.push({
        label: category.title,
        href: `/wiki/category/${category.slug}`,
      });
    }

    if (section) {
      items.push({
        label: section.title,
      });
    }

    items.push({
      label: activeDocument.title,
      current: true,
    });
  }

  return items;
}

function buildWikiLinkOptions(tree: WikiTree): WikiLinkOption[] {
  return tree.categories.flatMap((category) => [
    {
      title: category.title,
      href: `/wiki/category/${category.slug}`,
      subtitle: "Category page",
    },
    ...category.sections.flatMap((section) =>
      section.documents.map((document) => ({
        title: document.title,
        href: `/wiki/${document.slug}`,
        subtitle: `${category.title} / ${section.title}`,
      })),
    ),
  ]);
}

function WikiBreadcrumbs({ items }: { items: WikiBreadcrumbItem[] }) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        {items.map((item, index) => (
          <Fragment key={`${item.label}-${index}`}>
            {index > 0 ? <BreadcrumbSeparator /> : null}
            <BreadcrumbItem>
              {item.current ? (
                <BreadcrumbPage>
                  <Badge variant="secondary" className="h-6 rounded-full px-2.5">
                    {item.label}
                  </Badge>
                </BreadcrumbPage>
              ) : item.href ? (
                <BreadcrumbLink render={<Link href={item.href} />}>{item.label}</BreadcrumbLink>
              ) : (
                <span className="text-muted-foreground">{item.label}</span>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

function createDocument(index: number, title = `New Document ${index}`, needsReview = false): WikiDocument {
  const slug = slugifyInput(title) || `new_document_${index}`;

  return {
    id: crypto.randomUUID(),
    title,
    slug,
    summary: "",
    bodyHtml: "",
    coverImageUrl: "",
    requiredRole: "public",
    needsReview,
    authorName: "",
    updatedByName: "",
    viewCount: 0,
    sortOrder: index,
    updatedAt: null,
    headings: [],
  };
}

function createSection(index: number): WikiSection {
  return {
    id: crypto.randomUUID(),
    title: `New Section ${index}`,
    slug: `new_section_${index}`,
    sortOrder: index,
    documents: [],
  };
}

function createCategory(index: number): WikiCategory {
  return {
    id: crypto.randomUUID(),
    title: `New Category ${index}`,
    slug: `new_category_${index}`,
    summary: "",
    bodyHtml: "",
    coverImageUrl: "",
    requiredRole: "public",
    sortOrder: index,
    sections: [],
  };
}

function categoryHasNeedsReview(category: WikiCategory): boolean {
  return category.sections.some((section) =>
    section.documents.some((document) => document.needsReview),
  );
}

function replaceCategory(tree: WikiTree, categoryIndex: number, category: WikiCategory): WikiTree {
  return {
    categories: tree.categories.map((entry, index) => (index === categoryIndex ? category : entry)),
  };
}

function replaceDocument(
  tree: WikiTree,
  location: DocumentLocation,
  document: WikiDocument,
): WikiTree {
  return replaceCategory(tree, location.categoryIndex, {
    ...tree.categories[location.categoryIndex],
    sections: tree.categories[location.categoryIndex].sections.map((section, sectionIndex) =>
      sectionIndex === location.sectionIndex
        ? {
            ...section,
            documents: section.documents.map((entry, documentIndex) =>
              documentIndex === location.documentIndex ? document : entry,
            ),
          }
        : section,
    ),
  });
}

function moveArrayItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  const next = [...items];
  const [item] = next.splice(fromIndex, 1);
  if (!item) return items;
  next.splice(Math.max(0, Math.min(toIndex, next.length)), 0, item);
  return next;
}

function ensureCategoryDropSection(category: WikiCategory): WikiCategory {
  if (category.sections.length) return category;
  return {
    ...category,
    sections: [
      {
        id: crypto.randomUUID(),
        title: "General",
        slug: "general",
        sortOrder: 0,
        documents: [],
      },
    ],
  };
}

function moveCategory(tree: WikiTree, fromIndex: number, toIndex: number): WikiTree {
  if (fromIndex === toIndex) return tree;
  return { categories: moveArrayItem(tree.categories, fromIndex, toIndex) };
}

function moveSection(
  tree: WikiTree,
  source: Extract<WikiDragItem, { type: "section" }>,
  targetCategoryIndex: number,
  targetSectionIndex: number,
): WikiTree {
  const categories = structuredClone(tree.categories);
  const sourceSections = categories[source.categoryIndex]?.sections;
  if (!sourceSections) return tree;
  const [section] = sourceSections.splice(source.sectionIndex, 1);
  if (!section) return tree;

  const targetCategory = categories[targetCategoryIndex];
  if (!targetCategory) return tree;
  const adjustedIndex =
    source.categoryIndex === targetCategoryIndex && source.sectionIndex < targetSectionIndex
      ? targetSectionIndex - 1
      : targetSectionIndex;
  targetCategory.sections.splice(
    Math.max(0, Math.min(adjustedIndex, targetCategory.sections.length)),
    0,
    section,
  );
  return { categories };
}

function moveDocument(
  tree: WikiTree,
  source: Extract<WikiDragItem, { type: "document" }>,
  targetCategoryIndex: number,
  targetSectionIndex: number,
  targetDocumentIndex: number,
): WikiTree {
  const categories = structuredClone(tree.categories).map(ensureCategoryDropSection);
  const sourceDocuments = categories[source.categoryIndex]?.sections[source.sectionIndex]?.documents;
  if (!sourceDocuments) return tree;
  const [document] = sourceDocuments.splice(source.documentIndex, 1);
  if (!document) return tree;

  const targetDocuments = categories[targetCategoryIndex]?.sections[targetSectionIndex]?.documents;
  if (!targetDocuments) return tree;
  const adjustedIndex =
    source.categoryIndex === targetCategoryIndex &&
    source.sectionIndex === targetSectionIndex &&
    source.documentIndex < targetDocumentIndex
      ? targetDocumentIndex - 1
      : targetDocumentIndex;
  targetDocuments.splice(Math.max(0, Math.min(adjustedIndex, targetDocuments.length)), 0, document);
  return { categories };
}

function WikiAccessRoleSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: WikiDocument["requiredRole"]) => void;
}) {
  const selected = normalizeWikiAccessRole(value);

  return (
    <Select value={selected} onValueChange={(nextValue) => onChange(normalizeWikiAccessRole(nextValue))}>
      <SelectTrigger className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {WIKI_ACCESS_ROLE_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            <span className="flex flex-col">
              <span>{option.label}</span>
              <span className="text-xs text-muted-foreground">{option.description}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function WikiSidebar({
  tree,
  activeDocument,
  activeCategory,
  searchQuery,
  canEdit,
  reviewByDefault,
  structureEdit,
  onStructureEditChange,
  onTreeChange,
  onSaveStructure,
  onCancelStructure,
  saving,
}: {
  tree: WikiTree;
  activeDocument: WikiDocument | null;
  activeCategory: WikiCategory | null;
  searchQuery: string;
  canEdit: boolean;
  reviewByDefault: boolean;
  structureEdit: boolean;
  onStructureEditChange: () => void;
  onTreeChange: (tree: WikiTree) => void;
  onSaveStructure: () => void;
  onCancelStructure: () => void;
  saving: boolean;
}) {
  const [newDocumentTarget, setNewDocumentTarget] = useState<NewDocumentTarget | null>(null);
  const [newDocumentTitle, setNewDocumentTitle] = useState("");
  const [editCategoryIndex, setEditCategoryIndex] = useState<number | null>(null);
  const [deleteDocumentTarget, setDeleteDocumentTarget] = useState<DocumentLocation | null>(null);
  const [dragItem, setDragItem] = useState<WikiDragItem | null>(null);
  const editingCategory = editCategoryIndex === null ? null : tree.categories[editCategoryIndex] ?? null;

  function startDrag(event: DragEvent<HTMLElement>, item: WikiDragItem) {
    setDragItem(item);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", JSON.stringify(item));
  }

  function allowDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }

  function finishDrop(event: DragEvent<HTMLElement>, nextTree: WikiTree) {
    event.preventDefault();
    event.stopPropagation();
    setDragItem(null);
    onTreeChange(nextTree);
  }

  function dropOnCategory(event: DragEvent<HTMLElement>, targetCategoryIndex: number) {
    if (!dragItem) return;
    if (dragItem.type === "category") {
      finishDrop(event, moveCategory(tree, dragItem.categoryIndex, targetCategoryIndex));
      return;
    }
    if (dragItem.type === "section") {
      finishDrop(
        event,
        moveSection(tree, dragItem, targetCategoryIndex, tree.categories[targetCategoryIndex]?.sections.length ?? 0),
      );
      return;
    }
    const targetCategory = tree.categories[targetCategoryIndex];
    if (!targetCategory) return;
    const ensuredCategory = ensureCategoryDropSection(targetCategory);
    finishDrop(
      event,
      moveDocument(tree, dragItem, targetCategoryIndex, 0, ensuredCategory.sections[0]?.documents.length ?? 0),
    );
  }

  function dropOnSection(
    event: DragEvent<HTMLElement>,
    targetCategoryIndex: number,
    targetSectionIndex: number,
  ) {
    if (!dragItem) return;
    if (dragItem.type === "section") {
      finishDrop(event, moveSection(tree, dragItem, targetCategoryIndex, targetSectionIndex));
      return;
    }
    if (dragItem.type === "document") {
      finishDrop(
        event,
        moveDocument(
          tree,
          dragItem,
          targetCategoryIndex,
          targetSectionIndex,
          tree.categories[targetCategoryIndex]?.sections[targetSectionIndex]?.documents.length ?? 0,
        ),
      );
    }
  }

  function dropOnDocument(
    event: DragEvent<HTMLElement>,
    targetCategoryIndex: number,
    targetSectionIndex: number,
    targetDocumentIndex: number,
  ) {
    if (dragItem?.type !== "document") return;
    finishDrop(
      event,
      moveDocument(tree, dragItem, targetCategoryIndex, targetSectionIndex, targetDocumentIndex),
    );
  }

  function updateCategory(categoryIndex: number, patch: Partial<WikiCategory>) {
    onTreeChange(replaceCategory(tree, categoryIndex, { ...tree.categories[categoryIndex], ...patch }));
  }

  function updateCategoryTitle(categoryIndex: number, title: string) {
    updateCategory(categoryIndex, {
      title,
      slug: slugifyInput(title) || `category_${categoryIndex + 1}`,
    });
  }

  function updateSection(categoryIndex: number, sectionIndex: number, patch: Partial<WikiSection>) {
    const category = tree.categories[categoryIndex];
    updateCategory(categoryIndex, {
      sections: category.sections.map((section, index) =>
        index === sectionIndex ? { ...section, ...patch } : section,
      ),
    });
  }

  function addDocument(categoryIndex: number, sectionIndex: number, title: string) {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      toast.error("Enter a document title.");
      return;
    }

    const section = tree.categories[categoryIndex].sections[sectionIndex];
    updateSection(categoryIndex, sectionIndex, {
      documents: [
        ...section.documents,
        createDocument(section.documents.length + 1, cleanTitle, reviewByDefault),
      ],
    });
    setNewDocumentTarget(null);
    setNewDocumentTitle("");
  }

  function deleteDocument(target: DocumentLocation) {
    const category = tree.categories[target.categoryIndex];
    const section = category.sections[target.sectionIndex];
    updateSection(target.categoryIndex, target.sectionIndex, {
      documents: section.documents.filter((_, index) => index !== target.documentIndex),
    });
    setDeleteDocumentTarget(null);
  }

  return (
    <Sidebar
      variant="floating"
      collapsible="offcanvas"
      className="top-[65px] h-[calc(100svh-65px)]"
    >
      <SidebarHeader>
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">Wiki</p>
            <p className="text-xs text-sidebar-foreground/70">Categories and documents</p>
          </div>
        {canEdit && !structureEdit ? (
          <Button type="button" variant="outline" size="sm" onClick={onStructureEditChange}>
              Edit
          </Button>
        ) : null}
        </div>
      </SidebarHeader>

      {structureEdit ? (
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Structure editor</SidebarGroupLabel>
            <SidebarGroupContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                onTreeChange({
                  categories: [...tree.categories, createCategory(tree.categories.length + 1)],
                })
              }
            >
              Add category
            </Button>
            <Button type="button" size="sm" onClick={onSaveStructure} disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={onCancelStructure} disabled={saving}>
              Cancel
            </Button>
          </div>

          {tree.categories.map((category, categoryIndex) => (
            <div
              key={category.id || categoryIndex}
              className="space-y-2 rounded-lg border border-border p-2"
              onDragOver={allowDrop}
              onDrop={(event) => dropOnCategory(event, categoryIndex)}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">Category</span>
                <button
                  type="button"
                  draggable
                  onDragStart={(event) => startDrag(event, { type: "category", categoryIndex })}
                  onDragEnd={() => setDragItem(null)}
                  className="cursor-grab rounded-md border border-border px-2 py-1 text-xs text-muted-foreground active:cursor-grabbing"
                >
                  Drag
                </button>
              </div>
              <Input
                value={category.title}
                onChange={(event) => updateCategoryTitle(categoryIndex, event.target.value)}
                placeholder="Category title"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={() => setEditCategoryIndex(categoryIndex)}
              >
                Edit Cat
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    updateCategory(categoryIndex, {
                      sections: [...category.sections, createSection(category.sections.length + 1)],
                    })
                  }
                >
                  Add subcat
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    onTreeChange({
                      categories: tree.categories.filter((_, index) => index !== categoryIndex),
                    })
                  }
                >
                  Remove
                </Button>
              </div>

              {category.sections.map((section, sectionIndex) => (
                <div
                  key={section.id || sectionIndex}
                  className="space-y-2 border-l border-border pl-2"
                  onDragOver={allowDrop}
                  onDrop={(event) => dropOnSection(event, categoryIndex, sectionIndex)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">Subcategory</span>
                    <button
                      type="button"
                      draggable
                      onDragStart={(event) =>
                        startDrag(event, { type: "section", categoryIndex, sectionIndex })
                      }
                      onDragEnd={() => setDragItem(null)}
                      className="cursor-grab rounded-md border border-border px-2 py-1 text-xs text-muted-foreground active:cursor-grabbing"
                    >
                      Drag
                    </button>
                  </div>
                  <Input
                    value={section.title}
                    onChange={(event) =>
                      updateSection(categoryIndex, sectionIndex, { title: event.target.value })
                    }
                    placeholder="Subcategory title"
                  />
                  <Input
                    value={section.slug}
                    onChange={(event) =>
                      updateSection(categoryIndex, sectionIndex, { slug: event.target.value })
                    }
                    placeholder="subcategory_slug"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setNewDocumentTarget({ categoryIndex, sectionIndex });
                        setNewDocumentTitle("");
                      }}
                    >
                      Add doc
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() =>
                        updateCategory(categoryIndex, {
                          sections: category.sections.filter((_, index) => index !== sectionIndex),
                        })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="space-y-1">
                    {section.documents.map((document, documentIndex) => (
                      <div
                        key={document.id || document.slug}
                        className="flex items-center gap-1"
                        onDragOver={allowDrop}
                        onDrop={(event) =>
                          dropOnDocument(event, categoryIndex, sectionIndex, documentIndex)
                        }
                      >
                        <button
                          type="button"
                          draggable
                          onDragStart={(event) =>
                            startDrag(event, {
                              type: "document",
                              categoryIndex,
                              sectionIndex,
                              documentIndex,
                            })
                          }
                          onDragEnd={() => setDragItem(null)}
                          className="cursor-grab rounded-md border border-border px-1.5 py-1 text-[10px] text-muted-foreground active:cursor-grabbing"
                        >
                          Drag
                        </button>
                        <Link
                          href={`/wiki/${document.slug}`}
                          className={cn(
                            "min-w-0 flex-1 rounded-md px-2 py-1 text-xs transition-colors hover:bg-muted",
                            activeDocument?.slug === document.slug && "bg-secondary text-secondary-foreground",
                          )}
                        >
                          {document.title}
                        </Link>
                        <Button
                          type="button"
                          size="xs"
                          variant="destructive"
                          onClick={() =>
                            setDeleteDocumentTarget({ categoryIndex, sectionIndex, documentIndex })
                          }
                        >
                          Delete
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      ) : (
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton render={<Link href="/wiki" />} isActive={!activeCategory && !activeDocument}>
                    Wiki home
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarSeparator />
          {tree.categories.map((category) => {
            return (
              <Collapsible
                key={`${category.id || category.slug}-${searchQuery}`}
                defaultOpen
              >
                <SidebarGroup>
                  <div className="flex items-center gap-1 px-2 py-1">
                    <Link
                      href={`/wiki/category/${category.slug}`}
                      className={cn(
                        "min-w-0 flex-1 rounded-md px-2 py-1 text-sm font-medium hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                        activeCategory?.slug === category.slug &&
                          !activeDocument &&
                          "bg-sidebar-accent text-sidebar-accent-foreground",
                      )}
                    >
                      {category.title}
                    </Link>
                    <CollapsibleTrigger className="rounded-md p-1 text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[panel-open]:[&_svg]:rotate-180">
                      <ChevronDownIcon className="size-4 transition-transform" />
                      <span className="sr-only">Toggle {category.title}</span>
                    </CollapsibleTrigger>
                  </div>
                  <CollapsibleContent>
                    <SidebarGroupContent>
                      {category.sections.map((section) => {
                        return (
                          <Collapsible
                            key={`${section.id || section.slug}-${searchQuery}`}
                            defaultOpen
                          >
                            <div className="space-y-1 py-1">
                              <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-xs font-medium uppercase tracking-wide text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[panel-open]:[&_svg]:rotate-180">
                                <span className="min-w-0 truncate">{section.title}</span>
                                <ChevronDownIcon className="size-3.5 shrink-0 transition-transform" />
                              </CollapsibleTrigger>
                              <CollapsibleContent>
                                <SidebarMenu>
                                  {section.documents.map((document) => {
                                    const active = activeDocument?.slug === document.slug;
                                    const hasHeadings = Boolean(document.headings?.length);
                                    if (!active || !hasHeadings) {
                                      return (
                                        <SidebarMenuItem key={document.id || document.slug}>
                                          <SidebarMenuButton
                                            render={<Link href={`/wiki/${document.slug}`} />}
                                            isActive={active}
                                            tooltip={document.title}
                                          >
                                            {document.title}
                                          </SidebarMenuButton>
                                        </SidebarMenuItem>
                                      );
                                    }

                                    return (
                                      <SidebarMenuItem key={document.id || document.slug}>
                                        <Collapsible defaultOpen={active}>
                                          <div className="flex items-center gap-1">
                                            <SidebarMenuButton
                                              render={<Link href={`/wiki/${document.slug}`} />}
                                              isActive={active}
                                              tooltip={document.title}
                                              className="min-w-0 flex-1"
                                            >
                                              {document.title}
                                            </SidebarMenuButton>
                                            <CollapsibleTrigger className="rounded-md p-1 text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[panel-open]:[&_svg]:rotate-180">
                                              <ChevronDownIcon className="size-3.5 transition-transform" />
                                              <span className="sr-only">Toggle {document.title} headings</span>
                                            </CollapsibleTrigger>
                                          </div>
                                          <CollapsibleContent>
                                            <SidebarMenuSub>
                                              {document.headings?.map((heading) => (
                                                <SidebarMenuSubItem key={heading.id}>
                                                  <SidebarMenuSubButton
                                                    render={<Link href={`/wiki/${document.slug}#${heading.id}`} />}
                                                    className={cn(
                                                      heading.level === 3 && "pl-5",
                                                      heading.level === 4 && "pl-7",
                                                    )}
                                                  >
                                                    {heading.text}
                                                  </SidebarMenuSubButton>
                                                </SidebarMenuSubItem>
                                              ))}
                                            </SidebarMenuSub>
                                          </CollapsibleContent>
                                        </Collapsible>
                                      </SidebarMenuItem>
                                    );
                                  })}
                                </SidebarMenu>
                              </CollapsibleContent>
                            </div>
                          </Collapsible>
                        );
                      })}
                      {activeCategory?.slug === category.slug && !activeDocument && category.headings?.length ? (
                        <SidebarMenuSub>
                          {category.headings.map((heading) => (
                            <SidebarMenuSubItem key={heading.id}>
                              <SidebarMenuSubButton
                                render={<Link href={`/wiki/category/${category.slug}#${heading.id}`} />}
                                className={cn(
                                  heading.level === 3 && "pl-5",
                                  heading.level === 4 && "pl-7",
                                )}
                              >
                                {heading.text}
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          ))}
                        </SidebarMenuSub>
                      ) : null}
                    </SidebarGroupContent>
                  </CollapsibleContent>
                  <SidebarSeparator />
                </SidebarGroup>
              </Collapsible>
            );
          })}
        </SidebarContent>
      )}
      <SidebarRail />
      <Dialog
        open={Boolean(newDocumentTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setNewDocumentTarget(null);
            setNewDocumentTitle("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New document</DialogTitle>
            <DialogDescription>
              Enter a title. The initial slug will be generated from it automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="new-wiki-document-title">Title</Label>
            <Input
              id="new-wiki-document-title"
              value={newDocumentTitle}
              onChange={(event) => setNewDocumentTitle(event.target.value)}
              placeholder="Document title"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setNewDocumentTarget(null);
                setNewDocumentTitle("");
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!newDocumentTarget) return;
                addDocument(
                  newDocumentTarget.categoryIndex,
                  newDocumentTarget.sectionIndex,
                  newDocumentTitle,
                );
              }}
            >
              Create document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(editingCategory)}
        onOpenChange={(open) => {
          if (!open) setEditCategoryIndex(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit category details</DialogTitle>
            <DialogDescription>
              Adjust the URL slug and optional description shown on wiki home cards.
            </DialogDescription>
          </DialogHeader>
          {editingCategory && editCategoryIndex !== null ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="wiki-category-slug">Slug</Label>
                <Input
                  id="wiki-category-slug"
                  value={editingCategory.slug}
                  onChange={(event) =>
                    updateCategory(editCategoryIndex, { slug: slugifyInput(event.target.value) })
                  }
                  placeholder="category_slug"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="wiki-category-description">Description</Label>
                <Textarea
                  id="wiki-category-description"
                  value={editingCategory.summary}
                  onChange={(event) =>
                    updateCategory(editCategoryIndex, { summary: event.target.value })
                  }
                  placeholder="Optional description shown on the wiki home card"
                />
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" onClick={() => setEditCategoryIndex(null)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={Boolean(deleteDocumentTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteDocumentTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete document?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the document from the wiki structure. The change is only persisted when you save the structure.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (deleteDocumentTarget) deleteDocument(deleteDocumentTarget);
              }}
            >
              Delete document
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Sidebar>
  );
}

function WikiDocumentView({
  document,
  wikiLinkOptions,
  canEdit,
  editing,
  saving,
  onEdit,
  onCancelEdit,
  onSave,
}: {
  document: WikiDocument | null;
  wikiLinkOptions: WikiLinkOption[];
  canEdit: boolean;
  editing: boolean;
  saving: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSave: (document: WikiDocument) => void;
}) {
  if (!document) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No wiki documents yet</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground">
          A wiki editor can add the first category, subcategory, and document from the sidebar.
        </CardContent>
      </Card>
    );
  }

  if (editing) {
    return (
      <WikiDocumentInlineEditor
        key={document.id || document.slug}
        document={document}
        wikiLinkOptions={wikiLinkOptions}
        saving={saving}
        onCancel={onCancelEdit}
        onSave={onSave}
      />
    );
  }

  return (
    <article className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-3">
          <h1 className="text-3xl font-semibold tracking-tight">{document.title}</h1>
          {document.needsReview ? <NeedsReviewBanner /> : null}
          {document.summary ? <p className="text-lg text-muted-foreground">{document.summary}</p> : null}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {document.authorName ? <span>Author: {document.authorName}</span> : null}
            <WikiViewCount viewCount={document.viewCount} />
            {document.updatedByName ? <span>Last updated by: {document.updatedByName}</span> : null}
            {document.updatedAt ? <span>Updated {new Date(document.updatedAt).toLocaleString()}</span> : null}
          </div>
        </div>
        {canEdit ? (
          <Button type="button" variant="secondary" onClick={onEdit}>
            Edit document
          </Button>
        ) : null}
      </div>
      {document.coverImageUrl ? (
        <Image
          src={document.coverImageUrl}
          alt=""
          width={1200}
          height={520}
          className="max-h-[520px] w-full rounded-xl border border-border object-cover"
          unoptimized
        />
      ) : null}
      <RichTextContent value={document.bodyHtml} className="text-base leading-7" />
    </article>
  );
}

function WikiMissingWarning({ message }: { message: string | null | undefined }) {
  if (!message) return null;

  return (
    <Alert variant="destructive">
      <AlertTitle>Wiki page not found</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

function NeedsReviewBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100",
        compact && "rounded-none border-x-0 border-t-0",
      )}
    >
      Needs Review
    </div>
  );
}

function WikiHomeView({
  tree,
  missingWarning,
  searchQuery,
}: {
  tree: WikiTree;
  missingWarning?: string | null;
  searchQuery?: string;
}) {
  if (!tree.categories.length) {
    return (
      <div className="space-y-4">
        <WikiMissingWarning message={missingWarning} />
        <Card>
          <CardHeader>
            <CardTitle>{searchQuery?.trim() ? "No matching wiki pages" : "Wiki home"}</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground">
            {searchQuery?.trim()
              ? "No categories, subcategories, or documents match your search."
              : "No wiki categories have been created yet."}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WikiMissingWarning message={missingWarning} />
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Wiki</h1>
        <p className="mt-2 text-muted-foreground">
          Browse unit documentation by category.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tree.categories.map((category) => (
          <Link key={category.id || category.slug} href={`/wiki/category/${category.slug}`}>
            <Card className="h-full transition-colors hover:bg-muted/40">
              {categoryHasNeedsReview(category) ? <NeedsReviewBanner compact /> : null}
              {category.coverImageUrl ? (
                <Image
                  src={category.coverImageUrl}
                  alt=""
                  width={640}
                  height={240}
                  className="h-40 w-full object-cover"
                  unoptimized
                />
              ) : null}
              <CardHeader>
                <CardTitle>{category.title}</CardTitle>
              </CardHeader>
              {category.summary ? (
                <CardContent className="text-sm text-muted-foreground">
                  {category.summary}
                </CardContent>
              ) : null}
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

function WikiCategoryView({
  category,
  searchQuery,
  canEdit,
  onEdit,
}: {
  category: WikiCategory | null;
  searchQuery?: string;
  canEdit: boolean;
  onEdit: () => void;
}) {
  if (!category) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{searchQuery?.trim() ? "No matching documents" : "Category not found"}</CardTitle>
        </CardHeader>
        {searchQuery?.trim() ? (
          <CardContent className="text-muted-foreground">
            No subcategories or documents in this category match your search.
          </CardContent>
        ) : null}
      </Card>
    );
  }

  return (
    <article className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-3">
          <h1 className="text-3xl font-semibold tracking-tight">{category.title}</h1>
          {category.summary ? <p className="text-lg text-muted-foreground">{category.summary}</p> : null}
        </div>
        {canEdit ? (
          <Button type="button" variant="secondary" onClick={onEdit}>
            Edit category page
          </Button>
        ) : null}
      </div>
      {category.coverImageUrl ? (
        <Image
          src={category.coverImageUrl}
          alt=""
          width={1200}
          height={520}
          className="max-h-[520px] w-full rounded-xl border border-border object-cover"
          unoptimized
        />
      ) : null}
      <RichTextContent value={category.bodyHtml} className="text-base leading-7" />
      <div className="space-y-6">
        {category.sections
          .filter((section) => section.documents.length > 0)
          .map((section) => (
            <section key={section.id || section.slug} className="space-y-3">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">{section.title}</h2>
                <p className="text-sm text-muted-foreground">
                  {section.documents.length} document{section.documents.length === 1 ? "" : "s"}
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {section.documents.map((document) => (
                  <Link key={document.id || document.slug} href={`/wiki/${document.slug}`}>
                    <Card className="h-full transition-colors hover:bg-muted/40">
                      {document.needsReview ? <NeedsReviewBanner compact /> : null}
                      <CardHeader>
                        <CardTitle className="text-base">{document.title}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3 text-sm text-muted-foreground">
                        {document.summary ? <p>{document.summary}</p> : null}
                        <div className="space-y-1 text-xs">
                          {document.authorName ? <p>Author: {document.authorName}</p> : null}
                          <p>
                            <WikiViewCount viewCount={document.viewCount} />
                          </p>
                          {document.updatedAt ? (
                            <p>Updated {new Date(document.updatedAt).toLocaleDateString()}</p>
                          ) : null}
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          ))}
      </div>
    </article>
  );
}

function WikiDocumentInlineEditor({
  document,
  wikiLinkOptions,
  saving,
  onCancel,
  onSave,
}: {
  document: WikiDocument;
  wikiLinkOptions: WikiLinkOption[];
  saving: boolean;
  onCancel: () => void;
  onSave: (document: WikiDocument) => void;
}) {
  const [draft, setDraft] = useState<WikiDocument>(document);

  return (
    <article className="space-y-6">
      <Card>
        <CardHeader className="space-y-2">
          <CardTitle>Edit document</CardTitle>
          <p className="text-sm text-muted-foreground">
            Edit this document in place. Categories and subcategories are managed in the sidebar.
          </p>
        </CardHeader>
        <CardContent>
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Slug</Label>
              <Input
                value={draft.slug}
                onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Permission</Label>
              <WikiAccessRoleSelect
                value={draft.requiredRole}
                onChange={(requiredRole) => setDraft({ ...draft, requiredRole })}
              />
            </div>
            <label className="flex items-start gap-3 rounded-lg border border-border p-3 md:col-span-2">
              <Checkbox
                checked={draft.needsReview}
                onCheckedChange={(checked) => setDraft({ ...draft, needsReview: Boolean(checked) })}
                className="mt-1"
              />
              <span className="space-y-1">
                <span className="block text-sm font-medium">Needs Review</span>
                <span className="block text-sm text-muted-foreground">
                  Only admins and Wiki Editors can view this document until review is cleared.
                </span>
              </span>
            </label>
          </div>
          <div className="space-y-2">
            <Label>Summary</Label>
            <Textarea
              value={draft.summary}
              onChange={(event) => setDraft({ ...draft, summary: event.target.value })}
            />
          </div>
          <ImageUrlOrUpload
            value={draft.coverImageUrl}
            onChange={(coverImageUrl) => setDraft({ ...draft, coverImageUrl })}
            folder="wiki"
            label="Cover image"
          />
          <div className="space-y-2">
            <Label>Body</Label>
            <RichTextEditor
              value={draft.bodyHtml}
              onChange={(bodyHtml) => setDraft({ ...draft, bodyHtml })}
              wikiLinkOptions={wikiLinkOptions}
            />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <Button type="button" onClick={() => onSave(draft)} disabled={saving}>
            {saving ? "Saving..." : "Save document"}
          </Button>
        </div>
        </CardContent>
      </Card>
    </article>
  );
}

function CategoryEditorDialog({
  open,
  category,
  wikiLinkOptions,
  saving,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  category: WikiCategory | null;
  wikiLinkOptions: WikiLinkOption[];
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (category: WikiCategory) => void;
}) {
  const [draft, setDraft] = useState<WikiCategory | null>(category);

  if (!draft) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setDraft(category);
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-h-[92vh] max-w-[calc(100%-2rem)] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Edit category page</DialogTitle>
          <DialogDescription>
            Edit the default page shown when this wiki category is opened.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Slug</Label>
              <Input
                value={draft.slug}
                onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Permission</Label>
              <WikiAccessRoleSelect
                value={draft.requiredRole}
                onChange={(requiredRole) => setDraft({ ...draft, requiredRole })}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Summary</Label>
            <Textarea
              value={draft.summary}
              onChange={(event) => setDraft({ ...draft, summary: event.target.value })}
            />
          </div>
          <ImageUrlOrUpload
            value={draft.coverImageUrl}
            onChange={(coverImageUrl) => setDraft({ ...draft, coverImageUrl })}
            folder="wiki"
            label="Cover image"
          />
          <div className="space-y-2">
            <Label>Body</Label>
            <RichTextEditor
              value={draft.bodyHtml}
              onChange={(bodyHtml) => setDraft({ ...draft, bodyHtml })}
              wikiLinkOptions={wikiLinkOptions}
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button type="button" onClick={() => onSave(draft)} disabled={saving}>
            {saving ? "Saving..." : "Save category page"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function WikiBoard({
  initialTree,
  activeSlug,
  activeCategorySlug = null,
  canEdit,
  reviewByDefault = false,
  missingWarning = null,
  viewMode = "document",
}: WikiBoardProps) {
  const router = useRouter();
  const [tree, setTree] = useState(initialTree);
  const [structureDraft, setStructureDraft] = useState<WikiTree | null>(null);
  const [documentEditSlug, setDocumentEditSlug] = useState<string | null>(null);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [saving, startSaving] = useTransition();
  const activeTree = structureDraft ?? tree;
  const searchedTree = useMemo(
    () => (structureDraft ? activeTree : filterWikiTreeBySearch(activeTree, searchQuery)),
    [activeTree, searchQuery, structureDraft],
  );
  const activeDocument = useMemo(
    () => (viewMode === "document" ? findDocument(activeTree, activeSlug) : null),
    [activeTree, activeSlug, viewMode],
  );
  const activeCategory = useMemo(
    () => (viewMode === "category" ? findCategory(activeTree, activeCategorySlug) : null),
    [activeTree, activeCategorySlug, viewMode],
  );
  const activeCategoryIndex = useMemo(
    () => (viewMode === "category" ? findCategoryIndex(activeTree, activeCategorySlug) : -1),
    [activeTree, activeCategorySlug, viewMode],
  );
  const activeLocation = useMemo(
    () => findDocumentLocation(activeTree, activeDocument?.slug ?? null),
    [activeTree, activeDocument?.slug],
  );
  const displayedCategory = useMemo(
    () => (viewMode === "category" ? findCategory(searchedTree, activeCategorySlug) : null),
    [searchedTree, activeCategorySlug, viewMode],
  );
  const breadcrumbs = useMemo(
    () =>
      buildWikiBreadcrumbs({
        tree: activeTree,
        viewMode,
        activeCategory,
        activeDocument,
        activeLocation,
      }),
    [activeTree, activeCategory, activeDocument, activeLocation, viewMode],
  );
  const wikiLinkOptions = useMemo(() => buildWikiLinkOptions(activeTree), [activeTree]);

  function persistTree(nextTree: WikiTree, onSaved?: (savedTree: WikiTree) => void) {
    startSaving(async () => {
      const result = await saveWikiTreeAction(nextTree);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setTree(result.data);
      setStructureDraft(null);
      onSaved?.(result.data);
      router.refresh();
      toast.success("Wiki saved.");
    });
  }

  function saveStructure() {
    if (!structureDraft) return;
    persistTree(structureDraft);
  }

  function saveDocument(document: WikiDocument) {
    if (!activeLocation) return;
    const nextTree = replaceDocument(activeTree, activeLocation, {
      ...document,
      needsReview: reviewByDefault ? true : document.needsReview,
    });
    persistTree(nextTree, () => setDocumentEditSlug(null));
  }

  function saveCategory(category: WikiCategory) {
    if (activeCategoryIndex === -1) return;
    const nextTree = replaceCategory(activeTree, activeCategoryIndex, category);
    persistTree(nextTree, () => setCategoryDialogOpen(false));
  }

  return (
    <SidebarProvider
      className="min-h-[calc(100svh-65px)]"
      style={
        {
          "--sidebar-width": "20rem",
        } as CSSProperties
      }
    >
      <WikiSidebar
        tree={searchedTree}
        activeDocument={activeDocument}
        activeCategory={activeCategory}
        searchQuery={searchQuery}
        canEdit={canEdit}
        reviewByDefault={reviewByDefault}
        structureEdit={Boolean(structureDraft)}
        onStructureEditChange={() => setStructureDraft(structuredClone(tree))}
        onTreeChange={setStructureDraft}
        onSaveStructure={saveStructure}
        onCancelStructure={() => setStructureDraft(null)}
        saving={saving}
      />
      <SidebarInset className="min-w-0 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-col gap-3">
          <div className="flex items-start gap-2">
          <SidebarTrigger />
          <div className="min-w-0 space-y-2">
            <WikiBreadcrumbs items={breadcrumbs} />
            <h1 className="text-xl font-semibold tracking-tight">
              {activeDocument?.title ?? activeCategory?.title ?? "Wiki"}
            </h1>
          </div>
          </div>
          {!structureDraft ? (
            <div className="relative max-w-xl">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search wiki..."
                className="pl-9"
              />
            </div>
          ) : null}
        </div>
        {viewMode === "home" ? (
          <WikiHomeView tree={searchedTree} missingWarning={missingWarning} searchQuery={searchQuery} />
        ) : viewMode === "category" ? (
          <WikiCategoryView
            category={searchQuery.trim() ? displayedCategory : activeCategory}
            searchQuery={searchQuery}
            canEdit={canEdit && !structureDraft}
            onEdit={() => setCategoryDialogOpen(true)}
          />
        ) : (
          <WikiDocumentView
            document={activeDocument}
            wikiLinkOptions={wikiLinkOptions}
            canEdit={canEdit && !structureDraft}
            editing={documentEditSlug === activeDocument?.slug && canEdit && !structureDraft}
            saving={saving}
            onEdit={() => setDocumentEditSlug(activeDocument?.slug ?? null)}
            onCancelEdit={() => setDocumentEditSlug(null)}
            onSave={saveDocument}
          />
        )}
      </SidebarInset>
      {categoryDialogOpen ? (
        <CategoryEditorDialog
          open={categoryDialogOpen}
          category={activeCategory}
          wikiLinkOptions={wikiLinkOptions}
          saving={saving}
          onOpenChange={setCategoryDialogOpen}
          onSave={saveCategory}
        />
      ) : null}
    </SidebarProvider>
  );
}
