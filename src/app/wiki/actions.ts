"use server";

import { revalidatePath } from "next/cache";
import { getAccess } from "@/lib/rbac/get-access";
import { canEditWiki, effectiveSrAdmin } from "@/lib/sr-settings/permissions";
import { saveWikiTree } from "@/lib/wiki/save";
import type { WikiTree } from "@/lib/wiki/types";

type WikiActionResult<T> = { ok: true; data: T } | { ok: false; message: string };

function actionError(error: unknown): WikiActionResult<never> {
  if (error instanceof Error) {
    return { ok: false, message: error.message };
  }
  return { ok: false, message: "Action failed" };
}

async function assertCanEditWiki() {
  const access = await getAccess();
  if (!access.authenticated) {
    throw new Error("You must be signed in.");
  }
  if (!canEditWiki(access.flags)) {
    throw new Error("Wiki editor access is required.");
  }
  return access;
}

export async function saveWikiTreeAction(input: unknown): Promise<WikiActionResult<WikiTree>> {
  try {
    const access = await assertCanEditWiki();
    const tree = await saveWikiTree(input, {
      forceNeedsReview: access.flags.srWikiEditor && !effectiveSrAdmin(access.flags),
      editorName: access.name ?? access.email ?? "Unknown user",
    });
    revalidatePath("/wiki", "layout");
    return { ok: true, data: tree };
  } catch (error) {
    return actionError(error);
  }
}
