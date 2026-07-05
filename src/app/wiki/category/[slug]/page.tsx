import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WikiBoard } from "@/components/wiki/wiki-board";
import { getAccess } from "@/lib/rbac/get-access";
import { canEditWiki, effectiveSrAdmin } from "@/lib/sr-settings/permissions";
import { canViewWikiRole } from "@/lib/wiki/access";
import {
  filterWikiTreeForAccess,
  findWikiCategoryBySlug,
  loadWikiTree,
} from "@/lib/wiki/load";
import { buildWikiMetadata, restrictedWikiMetadata } from "@/lib/wiki/metadata";

type WikiCategoryPageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: WikiCategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const [tree, access] = await Promise.all([loadWikiTree(), getAccess()]);
  const category = findWikiCategoryBySlug(tree, slug);
  const canEdit = access.authenticated && canEditWiki(access.flags);

  if (!category || (!canEdit && !canViewWikiRole(access, category.requiredRole))) {
    return restrictedWikiMetadata();
  }

  return buildWikiMetadata({
    title: category.title,
    summary: category.summary,
    coverImageUrl: category.coverImageUrl,
    fallbackDescription: `${category.title} wiki category.`,
  });
}

export default async function WikiCategoryPage({ params }: WikiCategoryPageProps) {
  const { slug } = await params;
  const [tree, access] = await Promise.all([loadWikiTree(), getAccess()]);
  const canEdit = access.authenticated && canEditWiki(access.flags);
  const reviewByDefault = access.flags.srWikiEditor && !effectiveSrAdmin(access.flags);
  const category = findWikiCategoryBySlug(tree, slug);

  if (!category) {
    redirect("/wiki?missing=category");
  }

  if (!canEdit && !canViewWikiRole(access, category.requiredRole)) {
    redirect("/wiki?missing=restricted");
  }

  const visibleTree = canEdit ? tree : filterWikiTreeForAccess(tree, access);

  return (
    <main className="w-full">
      <WikiBoard
        initialTree={visibleTree}
        activeSlug={null}
        activeCategorySlug={slug}
        canEdit={canEdit}
        reviewByDefault={reviewByDefault}
        viewMode="category"
      />
    </main>
  );
}
