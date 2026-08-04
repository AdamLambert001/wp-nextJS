import { NextResponse } from "next/server";
import { pollActiveReceiptWindows } from "@/lib/servers/receipts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function unauthorized() {
  return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
}

function isAuthorized(request: Request): boolean {
  const secret = String(process.env.CRON_SECRET ?? "").trim();
  if (!secret) {
    return false;
  }

  const header = request.headers.get("authorization");
  if (header === `Bearer ${secret}`) {
    return true;
  }

  const url = new URL(request.url);
  return url.searchParams.get("secret") === secret;
}

async function handlePoll(request: Request) {
  if (!isAuthorized(request)) {
    return unauthorized();
  }

  if (!String(process.env.CRON_SECRET ?? "").trim()) {
    return NextResponse.json(
      { ok: false, message: "CRON_SECRET is not configured." },
      { status: 500 },
    );
  }

  const result = await pollActiveReceiptWindows();
  return NextResponse.json({ ok: true, ...result });
}

export async function GET(request: Request) {
  return handlePoll(request);
}

export async function POST(request: Request) {
  return handlePoll(request);
}
