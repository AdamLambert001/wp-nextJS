CREATE TABLE "mos_kit_variant_equipment" (
    "id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "slot" TEXT NOT NULL,
    "allowed_items" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "mos_kit_variant_equipment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "mos_kit_variant_equipment_variant_id_idx" ON "mos_kit_variant_equipment"("variant_id");

ALTER TABLE "mos_kit_variant_equipment" ADD CONSTRAINT "mos_kit_variant_equipment_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "mos_kit_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
