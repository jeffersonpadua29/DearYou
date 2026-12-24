import { DEFAULT_CONTENT, type ExperienceContent } from "./types";

export const chapterNames = {
  introduction: "Before the letter",
  memories: "Pieces of the year",
  appreciations: "Things I appreciate",
  letter: "The letter",
  wishes: "For your 2027",
  closing: "One last thing",
} as const;
export type Chapter = keyof typeof chapterNames;
const known = (id: string): id is Chapter => Object.hasOwn(chapterNames, id);

export function prepareContent(source: Partial<ExperienceContent>): ExperienceContent {
  const order = source.chapterOrder?.length ? source.chapterOrder : DEFAULT_CONTENT.chapterOrder;
  return {
    ...DEFAULT_CONTENT,
    ...source,
    theme: { ...DEFAULT_CONTENT.theme, ...source.theme },
    chapters: { ...DEFAULT_CONTENT.chapters, ...source.chapters },
    chapterOrder: [
      ...new Set((order.includes("introduction") ? order : ["introduction", ...order]).filter(known)),
    ],
    memories: source.memories ?? [],
    wishes: source.wishes ?? [],
    appreciations: source.appreciations ?? [],
  };
}

export function readableChapters(c: ExperienceContent): Chapter[] {
  const filled: Record<Chapter, boolean> = {
    introduction: Boolean(c.introduction.trim()),
    memories:
      Boolean(c.memoriesNote.trim() && c.memoriesNote !== DEFAULT_CONTENT.memoriesNote) ||
      c.memories.some((m) => Boolean(m.caption.trim() || m.imageUrl || m.detail?.trim() || m.date?.trim())),
    appreciations: c.appreciations.some((n) => Boolean(n.title.trim() || n.message.trim())),
    letter: Boolean(c.letter.trim() || c.letterImageUrl),
    wishes: c.wishes.some((n) => Boolean(n.title.trim() || n.message.trim())),
    closing: Boolean(c.closing.trim()),
  };
  return c.chapterOrder.filter(known).filter((id) => c.chapters[id] !== false && filled[id]);
}
