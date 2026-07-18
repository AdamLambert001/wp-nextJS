import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { normalizeWikiTree } from "@/lib/wiki/normalize";
import { loadWikiTree } from "@/lib/wiki/load";
import type { WikiTree } from "@/lib/wiki/types";

type SaveWikiTreeOptions = {
  forceNeedsReview?: boolean;
  editorName?: string;
};

type ExistingWikiDocument = {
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
};

function wikiDocumentChanged(document: ExistingWikiDocument, next: WikiTree["categories"][number]["sections"][number]["documents"][number]) {
  return (
    document.title !== next.title ||
    document.slug !== next.slug ||
    document.summary !== next.summary ||
    document.bodyHtml !== next.bodyHtml ||
    document.coverImageUrl !== next.coverImageUrl ||
    document.requiredRole !== next.requiredRole ||
    document.needsReview !== next.needsReview
  );
}

export async function saveWikiTree(input: unknown, options: SaveWikiTreeOptions = {}): Promise<WikiTree> {
  const tree = normalizeWikiTree(input);
  const editorName = options.editorName?.trim() ?? "";
  const existingDocuments = new Map<string, ExistingWikiDocument>();

  const existingRows = await prisma.wikiDocument.findMany({
    select: {
      id: true,
      title: true,
      slug: true,
      summary: true,
      bodyHtml: true,
      coverImageUrl: true,
      requiredRole: true,
      needsReview: true,
      authorName: true,
      updatedByName: true,
      viewCount: true,
    },
  });

  for (const row of existingRows) {
    existingDocuments.set(row.id, row);
  }

  await prisma.$transaction(async (tx) => {
    await tx.wikiCategory.deleteMany();

    for (const category of tree.categories) {
      await tx.wikiCategory.create({
        data: {
          id: category.id || randomUUID(),
          title: category.title,
          slug: category.slug,
          summary: category.summary,
          bodyHtml: category.bodyHtml,
          coverImageUrl: category.coverImageUrl,
          requiredRole: category.requiredRole,
          sortOrder: category.sortOrder,
          sections: {
            create: category.sections.map((section) => ({
              id: section.id || randomUUID(),
              title: section.title,
              slug: section.slug,
              sortOrder: section.sortOrder,
              documents: {
                create: section.documents.map((document) => {
                  const existingDocument = existingDocuments.get(document.id);
                  const needsReview = options.forceNeedsReview ? true : document.needsReview;
                  const changed =
                    !existingDocument ||
                    wikiDocumentChanged(existingDocument, {
                      ...document,
                      needsReview,
                    });
                  const authorName = existingDocument?.authorName || document.authorName || editorName;
                  const updatedByName = changed
                    ? editorName || document.updatedByName || existingDocument?.updatedByName || authorName
                    : existingDocument.updatedByName || document.updatedByName || authorName;

                  return {
                    id: document.id || randomUUID(),
                    title: document.title,
                    slug: document.slug,
                    summary: document.summary,
                    bodyHtml: document.bodyHtml,
                    coverImageUrl: document.coverImageUrl,
                    requiredRole: document.requiredRole,
                    needsReview,
                    authorName,
                    updatedByName,
                    viewCount: existingDocument?.viewCount ?? document.viewCount,
                    sortOrder: document.sortOrder,
                  };
                }),
              },
            })),
          },
        },
      });
    }
  });

  return loadWikiTree();
}
