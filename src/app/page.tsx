import Image from "next/image";
import { ArrowDown, BookOpen } from "lucide-react";
import { DeskPhoto, Footer, Masthead, Postmark } from "@/components/stationery";

const contents = [
  {
    image: "post",
    title: "A sealed envelope",
    text: "A name on the outside. A few words saved for the person who opens it.",
  },
  {
    image: "memories",
    title: "Pieces of the year",
    text: "Photographs, little notes, and the moments a friend chose to keep.",
  },
  {
    image: "pen",
    title: "A letter to keep",
    text: "Something to read slowly, fold away, and come back to whenever you like.",
  },
];
export default function Home() {
  return (
    <>
      <Masthead />
      <main>
        <section className="cover" aria-labelledby="cover-title">
          <DeskPhoto />
          <div className="cover-frame" aria-hidden="true" />
          <div className="cover-inner">
            <div className="cover-words">
              <p className="edition">
                <span aria-hidden="true">✧</span> Christmas correspondence
              </p>
              <h1 id="cover-title">Dear You,</h1>
              <p className="cover-subtitle">
                A little piece of December,
                <br />
                made only for you.
              </p>
              <a className="button cover-button" href="#inside">
                <BookOpen size={17} strokeWidth={1.5} />
                Inside the keepsake
                <ArrowDown size={15} />
              </a>
            </div>
          </div>
          <div className="cover-inscription">Christmas, 2026</div>
        </section>
        <section id="inside" className="contents-section wrapper">
          <div className="contents-heading">
            <div>
              <p className="rubric">
                <span />
                The contents
              </p>
              <h2>Inside the envelope</h2>
            </div>
            <Postmark />
          </div>
          <div className="contents-list">
            {contents.map((item) => (
              <article key={item.image}>
                <Image alt="" width={215} height={140} unoptimized src={`/art/${item.image}.webp`} />
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </article>
            ))}
          </div>
          <p className="recipient-hint">
            <span aria-hidden="true">✧</span> Received a letter? Your friend’s private link opens your own
            keepsake.
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
