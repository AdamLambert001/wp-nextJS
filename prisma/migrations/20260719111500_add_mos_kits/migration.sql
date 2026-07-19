CREATE TABLE "mos_kits" (
    "id" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "available_to" TEXT NOT NULL DEFAULT '',
    "cer_req" TEXT NOT NULL DEFAULT '',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mos_kits_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "mos_kit_variants" (
    "id" TEXT NOT NULL,
    "kit_id" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "ace_copy" TEXT NOT NULL DEFAULT '',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mos_kit_variants_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "mos_kit_variants_kit_id_idx" ON "mos_kit_variants"("kit_id");

ALTER TABLE "mos_kit_variants" ADD CONSTRAINT "mos_kit_variants_kit_id_fkey" FOREIGN KEY ("kit_id") REFERENCES "mos_kits"("id") ON DELETE CASCADE ON UPDATE CASCADE;
