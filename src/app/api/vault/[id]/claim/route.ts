// POST /api/vault/[id]/claim — claim a drop (Tier A off-chain or Tier B self-custody)
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { checkVaultAccess } from "@/lib/vault-access";
import { apiHandler, paramAt } from "@/lib/api-handler";
import { vaultClaimSchema } from "@/lib/validation";

const VAULT_ID_INDEX = 2;

export const POST = apiHandler({ rateLimit: "claim", body: vaultClaimSchema }, async ({ body, req }) => {
  const id = paramAt(req, VAULT_ID_INDEX);
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ error: "not a fan" }, { status: 403 });

  const custodyTier = body.custodyTier;
  const asset = await db.vaultAsset.findUnique({ where: { id } });
  if (!asset || !asset.active) return NextResponse.json({ error: "drop not found" }, { status: 404 });

  const custodyKey = custodyTier.toLowerCase().replace("_", "-");
  if (!asset.allowedCustody.includes(custodyKey)) return NextResponse.json({ error: "custody tier not allowed for this drop" }, { status: 403 });

  const verdict = await checkVaultAccess(asset, fan);
  if (!verdict.canClaim) return NextResponse.json({ error: verdict.reason }, { status: 403 });

  if (asset.editionType !== "open" && asset.editionSize !== null && asset.claimedCount >= asset.editionSize)
    return NextResponse.json({ error: "sold out" }, { status: 409 });

  const existing = await db.vaultOwnership.findUnique({ where: { fanId_vaultAssetId: { fanId: fan.id, vaultAssetId: asset.id } } });
  if (existing) return NextResponse.json({ ok: true, alreadyOwned: true, ownershipId: existing.id, custodyTier: existing.custodyTier });

  let walletAddress: string | null = null;
  if (custodyTier === "SELF_CUSTODY") {
    const wallet = await db.walletLink.findUnique({ where: { fanId: fan.id } });
    if (!wallet) return NextResponse.json({ error: "Link a Solana wallet first to claim with self-custody" }, { status: 400 });
    walletAddress = wallet.address;
  }

  const ownership = await db.$transaction(async (tx) => {
    const own = await tx.vaultOwnership.create({ data: { fanId: fan.id, vaultAssetId: asset.id, artistId: asset.artistId, custodyTier, walletAddress } });
    await tx.vaultAsset.update({ where: { id: asset.id }, data: { claimedCount: { increment: 1 } } });
    if (custodyTier === "SELF_CUSTODY") {
      await tx.mintJob.create({ data: { vaultAssetId: asset.id, fanId: fan.id, ownershipId: own.id, custodyTier, walletAddress, status: "PENDING" } });
    }
    return own;
  });

  return NextResponse.json({ ok: true, ownershipId: ownership.id, custodyTier, claimedAt: ownership.claimedAt, mintQueued: custodyTier === "SELF_CUSTODY" });
});
