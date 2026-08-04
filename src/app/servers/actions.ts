"use server";

import { revalidatePath } from "next/cache";
import { hasAnyPermission } from "@/lib/rbac/access";
import { getAccess } from "@/lib/rbac/get-access";
import { Permission } from "@/lib/rbac/permissions";
import {
  loadJoinReceiptsByServerIds,
  pollActiveReceiptWindows,
  recordReceiptsFromStatus,
} from "@/lib/servers/receipts";
import { queryServerStatus } from "@/lib/servers/status";
import {
  createGameServer,
  findPublicGameServer,
  updateGameServer,
} from "@/lib/servers/store";
import type {
  ServerCardData,
  ServerJoinReceiptDay,
  ServerStatus,
} from "@/lib/servers/types";
import { parseServerFormInput } from "@/lib/servers/validation";

async function toServerCardData(
  server: Awaited<ReturnType<typeof createGameServer>>,
): Promise<ServerCardData> {
  const status = await queryServerStatus(server);
  await recordReceiptsFromStatus(server, status);
  const receiptsByServer = await loadJoinReceiptsByServerIds([server.id]);
  return {
    ...server,
    status,
    joinReceipts: receiptsByServer.get(server.id) ?? [],
  };
}

type ServerActionResult<T> = { ok: true; data: T } | { ok: false; message: string };

function actionError(error: unknown): ServerActionResult<never> {
  if (error instanceof Error) {
    return { ok: false, message: error.message };
  }

  return { ok: false, message: "Action failed" };
}

async function assertServerAdminAccess() {
  const access = await getAccess();

  if (!access.authenticated) {
    throw new Error("You must be signed in.");
  }

  if (
    !hasAnyPermission(access.permissions, [
      Permission.CONTROL_SERVERS,
      Permission.MANAGE_SERVER,
    ])
  ) {
    throw new Error("Server control access is required.");
  }
}

export async function addServerAction(
  input: unknown,
): Promise<ServerActionResult<ServerCardData>> {
  try {
    await assertServerAdminAccess();
    const server = await createGameServer(parseServerFormInput(input));
    revalidatePath("/servers");

    return { ok: true, data: await toServerCardData(server) };
  } catch (error) {
    return actionError(error);
  }
}

export async function editServerAction(
  id: string,
  input: unknown,
): Promise<ServerActionResult<ServerCardData>> {
  try {
    await assertServerAdminAccess();
    const server = await updateGameServer(id, parseServerFormInput(input));
    revalidatePath("/servers");

    return { ok: true, data: await toServerCardData(server) };
  } catch (error) {
    return actionError(error);
  }
}

export async function refreshServerStatusAction(
  id: string,
): Promise<
  ServerActionResult<{ status: ServerStatus; joinReceipts: ServerJoinReceiptDay[] }>
> {
  try {
    const server = await findPublicGameServer(id);
    if (!server) {
      throw new Error("Server not found.");
    }

    const status = await queryServerStatus(server);
    await recordReceiptsFromStatus(server, status);
    const receiptsByServer = await loadJoinReceiptsByServerIds([server.id]);

    return {
      ok: true,
      data: {
        status,
        joinReceipts: receiptsByServer.get(server.id) ?? [],
      },
    };
  } catch (error) {
    return actionError(error);
  }
}

/** Background capture while someone has /servers open during a receipt window. */
export async function captureJoinReceiptsAction(): Promise<
  ServerActionResult<{
    serversPolled: number;
    joinReceiptsByServerId: Record<string, ServerJoinReceiptDay[]>;
  }>
> {
  try {
    const poll = await pollActiveReceiptWindows();
    const serverIds = poll.results.map((result) => result.serverId);
    const receiptsByServer = await loadJoinReceiptsByServerIds(serverIds);
    const joinReceiptsByServerId: Record<string, ServerJoinReceiptDay[]> = {};

    for (const serverId of serverIds) {
      joinReceiptsByServerId[serverId] = receiptsByServer.get(serverId) ?? [];
    }

    return {
      ok: true,
      data: {
        serversPolled: poll.serversPolled,
        joinReceiptsByServerId,
      },
    };
  } catch (error) {
    return actionError(error);
  }
}
