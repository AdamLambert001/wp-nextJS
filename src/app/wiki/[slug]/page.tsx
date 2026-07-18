import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WikiBoard } from "@/components/wiki/wiki-board";
import { getAccess } from "@/lib/rbac/get-access";
import { canEditWiki, canViewWikiReview, effectiveSrAdmin } from "@/lib/sr-settings/permissions";
import { canViewWikiRole } from "@/lib/wiki/access";
import {
  filterWikiTreeForAccess,
  findWikiDocumentBySlug,
  findWikiDocumentLocationBySlug,
  loadWikiTree,
  updateWikiDocumentViewCount,
} from "@/lib/wiki/load";
import { buildWikiMetadata, restrictedWikiMetadata } from "@/lib/wiki/metadata";
import { recordWikiDocumentView } from "@/lib/wiki/views";

type WikiDocumentPageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: WikiDocumentPageProps): Promise<Metadata> {
  const { slug } = await params;
  const [tree, access] = await Promise.all([loadWikiTree(), getAccess()]);
  const location = findWikiDocumentLocationBySlug(tree, slug);
  const document = location?.document ?? null;
  const canEdit = access.authenticated && canEditWiki(access.flags);

  if (
    !document ||
    (!canEdit && !canViewWikiRole(access, document.requiredRole)) ||
    (document.needsReview && !canViewWikiReview(access.flags))
  ) {
    return restrictedWikiMetadata();
  }

  return buildWikiMetadata({
    title: document.title,
    categoryTitle: location?.category.title,
    summary: document.summary,
    coverImageUrl: document.coverImageUrl,
    fallbackDescription: `${document.title} wiki document.`,
  });
}

export default async function WikiDocumentPage({ params }: WikiDocumentPageProps) {
  const { slug } = await params;
  const [tree, access] = await Promise.all([loadWikiTree(), getAccess()]);
  const canEdit = access.authenticated && canEditWiki(access.flags);
  const reviewByDefault = access.flags.srWikiEditor && !effectiveSrAdmin(access.flags);
  const document = findWikiDocumentBySlug(tree, slug);

  if (!document) {
    redirect("/wiki?missing=document");
  }

  if (
    (!canEdit && !canViewWikiRole(access, document.requiredRole)) ||
    (document.needsReview && !canViewWikiReview(access.flags))
  ) {
    redirect("/wiki?missing=restricted");
  }

  const visibleTree = canEdit ? tree : filterWikiTreeForAccess(tree, access);
  const viewCount = await recordWikiDocumentView(document.id);

  return (
    <main className="w-full">
      <WikiBoard
        initialTree={updateWikiDocumentViewCount(visibleTree, document.id, viewCount)}
        activeSlug={slug}
        canEdit={canEdit}
        reviewByDefault={reviewByDefault}
        viewMode="document"
      />
    </main>
  );
}
