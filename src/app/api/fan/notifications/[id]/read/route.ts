// POST /api/fan/notifications/[id]/read
// Mark a single notification as read.
//
// Path param is read out of the URL via paramAt(req, 3):
//   /api/fan/notifications/<id>/read
//    0    1    2              3    4
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { apiHandler, paramAt } from "@/lib/api-handler";

export const POST = apiHandler({ rateLimit: "write" }, async ({ req }) => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ error: "not a fan" }, { status: 403 });

  const id = paramAt(req, 3);
  if (!id) return NextResponse.json({ error: "notification id required" }, { status: 400 });

  // Guard the ownership check — a fan can only mark their own notifications.
  const existing = await db.notification.findUnique({ where: { id } });
  if (!existing || existing.fanId !== fan.id) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  await db.notification.update({ where: { id }, data: { read: true } });
  return NextResponse.json({ ok: true, read: true });
});
