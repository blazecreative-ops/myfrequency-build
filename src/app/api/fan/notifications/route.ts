// /api/fan/notifications
// GET  — last 30 notifications + unread count for the current fan
// POST — mark all notifications as read
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { apiGetHandler, apiHandler } from "@/lib/api-handler";

export const GET = apiGetHandler({ rateLimit: "read" }, async () => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ notifications: [], unreadCount: 0 });

  const [notifications, unreadCount] = await Promise.all([
    db.notification.findMany({
      where: { fanId: fan.id },
      include: { artist: { select: { id: true, stageName: true, profileImageUrl: true } } },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    db.notification.count({ where: { fanId: fan.id, read: false } }),
  ]);

  return NextResponse.json({
    notifications: notifications.map((n) => ({
      id: n.id,
      type: n.type,
      artistId: n.artistId,
      artistName: n.artist.stageName,
      artistProfileImageUrl: n.artist.profileImageUrl,
      postId: n.postId,
      releaseId: n.releaseId,
      premiereId: n.premiereId,
      title: n.title,
      preview: n.preview,
      read: n.read,
      createdAt: n.createdAt,
    })),
    unreadCount,
  });
});

export const POST = apiHandler({ rateLimit: "write" }, async () => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ error: "not a fan" }, { status: 403 });

  const result = await db.notification.updateMany({
    where: { fanId: fan.id, read: false },
    data: { read: true },
  });

  return NextResponse.json({ ok: true, markedRead: result.count });
});
