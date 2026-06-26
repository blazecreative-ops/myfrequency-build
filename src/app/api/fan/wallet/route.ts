// POST/DELETE/GET /api/fan/wallet — link/unlink/check Solana wallet
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { apiHandler, apiGetHandler } from "@/lib/api-handler";
import { walletLinkSchema } from "@/lib/validation";

export const POST = apiHandler({ rateLimit: "wallet", body: walletLinkSchema }, async ({ body }) => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ error: "not a fan" }, { status: 403 });

  const { address, label } = body;
  const link = await db.walletLink.upsert({
    where: { fanId: fan.id },
    update: { address, label: label ?? null },
    create: { fanId: fan.id, address, label: label ?? null },
  });
  return NextResponse.json({ ok: true, address: link.address, label: link.label, connectedAt: link.connectedAt });
});

export const DELETE = apiHandler({ rateLimit: "wallet" }, async () => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ error: "not a fan" }, { status: 403 });
  await db.walletLink.deleteMany({ where: { fanId: fan.id } });
  return NextResponse.json({ ok: true });
});

export const GET = apiGetHandler({ rateLimit: "read" }, async () => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ wallet: null });
  const link = await db.walletLink.findUnique({ where: { fanId: fan.id } });
  return NextResponse.json({ wallet: link ? { address: link.address, label: link.label, connectedAt: link.connectedAt } : null });
});
