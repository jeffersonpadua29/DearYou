import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, serviceClient } from "@/lib/supabase";
import { spotifyEmbedUrl } from "@/lib/security";
import { signedContentMedia } from "@/lib/media";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const supabase = serviceClient();
  const { data, error } = await supabase
    .from("experiences")
    .select("content")
    .eq("id", id)
    .eq("creator_id", auth.user.id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "This preview could not be loaded." }, { status: 503 });
  if (!data) return NextResponse.json({ error: "This letter could not be found." }, { status: 404 });
  const content = await signedContentMedia(supabase, data.content);
  return NextResponse.json({
    state: "ready",
    content,
    spotifyEmbed: content.spotifyUrl ? spotifyEmbedUrl(content.spotifyUrl) : null,
  }, { headers: { "X-Robots-Tag": "noindex, nofollow, noarchive", "Cache-Control": "private, no-store" } });
}
