import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, serviceClient } from "@/lib/supabase";
import { ExperienceContent } from "@/lib/types";
import { spotifyEmbedUrl } from "@/lib/security";
import { z } from "zod";

export const dynamic = "force-dynamic";

const contentSchema = z.object({
  recipientName: z.string().trim().max(80),
  nickname: z.string().max(80),
  openingMessage: z.string().max(3000),
  introduction: z.string().max(5000),
  memoriesNote: z.string().max(2000),
  memories: z.array(z.object({ caption: z.string().max(1000), date: z.string().max(80).optional(), detail: z.string().max(2000).optional(), imagePath: z.string().max(500).optional(), imageUrl: z.string().url().optional() })).max(30),
  appreciations: z.array(z.object({ title: z.string().max(120), message: z.string().max(1000) })).max(30),
  letter: z.string().max(30000),
  letterImagePath: z.string().max(500),
  musicPath: z.string().max(500),
  ambiencePath: z.string().max(500).optional(),
  openingStyle: z.enum(["envelope", "bookplate"]).optional(),
  closingStyle: z.enum(["nightfall", "postscript"]).optional(),
  signature: z.string().max(160),
  wishes: z.array(z.object({ title: z.string().max(120), message: z.string().max(1000) })).max(30),
  closing: z.string().max(5000),
  secretLabel: z.string().max(120),
  secretMessage: z.string().max(2000),
  spotifyUrl: z.string().max(400),
  spotifyNote: z.string().max(400),
  chapters: z.record(z.string(), z.boolean()),
  chapterOrder: z.array(z.string()).max(12),
  theme: z.object({
    pine: z.string().regex(/^#[0-9a-f]{6}$/i),
    wine: z.string().regex(/^#[0-9a-f]{6}$/i),
    gold: z.string().regex(/^#[0-9a-f]{6}$/i),
    paper: z.string().regex(/^#[0-9a-f]{6}$/i),
  }),
});

const updateSchema = z.object({
  content: contentSchema,
  status: z.enum(["draft", "published", "archived"]),
  scheduledAt: z.string().datetime({ offset: true }).nullable(),
  timezone: z.string().min(1).max(80),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const parsed = updateSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Some letter details need attention before they can be saved." }, { status: 400 });
  try {
    new Intl.DateTimeFormat("en", { timeZone: parsed.data.timezone });
  } catch {
    return NextResponse.json({ error: "Choose a recognized time zone." }, { status: 400 });
  }
  if (parsed.data.status === "published" && !parsed.data.content.recipientName.trim()) {
    return NextResponse.json({ error: "Add the recipient's name before publishing." }, { status: 400 });
  }
  if (parsed.data.content.spotifyUrl && !spotifyEmbedUrl(parsed.data.content.spotifyUrl)) {
    return NextResponse.json({ error: "Use a Spotify track or episode link from open.spotify.com." }, { status: 400 });
  }
  if (parsed.data.status === "published" && parsed.data.scheduledAt && Number.isNaN(Date.parse(parsed.data.scheduledAt))) {
    return NextResponse.json({ error: "Choose a valid delivery date and time." }, { status: 400 });
  }

  const content = parsed.data.content as ExperienceContent;
  const mediaPaths = [
    content.letterImagePath,
    content.musicPath,
    content.ambiencePath,
    ...content.memories.map((memory) => memory.imagePath ?? ""),
  ].filter((path): path is string => Boolean(path));
  const mediaPrefix = `${auth.user.id}/${id}/`;
  if (mediaPaths.some((path) => !path.startsWith(mediaPrefix) || path.split("/").includes("..") || path.includes("\\"))) {
    return NextResponse.json({ error: "A photo or recording does not belong to this letter." }, { status: 400 });
  }
  const { data, error } = await serviceClient()
    .from("experiences")
    .update({
      recipient_name: content.recipientName,
      content,
      status: parsed.data.status,
      scheduled_at: parsed.data.scheduledAt,
      timezone: parsed.data.timezone,
    })
    .eq("id", id)
    .eq("creator_id", auth.user.id)
    .select("id, recipient_name, status, scheduled_at, timezone, updated_at")
    .single();
  if (error || !data) return NextResponse.json({ error: "That letter could not be saved." }, { status: 500 });
  return NextResponse.json({ experience: data });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const { error } = await serviceClient().from("experiences").delete().eq("id", id).eq("creator_id", auth.user.id);
  if (error) return NextResponse.json({ error: "That letter could not be deleted." }, { status: 500 });
  return NextResponse.json({ success: true });
}
