import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExperienceContent } from "@/lib/types";

const SIGNED_MEDIA_TTL_SECONDS = 60 * 60;

export async function signedContentMedia(supabase: SupabaseClient, source: ExperienceContent) {
  const content = { ...source, memories: [...(source.memories ?? [])] };
  for (const memory of content.memories) {
    if (!memory.imagePath) continue;
    const { data } = await supabase.storage.from("dear-you-media").createSignedUrl(memory.imagePath, SIGNED_MEDIA_TTL_SECONDS);
    memory.imageUrl = data?.signedUrl;
  }
  for (const path of ["letterImagePath", "musicPath", "ambiencePath"] as const) {
    if (!content[path]) continue;
    const { data } = await supabase.storage.from("dear-you-media").createSignedUrl(content[path], SIGNED_MEDIA_TTL_SECONDS);
    if (path === "letterImagePath") content.letterImageUrl = data?.signedUrl;
    else if (path === "musicPath") content.musicUrl = data?.signedUrl;
    else content.ambienceUrl = data?.signedUrl;
  }
  return content;
}
