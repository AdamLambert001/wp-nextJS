import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WikiBoard } from "@/components/wiki/wiki-board";
import { getAccess } from "@/lib/rbac/get-access";
import { canEditLore } from "@/lib/sr-settings/permissions";
import { canViewWikiRole } from "@/lib/wiki/access";
import {
  filterWikiTreeForAccess,
  findWikiDocumentBySlug,
  loadWikiTree,
} from "@/lib/wiki/load";
import { buildWikiMetadata, restrictedWikiMetadata } from "@/lib/wiki/metadata";

type WikiDocumentPageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: WikiDocumentPageProps): Promise<Metadata> {
  const { slug } = await params;
  const [tree, access] = await Promise.all([loadWikiTree(), getAccess()]);
  const document = findWikiDocumentBySlug(tree, slug);
  const canEdit = access.authenticated && canEditLore(access.flags);

  if (!document || (!canEdit && !canViewWikiRole(access, document.requiredRole))) {
    return restrictedWikiMetadata();
  }

  return buildWikiMetadata({
    title: document.title,
    summary: document.summary,
    coverImageUrl: document.coverImageUrl,
    fallbackDescription: `${document.title} wiki document.`,
  });
}

export default async function WikiDocumentPage({ params }: WikiDocumentPageProps) {
  const { slug } = await params;
  const [tree, access] = await Promise.all([loadWikiTree(), getAccess()]);
  const canEdit = access.authenticated && canEditLore(access.flags);
  const document = findWikiDocumentBySlug(tree, slug);

  if (!document) {
    redirect("/wiki?missing=document");
  }

  if (!canEdit && !canViewWikiRole(access, document.requiredRole)) {
    redirect("/wiki?missing=restricted");
  }

  const visibleTree = canEdit ? tree : filterWikiTreeForAccess(tree, access);

  return (
    <main className="w-full">
      <WikiBoard initialTree={visibleTree} activeSlug={slug} canEdit={canEdit} viewMode="document" />
    </main>
  );
}
