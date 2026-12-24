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
