// Shared password hashing — used by seed scripts and the signup API.
import bcrypt from "bcryptjs";

export const BCRYPT_ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export const DEMO_PASSWORD = "demo1234";
