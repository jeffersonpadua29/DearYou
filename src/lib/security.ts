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

export function spotifyEmbedUrl(input: string) {
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.hostname !== "open.spotify.com") return null;
    const match = url.pathname.match(/^\/(track|episode)\/([A-Za-z0-9]+)\/?$/);
    return match ? `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator` : null;
  } catch {
    return null;
  }
}
