import type { Metadata } from "next";
import { LetterExperience } from "@/components/letter-experience";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "A letter for you — Dear You",
  robots: { index: false, follow: false, noarchive: true },
};

export default async function RecipientLetter({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <LetterExperience token={token} />;
}
