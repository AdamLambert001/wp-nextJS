import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import type { PublicGameServer } from "@/lib/servers/types";
import type { ServerFormInput } from "@/lib/servers/validation";

const publicServerSelect = {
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
} as const;

function toPublicServer(row: {
  id: string;
  name: string;
  address: string;
  port: number;
  category: string;
  description: string;
  receiptsEnabled: boolean;
  receiptsDayOfWeek: number;
  receiptsStartUtc: string;
  receiptsEndUtc: string;
}): PublicGameServer {
  return {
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
  };
}

export async function createGameServer(input: ServerFormInput): Promise<PublicGameServer> {
  const lastServer = await prisma.gameServer.findFirst({
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  const row = await prisma.gameServer.create({
    data: {
      id: randomUUID(),
      name: input.name,
      address: input.address,
      port: input.port,
      category: input.category,
      description: input.description,
      profileId: "",
      sortOrder: (lastServer?.sortOrder ?? 0) + 1,
      receiptsEnabled: input.receiptsEnabled,
      receiptsDayOfWeek: input.receiptsDayOfWeek,
      receiptsStartUtc: input.receiptsStartUtc,
      receiptsEndUtc: input.receiptsEndUtc,
    },
    select: publicServerSelect,
  });

  return toPublicServer(row);
}

export async function findPublicGameServer(id: string): Promise<PublicGameServer | null> {
  const row = await prisma.gameServer.findUnique({
    where: { id },
    select: publicServerSelect,
  });

  return row ? toPublicServer(row) : null;
}

export async function updateGameServer(
  id: string,
  input: ServerFormInput,
): Promise<PublicGameServer> {
  const row = await prisma.gameServer.update({
    where: { id },
    data: {
      name: input.name,
      address: input.address,
      port: input.port,
      category: input.category,
      description: input.description,
      receiptsEnabled: input.receiptsEnabled,
      receiptsDayOfWeek: input.receiptsDayOfWeek,
      receiptsStartUtc: input.receiptsStartUtc,
      receiptsEndUtc: input.receiptsEndUtc,
    },
    select: publicServerSelect,
  });

  return toPublicServer(row);
}
