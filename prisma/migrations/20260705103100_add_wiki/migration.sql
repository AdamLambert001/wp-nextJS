CREATE TABLE IF NOT EXISTS "wiki_categories" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,

  CONSTRAINT "wiki_categories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "wiki_sections" (
  "id" TEXT NOT NULL,
  "category_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,

  CONSTRAINT "wiki_sections_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "wiki_documents" (
  "id" TEXT NOT NULL,
  "section_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "summary" TEXT NOT NULL DEFAULT '',
  "body_html" TEXT NOT NULL DEFAULT '',
  "cover_image_url" TEXT NOT NULL DEFAULT '',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "wiki_documents_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "wiki_categories_slug_key" ON "wiki_categories"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "wiki_sections_category_id_slug_key" ON "wiki_sections"("category_id", "slug");
CREATE UNIQUE INDEX IF NOT EXISTS "wiki_documents_slug_key" ON "wiki_documents"("slug");

ALTER TABLE "wiki_sections"
ADD CONSTRAINT "wiki_sections_category_id_fkey"
FOREIGN KEY ("category_id") REFERENCES "wiki_categories"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "wiki_documents"
ADD CONSTRAINT "wiki_documents_section_id_fkey"
FOREIGN KEY ("section_id") REFERENCES "wiki_sections"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
