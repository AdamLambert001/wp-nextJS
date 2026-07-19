import { prisma } from "@/lib/prisma";
import type { MosKit } from "@/lib/kits/types";

type KitWithVariants = Awaited<ReturnType<typeof loadKitsFromDb>>[number];

function mapKit(kit: KitWithVariants): MosKit {
  return {
    id: kit.id,
    displayName: kit.displayName,
    description: kit.description,
    availableTo: kit.availableTo,
    cerReq: kit.cerReq,
    universalNotes: kit.universalNotes,
    universalNoteRows: kit.universalNoteRows.map((row) => ({
      id: row.id,
      subtype: row.subtype,
      allowedItems: row.allowedItems,
      notes: row.notes,
      sortOrder: row.sortOrder,
    })),
    sortOrder: kit.sortOrder,
    variants: kit.variants.map((variant) => ({
      id: variant.id,
      displayName: variant.displayName,
      aceCopy: variant.aceCopy,
      notes: variant.notes,
      sortOrder: variant.sortOrder,
      equipment: variant.items.map((item) => ({
        id: item.id,
        slot: item.slot,
        allowedItems: item.allowedItems,
        notes: item.notes,
        sortOrder: item.sortOrder,
      })),
    })),
  };
}

export async function loadKitsFromDb() {
  return prisma.mosKit.findMany({
    orderBy: [{ sortOrder: "asc" }, { displayName: "asc" }],
    include: {
      universalNoteRows: {
        orderBy: [{ sortOrder: "asc" }, { subtype: "asc" }],
      },
      variants: {
        orderBy: [{ sortOrder: "asc" }, { displayName: "asc" }],
        include: {
          items: {
            orderBy: [{ sortOrder: "asc" }, { slot: "asc" }],
          },
        },
      },
    },
  });
}

export async function loadPublicKitsData() {
  const kits = await loadKitsFromDb();
  return { ok: true as const, kits: kits.map(mapKit) };
}

export async function loadKitById(id: string): Promise<MosKit | null> {
  const kit = await prisma.mosKit.findUnique({
    where: { id },
    include: {
      universalNoteRows: {
        orderBy: [{ sortOrder: "asc" }, { subtype: "asc" }],
      },
      variants: {
        orderBy: [{ sortOrder: "asc" }, { displayName: "asc" }],
        include: {
          items: {
            orderBy: [{ sortOrder: "asc" }, { slot: "asc" }],
          },
        },
      },
    },
  });

  return kit ? mapKit(kit) : null;
}
