import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import { DATA_DIR, readStore, toPublicProfile } from "./local-store";
import type { Profile } from "./database.types";

export const SESSION_COOKIE_NAME = "medqr_session";
const SECRET_PATH = path.join(DATA_DIR, ".session-secret");
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

let cachedSecret: string | null = null;

async function getSessionSecret(): Promise<string> {
  if (process.env.MEDQR_SESSION_SECRET) {
    return process.env.MEDQR_SESSION_SECRET;
  }
  if (cachedSecret) return cachedSecret;

  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    try {
      const existing = (await fs.readFile(SECRET_PATH, "utf8")).trim();
      if (existing.length >= 32) {
        cachedSecret = existing;
        return existing;
      }
    } catch {
      // Generate a fresh secret below.
    }

    const generated = crypto.randomBytes(32).toString("hex");
    await fs.writeFile(SECRET_PATH, generated, "utf8");
    cachedSecret = generated;
    return generated;
  } catch {
    // Fallback for read-only environments when MEDQR_SESSION_SECRET is unset.
    cachedSecret = crypto.randomBytes(32).toString("hex");
    return cachedSecret;
  }
}

function signPayload(payloadB64: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
}

export async function createSessionToken(userId: string): Promise<string> {
  const secret = await getSessionSecret();
  const payload = JSON.stringify({
    userId,
    exp: Date.now() + SESSION_TTL_MS,
  });
  const payloadB64 = Buffer.from(payload, "utf8").toString("base64url");
  const sig = signPayload(payloadB64, secret);
  return `${payloadB64}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined
): Promise<{ userId: string } | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sig] = parts;
  const secret = await getSessionSecret();
  const expectedSig = signPayload(payloadB64, secret);

  const actualBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (actualBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(actualBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { userId?: string; exp?: number };
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return { userId: parsed.userId };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<Profile | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const verified = await verifySessionToken(token);
  if (!verified) return null;

  const store = await readStore();
  const user = store.users.find((u) => u.id === verified.userId);
  if (!user) return null;
  return toPublicProfile(user);
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  };
}
