import { createHash, randomBytes } from "crypto";

export const RESET_TTL_MS = 60 * 60 * 1000;

export function newResetToken() {
  return randomBytes(32).toString("base64url");
}

export function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
