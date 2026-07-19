import { NextResponse } from "next/server";
import { loadPublicKitsData } from "@/lib/kits/load";
import { createKit, deleteKit, updateKit } from "@/lib/kits/save";
import { requireAuthenticatedFromHeaders } from "@/lib/rbac/get-access";
import { canEditMosKits } from "@/lib/sr-settings/permissions";

async function requireKitEditor(request: Request) {
  const access = await requireAuthenticatedFromHeaders(request.headers);
  if (!canEditMosKits(access.flags)) {
    throw new Error("FORBIDDEN");
  }
}

function authErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "FORBIDDEN";
  const status = message === "UNAUTHENTICATED" ? 401 : 403;
  return NextResponse.json({ ok: false, message }, { status });
}

export async function GET() {
  try {
    const data = await loadPublicKitsData();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Failed to load MOS kits", error);
    return NextResponse.json(
      { ok: false, message: "Failed to load MOS kits" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireKitEditor(request);
  } catch (error) {
    return authErrorResponse(error);
  }

  try {
    const body = await request.json();
    const kit = await createKit(body);
    return NextResponse.json({ ok: true, kit });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create MOS kit";
    const status = message.includes("required") ? 400 : 500;
    if (status === 500) console.error("Failed to create MOS kit", error);
    return NextResponse.json({ ok: false, message }, { status });
  }
}

export async function PUT(request: Request) {
  try {
    await requireKitEditor(request);
  } catch (error) {
    return authErrorResponse(error);
  }

  try {
    const body = await request.json();
    const kit = await updateKit(body);
    return NextResponse.json({ ok: true, kit });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update MOS kit";
    const status = message.includes("required") ? 400 : 500;
    if (status === 500) console.error("Failed to update MOS kit", error);
    return NextResponse.json({ ok: false, message }, { status });
  }
}

export async function DELETE(request: Request) {
  try {
    await requireKitEditor(request);
  } catch (error) {
    return authErrorResponse(error);
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { id?: unknown };
    const id = typeof body.id === "string" ? body.id : "";
    await deleteKit(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete MOS kit";
    const status = message.includes("required") ? 400 : 500;
    if (status === 500) console.error("Failed to delete MOS kit", error);
    return NextResponse.json({ ok: false, message }, { status });
  }
}
