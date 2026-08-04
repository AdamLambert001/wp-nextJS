import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { loadOrbatPlayerAssignments } from "@/lib/servers/orbat-player-match";
import {
  formatWindowDateLabel,
  isWithinReceiptWindow,
  utcCalendarDate,
} from "@/lib/servers/receipt-window";
import { queryServerStatus } from "@/lib/servers/status";
import type {
  PublicGameServer,
  ServerJoinReceiptDay,
  ServerJoinReceiptEntry,
  ServerPlayer,
  ServerPlayerGroup,
  ServerReceiptSettings,
} from "@/lib/servers/types";

const RECEIPT_RETENTION_WEEKS = 3;

export type ReceiptServerConfig = PublicGameServer & ServerReceiptSettings;

function playerKeyFromName(playerName: string): string {
  return playerName.trim().toLowerCase().replace(/\s+/g, " ");
}

function flattenPlayersFromStatus(
  status: Awaited<ReturnType<typeof queryServerStatus>>,
): ServerJoinReceiptEntry[] {
  const seen = new Set<string>();
  const entries: ServerJoinReceiptEntry[] = [];

  for (const group of status.playerGroups) {
    for (const positionGroup of group.positions) {
      for (const player of positionGroup.players) {
        const key = playerKeyFromName(player.name);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        entries.push({
          playerName: player.name,
          matchedName: player.matchedName,
          assignment: player.assignment ?? (group.assignment === "Unmatched" ? null : group.assignment),
          position: player.position ?? (positionGroup.position === "Players" ? null : positionGroup.position),
          firstSeenAt: status.checkedAt,
        });
      }
    }
  }

  return entries;
}

function groupReceiptEntries(entries: ServerJoinReceiptEntry[]): ServerPlayerGroup[] {
  const groups = new Map<string, Map<string, ServerPlayer[]>>();

  for (const entry of entries) {
    const assignment = entry.assignment?.trim() || "Unmatched";
    const position = entry.position?.trim() || "Players";
    const positions = groups.get(assignment) ?? new Map<string, ServerPlayer[]>();
    const players = positions.get(position) ?? [];
    players.push({
      name: entry.playerName,
      matchedName: entry.matchedName,
      assignment: entry.assignment,
      position: entry.position,
    });
    positions.set(position, players);
    groups.set(assignment, positions);
  }

  return [...groups.entries()]
    .map(([assignment, positions]) => ({
      assignment,
      positions: [...positions.entries()]
        .map(([position, players]) => ({
          position,
          players: players.sort((a, b) => a.name.localeCompare(b.name)),
        }))
        .sort((a, b) => a.position.localeCompare(b.position)),
    }))
    .sort((a, b) => {
      if (a.assignment === "Unmatched") return 1;
      if (b.assignment === "Unmatched") return -1;
      return a.assignment.localeCompare(b.assignment);
    });
}

/**
 * Append-only: players first seen during the window stay on the receipt even if
 * they disconnect before later polls. Never deletes mid-window attendees.
 */
export async function recordReceiptsFromStatus(
  server: ReceiptServerConfig,
  status: Awaited<ReturnType<typeof queryServerStatus>>,
  now: Date = new Date(),
): Promise<{ recorded: number; skipped: boolean }> {
  if (!server.receiptsEnabled || !isWithinReceiptWindow(server, now)) {
    return { recorded: 0, skipped: true };
  }

  if (!status.online) {
    return { recorded: 0, skipped: false };
  }

  const windowDate = utcCalendarDate(now);
  const players = flattenPlayersFromStatus(status);
  let recorded = 0;

  for (const player of players) {
    const key = playerKeyFromName(player.playerName);
    const existing = await prisma.serverJoinReceipt.findUnique({
      where: {
        serverId_windowDate_playerKey: {
          serverId: server.id,
          windowDate,
          playerKey: key,
        },
      },
      select: { id: true },
    });

    // Already on this window's receipt — leave them there even if they disconnect.
    if (existing) continue;

    await prisma.serverJoinReceipt.create({
      data: {
        id: randomUUID(),
        serverId: server.id,
        playerName: player.playerName,
        playerKey: key,
        matchedName: player.matchedName,
        assignment: player.assignment,
        position: player.position,
        windowDate,
        firstSeenAt: now,
      },
    });
    recorded += 1;
  }

  await pruneOldReceipts(server.id);
  return { recorded, skipped: false };
}

export async function recordReceiptsForServer(
  server: ReceiptServerConfig,
  now: Date = new Date(),
  status?: Awaited<ReturnType<typeof queryServerStatus>>,
): Promise<{ recorded: number; skipped: boolean }> {
  if (!server.receiptsEnabled || !isWithinReceiptWindow(server, now)) {
    return { recorded: 0, skipped: true };
  }

  const resolvedStatus =
    status ?? (await queryServerStatus(server, await loadOrbatPlayerAssignments()));
  return recordReceiptsFromStatus(server, resolvedStatus, now);
}

export async function pruneOldReceipts(serverId: string): Promise<number> {
  const windowDates = await prisma.serverJoinReceipt.findMany({
    where: { serverId },
    distinct: ["windowDate"],
    orderBy: { windowDate: "desc" },
    select: { windowDate: true },
    take: RECEIPT_RETENTION_WEEKS,
  });

  if (windowDates.length < RECEIPT_RETENTION_WEEKS) {
    return 0;
  }

  const oldestKept = windowDates[windowDates.length - 1]?.windowDate;
  if (!oldestKept) return 0;

  const result = await prisma.serverJoinReceipt.deleteMany({
    where: {
      serverId,
      windowDate: { lt: oldestKept },
    },
  });

  return result.count;
}

export async function loadJoinReceiptsByServerIds(
  serverIds: string[],
): Promise<Map<string, ServerJoinReceiptDay[]>> {
  const result = new Map<string, ServerJoinReceiptDay[]>();
  for (const id of serverIds) {
    result.set(id, []);
  }

  if (serverIds.length === 0) {
    return result;
  }

  const rows = await prisma.serverJoinReceipt.findMany({
    where: { serverId: { in: serverIds } },
    orderBy: [{ windowDate: "desc" }, { firstSeenAt: "asc" }, { playerName: "asc" }],
    select: {
      serverId: true,
      playerName: true,
      matchedName: true,
      assignment: true,
      position: true,
      windowDate: true,
      firstSeenAt: true,
    },
  });

  const byServer = new Map<string, Map<string, ServerJoinReceiptDay>>();

  for (const row of rows) {
    const dateKey = row.windowDate.toISOString().slice(0, 10);
    let serverDays = byServer.get(row.serverId);
    if (!serverDays) {
      serverDays = new Map();
      byServer.set(row.serverId, serverDays);
    }

    let day = serverDays.get(dateKey);
    if (!day) {
      if (serverDays.size >= RECEIPT_RETENTION_WEEKS) {
        continue;
      }
      day = {
        date: dateKey,
        label: formatWindowDateLabel(row.windowDate),
        entries: [],
        playerGroups: [],
      };
      serverDays.set(dateKey, day);
    }

    day.entries.push({
      playerName: row.playerName,
      matchedName: row.matchedName,
      assignment: row.assignment,
      position: row.position,
      firstSeenAt: row.firstSeenAt.toISOString(),
    });
  }

  for (const serverId of serverIds) {
    const days = byServer.get(serverId);
    if (!days) {
      result.set(serverId, []);
      continue;
    }

    result.set(
      serverId,
      [...days.values()].map((day) => ({
        ...day,
        playerGroups: groupReceiptEntries(day.entries),
      })),
    );
  }

  return result;
}

export async function loadReceiptEnabledServersInWindow(
  now: Date = new Date(),
): Promise<ReceiptServerConfig[]> {
  const rows = await prisma.gameServer.findMany({
    where: { receiptsEnabled: true },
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

  return rows
    .map((row) => ({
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
    }))
    .filter((server) => isWithinReceiptWindow(server, now));
}

export async function pollActiveReceiptWindows(now: Date = new Date()) {
  const servers = await loadReceiptEnabledServersInWindow(now);
  const results: Array<{ serverId: string; name: string; recorded: number }> = [];

  for (const server of servers) {
    const { recorded } = await recordReceiptsForServer(server, now);
    results.push({ serverId: server.id, name: server.name, recorded });
  }

  return {
    checkedAt: now.toISOString(),
    serversPolled: results.length,
    results,
  };
}
