ALTER TABLE "discord_roles"
ADD COLUMN IF NOT EXISTS "sr_wiki_editor" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "wiki_documents"
ADD COLUMN IF NOT EXISTS "needs_review" BOOLEAN NOT NULL DEFAULT false;
