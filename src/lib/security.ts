import { createHash, randomBytes } from "node:crypto";

export function hashToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function makeToken() {
  return randomBytes(32).toString("base64url");
}

export function siteOrigin() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

export function isUnlocked(scheduledAt: string | null) {
  return !scheduledAt || new Date(scheduledAt).getTime() <= Date.now();
}

export { spotifyEmbedUrl } from "./spotify";
