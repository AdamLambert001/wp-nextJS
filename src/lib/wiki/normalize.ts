import { sanitizeRichTextMarkup } from "@/lib/rich-text/sanitize";
import { slugifyInput } from "@/lib/sr-settings/slug";
import { normalizeWikiAccessRole } from "@/lib/wiki/access";
import type { WikiCategory, WikiTree } from "@/lib/wiki/types";

function asString(value: unknown): string {
  return String(value ?? "").trim();
}

function asNonNegativeInteger(value: unknown): number {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : 0;
}

function uniqueSlug(base: string, seen: Set<string>, fallback: string) {
  const cleanBase = slugifyInput(base) || fallback;
  let slug = cleanBase;
  let index = 2;
  while (seen.has(slug)) {
    slug = `${cleanBase}_${index}`;
    index += 1;
  }
  seen.add(slug);
  return slug;
}

export function normalizeWikiTree(input: unknown): WikiTree {
  const rawCategories =
    input && typeof input === "object" && Array.isArray((input as { categories?: unknown }).categories)
      ? ((input as { categories: unknown[] }).categories)
      : [];
  const categorySlugs = new Set<string>();
  const documentSlugs = new Set<string>();

  const categories: WikiCategory[] = rawCategories.map((rawCategory, categoryIndex) => {
    const category = rawCategory as Partial<WikiCategory>;
    const title = asString(category.title) || `Category ${categoryIndex + 1}`;
    const sectionSlugs = new Set<string>();
    const rawSections = Array.isArray(category.sections) ? category.sections : [];

    return {
      id: asString(category.id),
      title,
      slug: uniqueSlug(asString(category.slug) || title, categorySlugs, `category_${categoryIndex + 1}`),
      summary: asString(category.summary).slice(0, 500),
      bodyHtml: sanitizeRichTextMarkup(asString(category.bodyHtml)),
      coverImageUrl: asString(category.coverImageUrl),
      requiredRole: normalizeWikiAccessRole(category.requiredRole),
      sortOrder: categoryIndex,
      sections: rawSections.map((rawSection, sectionIndex) => {
        const section = rawSection as Partial<WikiCategory["sections"][number]>;
        const sectionTitle = asString(section.title) || `Section ${sectionIndex + 1}`;
        const rawDocuments = Array.isArray(section.documents) ? section.documents : [];

        return {
          id: asString(section.id),
          title: sectionTitle,
          slug: uniqueSlug(
            asString(section.slug) || sectionTitle,
            sectionSlugs,
            `section_${sectionIndex + 1}`,
          ),
          sortOrder: sectionIndex,
          documents: rawDocuments.map((rawDocument, documentIndex) => {
            const document = rawDocument as Partial<WikiCategory["sections"][number]["documents"][number]>;
            const documentTitle = asString(document.title) || `Document ${documentIndex + 1}`;

            return {
              id: asString(document.id),
              title: documentTitle,
              slug: uniqueSlug(
                asString(document.slug) || documentTitle,
                documentSlugs,
                `document_${documentIndex + 1}`,
              ),
              summary: asString(document.summary).slice(0, 500),
              bodyHtml: sanitizeRichTextMarkup(asString(document.bodyHtml)),
              coverImageUrl: asString(document.coverImageUrl),
              requiredRole: normalizeWikiAccessRole(document.requiredRole),
              needsReview: Boolean(document.needsReview),
              authorName: asString(document.authorName),
              updatedByName: asString(document.updatedByName),
              viewCount: asNonNegativeInteger(document.viewCount),
              sortOrder: documentIndex,
              updatedAt: document.updatedAt ?? null,
            };
          }),
        };
      }),
    };
  });

  return { categories };
}

export function createEmptyWikiTree(): WikiTree {
  return { categories: [] };
}
