import type { Metadata } from "next";
import { WikiBoard } from "@/components/wiki/wiki-board";
import { getAccess } from "@/lib/rbac/get-access";
import { canEditWiki, effectiveSrAdmin } from "@/lib/sr-settings/permissions";
import { filterWikiTreeForAccess, loadWikiTree } from "@/lib/wiki/load";

type WikiPageProps = {
  searchParams: Promise<{ missing?: string }>;
};

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wiki — Zeta Company",
};

function missingWarningMessage(missing: string | undefined): string | null {
  if (missing === "category") {
    return "The wiki category you tried to open does not exist.";
  }

  if (missing === "document") {
    return "The wiki document you tried to open does not exist.";
  }

  if (missing === "restricted") {
    return "That wiki page does not exist or you do not have permission to view it.";
  }

  return null;
}

export default async function WikiPage({ searchParams }: WikiPageProps) {
  const { missing } = await searchParams;
  const [tree, access] = await Promise.all([loadWikiTree(), getAccess()]);
  const canEdit = access.authenticated && canEditWiki(access.flags);
  const reviewByDefault = access.flags.srWikiEditor && !effectiveSrAdmin(access.flags);
  const visibleTree = canEdit ? tree : filterWikiTreeForAccess(tree, access);

  return (
    <main className="w-full">
      <WikiBoard
        initialTree={visibleTree}
        activeSlug={null}
        canEdit={canEdit}
        reviewByDefault={reviewByDefault}
        missingWarning={missingWarningMessage(missing)}
        viewMode="home"
      />
    </main>
  );
}
