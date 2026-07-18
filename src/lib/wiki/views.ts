import { prisma } from "@/lib/prisma";

export async function recordWikiDocumentView(documentId: string): Promise<number> {
  const [document] = await prisma.$queryRaw<{ view_count: number }[]>`
    UPDATE "wiki_documents"
    SET "view_count" = "view_count" + 1
    WHERE "id" = ${documentId}
    RETURNING "view_count"
  `;

  if (!document) {
    throw new Error("Wiki document not found.");
  }

  return document.view_count;
}
