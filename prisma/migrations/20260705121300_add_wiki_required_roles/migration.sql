ALTER TABLE "wiki_categories"
ADD COLUMN IF NOT EXISTS "required_role" TEXT NOT NULL DEFAULT 'public';

ALTER TABLE "wiki_documents"
ADD COLUMN IF NOT EXISTS "required_role" TEXT NOT NULL DEFAULT 'public';
