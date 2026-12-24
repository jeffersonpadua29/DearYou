import type { Metadata } from "next";
import { LetterExperience } from "@/components/letter-experience";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Private letter preview — Dear You",
  robots: { index: false, follow: false, noarchive: true },
};

export default async function PreviewLetter({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LetterExperience previewId={id} />;
}
