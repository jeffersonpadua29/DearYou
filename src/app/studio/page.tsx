import type { Metadata } from "next";
import { AdminConsole } from "@/components/admin-console";
import { Masthead, Footer } from "@/components/stationery";
export const metadata: Metadata = { title: "Writing studio — Dear You" };
export default function StudioPage() {
  return (
    <>
      <Masthead studio />
      <main className="studio-page">
        <AdminConsole />
      </main>
      <Footer />
    </>
  );
}
