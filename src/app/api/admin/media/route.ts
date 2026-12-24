import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireAdmin, serviceClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";
const SIGNED_MEDIA_TTL_SECONDS = 60 * 60;

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) return auth.response;
  const form = await request.formData();
  const file = form.get("file");
  const experienceId = form.get("experienceId");
  if (!(file instanceof File) || typeof experienceId !== "string") {
    return NextResponse.json({ error: "Choose a file and a letter first." }, { status: 400 });
  }
  const allowedType = /^(image\/(jpeg|png|webp|avif)|audio\/(mpeg|mp4|ogg|wav))$/;
  if (!allowedType.test(file.type) || file.size > 4 * 1024 * 1024) {
    return NextResponse.json({ error: "Choose a JPG, PNG, WebP, AVIF, MP3, M4A, OGG, or WAV file under 4 MB." }, { status: 400 });
  }
  const supabase = serviceClient();
  const { data: ownedLetter } = await supabase
    .from("experiences")
    .select("id")
    .eq("id", experienceId)
    .eq("creator_id", auth.user.id)
    .maybeSingle();
  if (!ownedLetter) return NextResponse.json({ error: "That letter could not be found." }, { status: 404 });

  const extension = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "bin";
  const path = `${auth.user.id}/${experienceId}/${randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from("dear-you-media")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) return NextResponse.json({ error: "The file could not be uploaded. Check that the private media bucket exists." }, { status: 500 });
  const { data: signed, error: signingError } = await supabase.storage
    .from("dear-you-media")
    .createSignedUrl(path, SIGNED_MEDIA_TTL_SECONDS);
  if (signingError || !signed) return NextResponse.json({ error: "The file was uploaded, but its preview could not be created." }, { status: 500 });
  return NextResponse.json({ path, url: signed.signedUrl }, { status: 201 });
}
