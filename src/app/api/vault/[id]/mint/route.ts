// POST /api/vault/[id]/mint — Tier B chain mint (STUBBED — architecture ready)
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ error: "not a fan" }, { status: 403 });

  const asset = await db.vaultAsset.findUnique({ where: { id } });
  if (!asset) return NextResponse.json({ error: "drop not found" }, { status: 404 });

  const wallet = await db.walletLink.findUnique({ where: { fanId: fan.id } });
  if (!wallet) return NextResponse.json({ error: "Link a wallet first" }, { status: 400 });

  const job = await db.mintJob.findFirst({ where: { vaultAssetId: id, fanId: fan.id, status: "PENDING" }, orderBy: { createdAt: "desc" } });
  if (!job) return NextResponse.json({ error: "no pending mint — claim the drop first" }, { status: 404 });

  await db.mintJob.update({ where: { id: job.id }, data: { status: "FAILED", error: "Chain minting not yet implemented. Your off-chain ownership (Tier A) is preserved." } });

  return NextResponse.json({
    ok: false, status: "FAILED",
    message: "Chain minting is architecture-ready but not yet implemented. Your off-chain ownership is preserved.",
    jobId: job.id,
  });
}
