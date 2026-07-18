import { getAccess } from "@/lib/rbac/get-access";
import type { AccessContext } from "@/lib/rbac/types";
import { extractRichTextHeadings } from "@/lib/rich-text/sanitize";
import { canEditWiki as canEditWikiAccess, canViewWikiReview } from "@/lib/sr-settings/permissions";
import { canViewWikiRole, normalizeWikiAccessRole } from "@/lib/wiki/access";
import { prisma } from "@/lib/prisma";
import type { WikiCategory, WikiDocument, WikiTree } from "@/lib/wiki/types";

function mapDocument(row: {
  id: string;
  title: string;
  slug: string;
  summary: string;
  bodyHtml: string;
  coverImageUrl: string;
  requiredRole: string;
  needsReview: boolean;
  authorName: string;
  updatedByName: string;
  viewCount: number;
  sortOrder: number;
  updatedAt: Date;
}): WikiDocument {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    summary: row.summary,
    bodyHtml: row.bodyHtml,
    coverImageUrl: row.coverImageUrl,
    requiredRole: normalizeWikiAccessRole(row.requiredRole),
    needsReview: row.needsReview,
    authorName: row.authorName,
    updatedByName: row.updatedByName,
    viewCount: row.viewCount,
    sortOrder: row.sortOrder,
    updatedAt: row.updatedAt.toISOString(),
    headings: extractRichTextHeadings(row.bodyHtml),
  };
}

export async function loadWikiTree(): Promise<WikiTree> {
  const categories = await prisma.wikiCategory.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      sections: {
        orderBy: { sortOrder: "asc" },
        include: {
          documents: {
            orderBy: { sortOrder: "asc" },
          },
        },
      },
    },
  });

  return {
    categories: categories.map<WikiCategory>((category) => ({
      id: category.id,
      title: category.title,
      slug: category.slug,
      summary: category.summary,
      bodyHtml: category.bodyHtml,
      coverImageUrl: category.coverImageUrl,
      requiredRole: normalizeWikiAccessRole(category.requiredRole),
      sortOrder: category.sortOrder,
      headings: extractRichTextHeadings(category.bodyHtml),
      sections: category.sections.map((section) => ({
        id: section.id,
        title: section.title,
        slug: section.slug,
        sortOrder: section.sortOrder,
        documents: section.documents.map(mapDocument),
      })),
    })),
  };
}

export function filterWikiTreeForAccess(tree: WikiTree, access: AccessContext): WikiTree {
  return {
    categories: tree.categories
      .filter((category) => canViewWikiRole(access, category.requiredRole))
      .map((category) => ({
        ...category,
        sections: category.sections
          .map((section) => ({
            ...section,
            documents: section.documents.filter((document) =>
              canViewWikiRole(access, document.requiredRole) &&
              (!document.needsReview || canViewWikiReview(access.flags)),
            ),
          }))
          .filter((section) => section.documents.length > 0),
      })),
  };
}

export function findFirstWikiDocument(tree: WikiTree): WikiDocument | null {
  for (const category of tree.categories) {
    for (const section of category.sections) {
      const first = section.documents[0];
      if (first) return first;
    }
  }
  return null;
}

export function findWikiDocumentBySlug(tree: WikiTree, slug: string): WikiDocument | null {
  for (const category of tree.categories) {
    for (const section of category.sections) {
      const match = section.documents.find((document) => document.slug === slug);
      if (match) return match;
    }
  }
  return null;
}

export function findWikiDocumentLocationBySlug(
  tree: WikiTree,
  slug: string,
): { category: WikiCategory; document: WikiDocument } | null {
  for (const category of tree.categories) {
    for (const section of category.sections) {
      const document = section.documents.find((item) => item.slug === slug);
      if (document) return { category, document };
    }
  }
  return null;
}

export function findWikiCategoryBySlug(tree: WikiTree, slug: string): WikiCategory | null {
  return tree.categories.find((category) => category.slug === slug) ?? null;
}

export function updateWikiDocumentViewCount(
  tree: WikiTree,
  documentId: string,
  viewCount: number,
): WikiTree {
  return {
    categories: tree.categories.map((category) => ({
      ...category,
      sections: category.sections.map((section) => ({
        ...section,
        documents: section.documents.map((document) =>
          document.id === documentId ? { ...document, viewCount } : document,
        ),
      })),
    })),
  };
}

export async function canEditWiki(): Promise<boolean> {
  const access = await getAccess();
  return access.authenticated && canEditWikiAccess(access.flags);
}
