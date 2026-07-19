import type { Metadata } from "next";
import { KitListBoard } from "@/components/orbat/kits/kit-list-board";
import { loadPublicKitsData } from "@/lib/kits/load";

export const metadata: Metadata = {
  title: "MOS Kit List",
  description: "MOS kit reference with weapon variants and ACE loadout copy.",
};

export const dynamic = "force-dynamic";

export default async function KitListPage() {
  const result = await loadPublicKitsData();

  return (
    <main className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6">
      <div className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight">MOS Kit List</h1>
        <p className="mt-2 text-muted-foreground">
          Reference MOS kits, compare weapon variants, and copy the ACE loadout
          for the selected variant.
        </p>
      </div>
      <KitListBoard initialKits={result.kits} />
    </main>
  );
}
