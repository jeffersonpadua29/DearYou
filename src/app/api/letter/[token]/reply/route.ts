import { NextRequest, NextResponse } from "next/server";
import { hashToken, isUnlocked } from "@/lib/security";
import { serviceClient } from "@/lib/supabase";
import { z } from "zod";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ token: string }> };
const replySchema = z.object({
  message: z.string().trim().min(1).max(4000),
  senderName: z.string().trim().max(80).optional(),
});

export async function POST(request: NextRequest, context: RouteContext) {
  const { token } = await context.params;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return NextResponse.json({ error: "This letter link isn't available." }, { status: 404 });
  const parsed = replySchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Write a message of up to 4,000 characters." }, { status: 400 });
  const supabase = serviceClient();
  const { data: experience, error } = await supabase
    .from("experiences")
    .select("id, creator_id, status, scheduled_at")
    .eq("share_token_hash", hashToken(token))
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Your reply could not be sent right now." }, { status: 503 });
  if (!experience || experience.status !== "published" || !isUnlocked(experience.scheduled_at)) {
    return NextResponse.json({ error: "This letter is not accepting replies." }, { status: 404 });
  }
  const { error: insertError } = await supabase.from("replies").insert({
    experience_id: experience.id,
    owner_id: experience.creator_id,
    message: parsed.data.message,
    sender_name: parsed.data.senderName || null,
  });
  if (insertError) return NextResponse.json({ error: "Your reply could not be saved. Please try again." }, { status: 500 });
  return NextResponse.json({ success: true }, { status: 201 });
}
