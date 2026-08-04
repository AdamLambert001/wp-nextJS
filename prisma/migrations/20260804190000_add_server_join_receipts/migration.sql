-- AlterTable
ALTER TABLE "servers" ADD COLUMN "receipts_enabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "servers" ADD COLUMN "receipts_day_of_week" INTEGER NOT NULL DEFAULT 4;
ALTER TABLE "servers" ADD COLUMN "receipts_start_utc" TEXT NOT NULL DEFAULT '18:00';
ALTER TABLE "servers" ADD COLUMN "receipts_end_utc" TEXT NOT NULL DEFAULT '22:00';

-- CreateTable
CREATE TABLE "server_join_receipts" (
    "id" TEXT NOT NULL,
    "server_id" TEXT NOT NULL,
    "player_name" TEXT NOT NULL,
    "player_key" TEXT NOT NULL,
    "matched_name" TEXT,
    "window_date" DATE NOT NULL,
    "first_seen_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "server_join_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "server_join_receipts_server_id_window_date_idx" ON "server_join_receipts"("server_id", "window_date");

-- CreateIndex
CREATE UNIQUE INDEX "server_join_receipts_server_id_window_date_player_key_key" ON "server_join_receipts"("server_id", "window_date", "player_key");

-- AddForeignKey
ALTER TABLE "server_join_receipts" ADD CONSTRAINT "server_join_receipts_server_id_fkey" FOREIGN KEY ("server_id") REFERENCES "servers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
