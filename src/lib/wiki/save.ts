import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { normalizeWikiTree } from "@/lib/wiki/normalize";
import { loadWikiTree } from "@/lib/wiki/load";
import type { WikiTree } from "@/lib/wiki/types";

export async function saveWikiTree(input: unknown): Promise<WikiTree> {
  const tree = normalizeWikiTree(input);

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
                create: section.documents.map((document) => ({
                  id: document.id || randomUUID(),
                  title: document.title,
                  slug: document.slug,
                  summary: document.summary,
                  bodyHtml: document.bodyHtml,
                  coverImageUrl: document.coverImageUrl,
                  requiredRole: document.requiredRole,
                  sortOrder: document.sortOrder,
                })),
              },
            })),
          },
        },
      });
    }
  });

  return loadWikiTree();
}
