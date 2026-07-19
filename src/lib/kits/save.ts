import { normalizeKitInput } from "@/lib/kits/normalize";
import { loadKitById } from "@/lib/kits/load";
import type { MosKit } from "@/lib/kits/types";
import { prisma } from "@/lib/prisma";

async function nextKitSortOrder(): Promise<number> {
  const aggregate = await prisma.mosKit.aggregate({ _max: { sortOrder: true } });
  return (aggregate._max.sortOrder ?? -1) + 1;
}

export async function createKit(raw: unknown): Promise<MosKit> {
  const input = normalizeKitInput(raw);
  const sortOrder = await nextKitSortOrder();

  const kit = await prisma.mosKit.create({
    data: {
      displayName: input.displayName,
      description: input.description,
      availableTo: input.availableTo,
      cerReq: input.cerReq,
      universalNotes: input.universalNotes,
      sortOrder,
      universalNoteRows: {
        create: input.universalNoteRows.map((row, index) => ({
          subtype: row.subtype,
          allowedItems: row.allowedItems,
          notes: row.notes,
          sortOrder: index,
        })),
      },
      variants: {
        create: input.variants.map((variant, index) => ({
          displayName: variant.displayName,
          aceCopy: variant.aceCopy,
          notes: variant.notes,
          sortOrder: index,
          items: {
            create: variant.equipment.map((item, itemIndex) => ({
              slot: item.slot,
              allowedItems: item.allowedItems,
              notes: item.notes,
              sortOrder: itemIndex,
            })),
          },
        })),
      },
    },
  });

  const created = await loadKitById(kit.id);
  if (!created) throw new Error("Failed to load created kit");
  return created;
}

export async function updateKit(raw: unknown): Promise<MosKit> {
  const input = normalizeKitInput(raw);
  if (!input.id) throw new Error("Kit id is required");

  await prisma.$transaction(
    async (tx) => {
      await tx.mosKit.update({
        where: { id: input.id },
        data: {
          displayName: input.displayName,
          description: input.description,
          availableTo: input.availableTo,
          cerReq: input.cerReq,
          universalNotes: input.universalNotes,
        },
      });

      await tx.mosKitUniversalNote.deleteMany({ where: { kitId: input.id } });
      if (input.universalNoteRows.length > 0) {
        await tx.mosKitUniversalNote.createMany({
          data: input.universalNoteRows.map((row, index) => ({
            kitId: input.id!,
            subtype: row.subtype,
            allowedItems: row.allowedItems,
            notes: row.notes,
            sortOrder: index,
          })),
        });
      }

      await tx.mosKitVariant.deleteMany({ where: { kitId: input.id } });
      for (let index = 0; index < input.variants.length; index += 1) {
        const variant = input.variants[index];
        await tx.mosKitVariant.create({
          data: {
            kitId: input.id!,
            displayName: variant.displayName,
            aceCopy: variant.aceCopy,
            notes: variant.notes,
            sortOrder: index,
            items: {
              create: variant.equipment.map((item, itemIndex) => ({
                slot: item.slot,
                allowedItems: item.allowedItems,
                notes: item.notes,
                sortOrder: itemIndex,
              })),
            },
          },
        });
      }
    },
    { timeout: 15000 },
  );

  const updated = await loadKitById(input.id);
  if (!updated) throw new Error("Failed to load updated kit");
  return updated;
}

export async function deleteKit(id: string): Promise<void> {
  const kitId = id.trim();
  if (!kitId) throw new Error("Kit id is required");
  await prisma.mosKit.delete({ where: { id: kitId } });
}
