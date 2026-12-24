import { NextRequest, NextResponse } from "next/server";
import { hashToken, isUnlocked, spotifyEmbedUrl } from "@/lib/security";
import { serviceClient } from "@/lib/supabase";
import { signedContentMedia } from "@/lib/media";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ token: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const { token } = await context.params;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return NextResponse.json({ error: "This letter link isn't available." }, { status: 404 });
  const supabase = serviceClient();
  const { data, error } = await supabase
    .from("experiences")
    .select("content, status, scheduled_at, timezone, opened_at")
    .eq("share_token_hash", hashToken(token))
    .maybeSingle();
  if (error) return NextResponse.json({ error: "This letter could not be opened right now." }, { status: 503 });
  if (!data || data.status !== "published") return NextResponse.json({ error: "This letter link is unavailable or has been revoked." }, { status: 404 });

  if (!isUnlocked(data.scheduled_at)) {
    return NextResponse.json({
      state: "scheduled",
      recipientName: data.content.recipientName,
      scheduledAt: data.scheduled_at,
      timezone: data.timezone,
    }, { headers: { "X-Robots-Tag": "noindex, nofollow, noarchive" } });
  }

  if (!data.opened_at) {
    const { error: trackingError } = await supabase
      .from("experiences")
      .update({ opened_at: new Date().toISOString() })
      .eq("share_token_hash", hashToken(token))
      .is("opened_at", null);
    if (trackingError) return NextResponse.json({ error: "This letter couldn’t be opened just now. Please try again." }, { status: 503 });
  }

  const content = await signedContentMedia(supabase, data.content);
  return NextResponse.json({
    state: "ready",
    content,
    spotifyEmbed: content.spotifyUrl ? spotifyEmbedUrl(content.spotifyUrl) : null,
  }, { headers: { "X-Robots-Tag": "noindex, nofollow, noarchive", "Cache-Control": "private, no-store" } });
}
