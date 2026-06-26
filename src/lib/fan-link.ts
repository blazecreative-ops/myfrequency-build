import { db } from "@/lib/db";

export type FanArtistLinkWithStatus = {
  id: string;
  artistId: string;
  fanId: string;
  email: string;
  status: { id: string; linkId: string; balance: number; standing: number };
};

export async function ensureFanArtistLink(
  fanId: string,
  artistId: string,
  email: string
): Promise<FanArtistLinkWithStatus> {
  const link = await db.fanArtistLink.upsert({
    where: { artistId_fanId: { artistId, fanId } },
    update: { email },
    create: { artistId, fanId, email },
    include: { status: true },
  });
  const status = await db.fanStatus.upsert({
    where: { linkId: link.id },
    update: {},
    create: { linkId: link.id, balance: 0, standing: 0 },
  });
  return {
    id: link.id, artistId: link.artistId, fanId: link.fanId, email: link.email,
    status: { id: status.id, linkId: status.linkId, balance: status.balance, standing: status.standing },
  };
}
