import { prisma } from "@/lib/prisma";
import {
  loadJoinReceiptsByServerIds,
  recordReceiptsFromStatus,
} from "@/lib/servers/receipts";
import { loadOrbatPlayerAssignments } from "@/lib/servers/orbat-player-match";
import { queryServerStatus } from "@/lib/servers/status";
import type { PublicGameServer, ServerCardData } from "@/lib/servers/types";

export async function loadPublicGameServers(): Promise<PublicGameServer[]> {
  const rows = await prisma.gameServer.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      address: true,
      port: true,
      category: true,
      description: true,
      receiptsEnabled: true,
      receiptsDayOfWeek: true,
      receiptsStartUtc: true,
      receiptsEndUtc: true,
    },
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    address: row.address,
    port: row.port,
    category: row.category || "Other",
    description: row.description,
    receiptsEnabled: row.receiptsEnabled,
    receiptsDayOfWeek: row.receiptsDayOfWeek,
    receiptsStartUtc: row.receiptsStartUtc,
    receiptsEndUtc: row.receiptsEndUtc,
  }));
}

export async function loadServerCards(): Promise<ServerCardData[]> {
  const servers = await loadPublicGameServers();
  const assignments = await loadOrbatPlayerAssignments();
  const statuses = await Promise.all(
    servers.map((server) => queryServerStatus(server, assignments)),
  );

  // Opportunistic capture: any visit to /servers during a receipt window records players.
  await Promise.all(
    servers.map((server, index) => recordReceiptsFromStatus(server, statuses[index])),
  );

  const receiptsByServer = await loadJoinReceiptsByServerIds(servers.map((server) => server.id));

  return servers.map((server, index) => ({
    ...server,
    status: statuses[index],
    joinReceipts: receiptsByServer.get(server.id) ?? [],
  }));
}
