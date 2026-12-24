import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, serviceClient } from "@/lib/supabase";
import { hashToken, makeToken, siteOrigin } from "@/lib/security";
import { z } from "zod";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };
const shareSchema = z.object({ action: z.enum(["create", "revoke"]) });

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const parsed = shareSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Choose whether to create or revoke this link." }, { status: 400 });
  const token = parsed.data.action === "create" ? makeToken() : null;
  const { data, error } = await serviceClient()
    .from("experiences")
    .update({ share_token_hash: token ? hashToken(token) : null })
    .eq("id", id)
    .eq("creator_id", auth.user.id)
    .select("id")
    .single();
  if (error || !data) return NextResponse.json({ error: "That recipient link could not be changed." }, { status: 404 });
  return NextResponse.json({ shareUrl: token ? `${siteOrigin()}/letter/${token}` : null });
}
