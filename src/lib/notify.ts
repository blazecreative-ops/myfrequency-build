// notifyFollowers — fan-out a notification to every follower of an artist.
//
// For each follower we:
//   1. Create a Notification row (so it shows up in the in-app bell)
//   2. Send the matching email template (best-effort — email failures are
//      swallowed so a single bad address never blocks the fan-out)
//
// The `type` field drives both the NotificationType enum and which email
// template gets used.

import { db } from "@/lib/db";
import {
  sendEmail,
  newPostEmail,
  newReleaseEmail,
  premiereScheduledEmail,
  APP_URL,
} from "@/lib/email";
import type { NotificationType } from "@prisma/client";

export type NotifyInput = {
  artistId: string;
  type: NotificationType;
  title: string;
  preview?: string;
  postId?: string;
  releaseId?: string;
  premiereId?: string;
};

export async function notifyFollowers(input: NotifyInput): Promise<{ notified: number; emailed: number }> {
  const artist = await db.artist.findUnique({
    where: { id: input.artistId },
    select: { id: true, stageName: true },
  });
  if (!artist) return { notified: 0, emailed: 0 };

  // Pull every follower + their email + fan id in one shot.
  const follows = await db.follow.findMany({
    where: { artistId: input.artistId },
    include: { fan: { include: { user: { select: { email: true } } } } },
  });

  let emailed = 0;
  for (const follow of follows) {
    // 1. Notification row.
    await db.notification.create({
      data: {
        fanId: follow.fanId,
        artistId: input.artistId,
        type: input.type,
        postId: input.postId ?? null,
        releaseId: input.releaseId ?? null,
        premiereId: input.premiereId ?? null,
        title: input.title,
        preview: input.preview ?? null,
        read: false,
        emailed: false,
      },
    });

    // 2. Email — best-effort.
    try {
      const email = follow.fan.user.email;
      let template: { subject: string; html: string } | null = null;

      if (input.type === "NEW_POST" && input.preview) {
        template = newPostEmail({
          artistName: artist.stageName,
          preview: input.preview,
          postUrl: `${APP_URL}/?artist=${artist.id}`,
        });
      } else if (input.type === "NEW_RELEASE" && input.releaseId) {
        template = newReleaseEmail({
          artistName: artist.stageName,
          releaseTitle: input.title,
          releaseUrl: `${APP_URL}/?artist=${artist.id}`,
        });
      } else if (input.type === "PREMIERE_SCHEDULED" && input.premiereId) {
        template = premiereScheduledEmail({
          artistName: artist.stageName,
          premiereTitle: input.title,
          scheduledStart: new Date().toISOString(),
          premiereUrl: `${APP_URL}/?premiere=${input.premiereId}`,
        });
      }

      if (template) {
        const result = await sendEmail({ to: email, ...template });
        if (result.ok) emailed += 1;
      }
    } catch (err) {
      // Best-effort — never let one follower's email kill the loop.
      console.error("[notifyFollowers] email failed for", follow.fan.user.email, err);
    }
  }

  return { notified: follows.length, emailed };
}
