import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_CONTENT, EXPERIENCE_SELECT } from "@/lib/types";
import { makeToken, hashToken, siteOrigin } from "@/lib/security";
import { requireAdmin, serviceClient } from "@/lib/supabase";
import { signedContentMedia } from "@/lib/media";
import type { ExperienceContent } from "@/lib/types";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  recipientName: z.string().trim().max(80).optional(),
  duplicateId: z.string().uuid().optional(),
});

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.user) return auth.response;
  const { data, error } = await serviceClient()
    .from("experiences")
    .select(`${EXPERIENCE_SELECT}, replies(id, message, created_at, sender_name)`)
    .eq("creator_id", auth.user.id)
    .order("created_at", { ascending: false });
  if (error?.code === "42501") {
    return NextResponse.json({
      error: "Dear You's database permissions are incomplete. Apply the latest supabase/schema.sql in your Supabase SQL Editor.",
    }, { status: 503 });
  }
  if (error) return NextResponse.json({ error: "Your letters could not be loaded." }, { status: 500 });
  const supabase = serviceClient();
  const experiences = await Promise.all(data.map(async (experience) => ({
    ...experience,
    content: await signedContentMedia(supabase, experience.content),
  })));
  return NextResponse.json({ experiences });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) return auth.response;
  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "The new letter details are invalid." }, { status: 400 });

  let content = { ...DEFAULT_CONTENT };
  let recipientName = parsed.data.recipientName ?? "";
  if (parsed.data.duplicateId) {
    const { data: source, error: sourceError } = await serviceClient()
      .from("experiences")
      .select("content, recipient_name")
      .eq("id", parsed.data.duplicateId)
      .eq("creator_id", auth.user.id)
      .single();
    if (sourceError || !source) return NextResponse.json({ error: "The letter to copy could not be found." }, { status: 404 });
    const copiedContent: ExperienceContent = { ...DEFAULT_CONTENT, ...source.content };
    content = {
      ...copiedContent,
      letterImagePath: "",
      letterImageUrl: undefined,
      musicPath: "",
      musicUrl: undefined,
      ambiencePath: "",
      ambienceUrl: undefined,
      memories: copiedContent.memories.map((memory) => {
        const duplicateMemory = { ...memory };
        delete duplicateMemory.imagePath;
        delete duplicateMemory.imageUrl;
        return duplicateMemory;
      }),
    };
    recipientName = parsed.data.recipientName ?? `${source.recipient_name} (copy)`;
  }
  content.recipientName = recipientName;
  const token = makeToken();
  const { data, error } = await serviceClient()
    .from("experiences")
    .insert({
      creator_id: auth.user.id,
      recipient_name: recipientName,
      content,
      status: "draft",
      timezone: "Asia/Manila",
      share_token_hash: hashToken(token),
    })
    .select(EXPERIENCE_SELECT)
    .single();
  if (error || !data) return NextResponse.json({ error: "The new letter could not be saved." }, { status: 500 });
  return NextResponse.json({ experience: data, shareUrl: `${siteOrigin()}/letter/${token}` }, { status: 201 });
}
