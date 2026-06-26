// POST /api/auth/signup
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { BCRYPT_ROUNDS, hashPassword } from "@/lib/password";
import { apiHandler } from "@/lib/api-handler";
import { z } from "zod";
import bcrypt from "bcryptjs";

const signupSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(256),
  name: z.string().trim().min(1).max(100).optional(),
  role: z.enum(["FAN", "ARTIST"]).optional().default("FAN"),
});

export const POST = apiHandler(
  { rateLimit: "auth", body: signupSchema },
  async ({ body }) => {
    const { email, password, name, role } = body;
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) return NextResponse.json({ error: "email already registered" }, { status: 409 });
    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await db.user.create({
      data: { email, name, password: hashedPassword, role },
      select: { id: true, email: true, name: true, role: true },
    });
    if (role === "FAN") {
      await db.fan.create({ data: { userId: user.id } });
    } else {
      await db.artist.create({ data: { userId: user.id, stageName: name ?? email.split("@")[0] } });
    }
    return NextResponse.json({ ok: true, user });
  }
);
