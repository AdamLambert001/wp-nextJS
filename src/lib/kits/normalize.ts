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
  const variantsRaw = Array.isArray(record.variants) ? record.variants : [];
  const variants = variantsRaw
    .map((variantRaw) => {
      const variant = asRecord(variantRaw);
      return {
        id: cleanText(variant.id) || undefined,
        displayName: cleanText(variant.displayName),
        aceCopy: cleanText(variant.aceCopy),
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
    variants,
  };
}
