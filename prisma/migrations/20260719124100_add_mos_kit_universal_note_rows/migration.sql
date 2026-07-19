CREATE TABLE "mos_kit_universal_notes" (
    "id" TEXT NOT NULL,
    "kit_id" TEXT NOT NULL,
    "subtype" TEXT NOT NULL,
    "allowed_items" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "mos_kit_universal_notes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "mos_kit_universal_notes_kit_id_idx" ON "mos_kit_universal_notes"("kit_id");

ALTER TABLE "mos_kit_universal_notes" ADD CONSTRAINT "mos_kit_universal_notes_kit_id_fkey" FOREIGN KEY ("kit_id") REFERENCES "mos_kits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "mos_kit_universal_notes" ("id", "kit_id", "subtype", "allowed_items", "notes", "sort_order")
SELECT
    gen_random_uuid()::text,
    "id",
    'General',
    '',
    "universal_notes",
    0
FROM "mos_kits"
WHERE trim("universal_notes") <> '';
