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
    sortOrder: kit.sortOrder,
    variants: kit.variants.map((variant) => ({
      id: variant.id,
      displayName: variant.displayName,
      aceCopy: variant.aceCopy,
      sortOrder: variant.sortOrder,
    })),
  };
}

export async function loadKitsFromDb() {
  return prisma.mosKit.findMany({
    orderBy: [{ sortOrder: "asc" }, { displayName: "asc" }],
    include: {
      variants: {
        orderBy: [{ sortOrder: "asc" }, { displayName: "asc" }],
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
      variants: {
        orderBy: [{ sortOrder: "asc" }, { displayName: "asc" }],
      },
    },
  });

  return kit ? mapKit(kit) : null;
}
