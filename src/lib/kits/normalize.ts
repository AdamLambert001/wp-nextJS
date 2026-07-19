import type { MosKitInput } from "@/lib/kits/types";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeKitInput(raw: unknown): MosKitInput {
  const record = asRecord(raw);
  const displayName = cleanText(record.displayName);
  const universalNoteRowsRaw = Array.isArray(record.universalNoteRows)
    ? record.universalNoteRows
    : [];
  const universalNoteRows = universalNoteRowsRaw
    .map((rowRaw) => {
      const row = asRecord(rowRaw);
      return {
        id: cleanText(row.id) || undefined,
        subtype: cleanText(row.subtype),
        allowedItems: cleanText(row.allowedItems),
        notes: cleanText(row.notes),
      };
    })
    .filter((row) => row.subtype || row.allowedItems || row.notes)
    .map((row) => ({
      ...row,
      subtype: row.subtype || "General",
    }));
  const variantsRaw = Array.isArray(record.variants) ? record.variants : [];
  const variants = variantsRaw
    .map((variantRaw) => {
      const variant = asRecord(variantRaw);
      const equipmentRaw = Array.isArray(variant.equipment) ? variant.equipment : [];
      const equipment = equipmentRaw
        .map((itemRaw) => {
          const item = asRecord(itemRaw);
          return {
            id: cleanText(item.id) || undefined,
            slot: cleanText(item.slot),
            allowedItems: cleanText(item.allowedItems),
            notes: cleanText(item.notes),
          };
        })
        .filter((item) => item.slot || item.allowedItems || item.notes);

      return {
        id: cleanText(variant.id) || undefined,
        displayName: cleanText(variant.displayName),
        aceCopy: cleanText(variant.aceCopy),
        notes: cleanText(variant.notes),
        equipment,
      };
    })
    .filter((variant) => variant.displayName || variant.aceCopy)
    .map((variant) => ({
      ...variant,
      displayName: variant.displayName || "Variant",
    }));

  if (!displayName) {
    throw new Error("Display name is required");
  }

  if (variants.length === 0) {
    throw new Error("At least one weapon variant is required");
  }

  return {
    id: cleanText(record.id) || undefined,
    displayName,
    description: cleanText(record.description),
    availableTo: cleanText(record.availableTo),
    cerReq: cleanText(record.cerReq),
    universalNotes: cleanText(record.universalNotes),
    universalNoteRows,
    variants,
  };
}
