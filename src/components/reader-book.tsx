"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import Image from "next/image";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  Headphones,
  MailOpen,
  PenLine,
  Sparkle,
} from "lucide-react";
import { chapterNames, readableChapters, type Chapter } from "@/lib/chapters";
import type { ExperienceContent } from "@/lib/types";
import { Imprint, Postmark } from "./stationery";

function SoundDesk({ c, embed }: { c: ExperienceContent; embed?: string | null }) {
  const [showPlayer, setShowPlayer] = useState(false);
  if (!c.musicUrl && !c.ambienceUrl && !embed) return null;
  return (
    <details className="sound-desk">
      <summary>
        <Headphones size={16} />
        Sound
      </summary>
      <div>
        {c.musicUrl && (
          <label>
            Recording
            <audio controls preload="none" src={c.musicUrl} />
          </label>
        )}
        {c.ambienceUrl && (
          <label>
            Atmosphere
            <audio controls loop preload="none" src={c.ambienceUrl} />
          </label>
        )}
        {embed && (
          <>
            {c.spotifyNote && <p>{c.spotifyNote}</p>}
            {showPlayer ? (
              <iframe
                src={embed}
                title="The sender’s Spotify selection"
                allow="encrypted-media; fullscreen"
              />
            ) : (
              <button type="button" className="text-link" onClick={() => setShowPlayer(true)}>
                Show Spotify player
              </button>
            )}
          </>
        )}
      </div>
    </details>
  );
}

function ReplySlip({ token }: { token?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || state === "sending") return;
    const form = new FormData(event.currentTarget);
    setState("sending");
    setError("");
    try {
      const response = await fetch(`/api/letter/${token}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senderName: form.get("senderName"), message: form.get("message") }),
      });
      if (!response.ok) throw new Error((await response.json()).error || "Your reply could not be sent.");
      setState("sent");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Try sending your note again.");
      setState("idle");
    }
  }
  return (
    <details className="reply-slip">
      <summary>
        <PenLine size={16} />
        Leave a private reply
        <ChevronDown size={14} />
      </summary>
      {state === "sent" ? (
        <p className="script" role="status">
          Your note is on its way back.
        </p>
      ) : (
        <form onSubmit={submit}>
          <label>
            Your name (optional)
            <input name="senderName" maxLength={80} autoComplete="given-name" />
          </label>
          <label>
            Your note
            <textarea required maxLength={4000} rows={4} name="message" />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="button dark-button" disabled={!token || state === "sending"}>
            {!token
              ? "Replies are disabled in preview"
              : state === "sending"
                ? "Sending…"
                : "Send private reply"}
          </button>
        </form>
      )}
    </details>
  );
}

function Scrapbook({ c }: { c: ExperienceContent }) {
  return (
    <div className="scrapbook">
      {c.memoriesNote && <p className="album-note">{c.memoriesNote}</p>}
      {c.memories
        .filter((m) => m.caption.trim() || m.detail?.trim() || m.imageUrl || m.date?.trim())
        .map((m, i) => (
          <figure className={m.imageUrl ? "album-entry" : "album-entry words-only"} key={i}>
            {m.imageUrl && (
              <div className="photo-mount">
                <Image
                  src={m.imageUrl}
                  alt={m.caption || "A photograph the sender saved for you"}
                  width={740}
                  height={540}
                  unoptimized
                />
              </div>
            )}
            <figcaption>
              {m.date && <small>{m.date}</small>}
              {m.caption && <h2>{m.caption}</h2>}
              {m.detail && <p>{m.detail}</p>}
            </figcaption>
          </figure>
        ))}
    </div>
  );
}

function WishTree({ wishes }: { wishes: ExperienceContent["wishes"] }) {
  const [index, setIndex] = useState(0);
  const shown = wishes.filter((w) => w.title.trim() || w.message.trim());
  const current = shown[index] || shown[0];
  if (!current) return null;
  return (
    <div className="wish-sky">
      <div className="wish-stars" aria-label={shown.length > 1 ? "Choose a wish" : undefined}>
        {shown.length === 1 ? (
          <Sparkle size={28} aria-hidden="true" strokeWidth={1} />
        ) : (
          shown.map((w, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Wish ${i + 1}, ${w.title}`}
              aria-pressed={current === w}
              onClick={() => setIndex(i)}
            >
              <Sparkle size={i % 2 ? 22 : 30} strokeWidth={1} />
            </button>
          ))
        )}
      </div>
      <div aria-live="polite">
        <small>
          Wish {shown.indexOf(current) + 1} of {shown.length}
        </small>
        <h2>{current.title}</h2>
        <p>{current.message}</p>
      </div>
    </div>
  );
}

export function ReaderBook({
  content: c,
  token,
  spotifyEmbed,
}: {
  content: ExperienceContent;
  token?: string;
  spotifyEmbed?: string | null;
}) {
  const chapters = readableChapters(c);
  const [page, setPage] = useState<Chapter | "arrival" | "end">("arrival");
  const [unsealing, setUnsealing] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(openTimer.current), []);
  useEffect(() => {
    if (page !== "arrival") heading.current?.focus({ preventScroll: false });
  }, [page]);
  const current = page === "arrival" ? "arrival" : chapters.includes(page as Chapter) ? page : "end";
  const index = chapters.indexOf(current as Chapter);
  const atEnd = current !== "arrival" && (index === chapters.length - 1 || current === "end");
  const recipient = c.nickname.trim() || c.recipientName.trim() || "you";
  const style = Object.fromEntries(
    Object.entries(c.theme).map(([key, value]) => [`--letter-${key}`, value]),
  ) as CSSProperties;
  const open = () => {
    if (unsealing) return;
    setUnsealing(true);
    openTimer.current = setTimeout(
      () => {
        setPage(chapters[0] || "end");
        setUnsealing(false);
      },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 420,
    );
  };
  const title =
    current === "closing" || current === "end"
      ? `Merry Christmas, ${recipient}.`
      : current === "arrival"
        ? `For ${recipient},`
        : chapterNames[current];
  return (
    <div className={`reader ${current === "arrival" ? "arrival" : ""}`} style={style}>
      <header className="reader-mast">
        <Imprint />
        <div>
          <span className="reader-date">Christmas, 2026</span>
          <SoundDesk c={c} embed={spotifyEmbed} />
        </div>
      </header>
      {current === "arrival" ? (
        <div className={`arrival-scene ${unsealing ? "unsealing" : ""}`}>
          <div className="address">
            <p className="edition">
              <span aria-hidden="true">✧</span>Private correspondence
            </p>
            <h1>{title}</h1>
            {c.openingMessage && <p className="address-message">{c.openingMessage}</p>}
            <button className="button cover-button" type="button" onClick={open} disabled={unsealing}>
              <MailOpen size={17} />
              Open your envelope
            </button>
          </div>
          <button
            className={`envelope-object ${c.openingStyle === "bookplate" ? "bookplate" : ""}`}
            onClick={open}
            disabled={unsealing}
            type="button"
            aria-label={`Unseal the letter for ${recipient}`}
          >
            {c.openingStyle === "bookplate" ? (
              <>
                <Postmark />
                <span className="bookplate-to">From the collection of</span>
                <span className="bookplate-name">{recipient}</span>
                <Image alt="" width={215} height={140} src="/art/pen.webp" unoptimized />
              </>
            ) : (
              <>
                <span className="envelope-fold" />
                <span className="envelope-seal">
                  <Image src="/art/spruce-seal.webp" width={160} height={160} alt="" unoptimized />
                </span>
                <span className="envelope-name">{recipient}</span>
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="reading-area">
          {chapters.length > 0 && (
            <nav className="folio-nav" aria-label="Chapters">
              <label>
                <BookOpen size={15} />
                <select
                  aria-label="Go to chapter"
                  value={current}
                  onChange={(e) => setPage(e.target.value as Chapter)}
                >
                  {chapters.map((id) => (
                    <option value={id} key={id}>
                      {chapterNames[id]}
                    </option>
                  ))}
                </select>
              </label>
              <span>
                {index + 1} / {chapters.length}
              </span>
            </nav>
          )}
          <article
            className={`chapter chapter-${current} ${c.closingStyle === "postscript" ? "postscript" : ""}`}
            key={current}
          >
            <header className="chapter-heading">
              <p className="rubric">
                <span />
                {current === "letter" ? "December 2026" : `For ${recipient}`}
              </p>
              <h1 ref={heading} tabIndex={-1}>
                {current === "letter" ? `Dear ${recipient},` : title}
              </h1>
            </header>
            {current === "introduction" && (
              <div className="preface">
                <Image alt="" width={210} height={138} src="/art/post.webp" unoptimized />
                <p>{c.introduction}</p>
              </div>
            )}
            {current === "memories" && <Scrapbook c={c} />}
            {current === "appreciations" && (
              <div className="note-stack">
                {c.appreciations
                  .filter((n) => n.title.trim() || n.message.trim())
                  .map((n, i) => (
                    <section key={i}>
                      <h2>{n.title}</h2>
                      <p>{n.message}</p>
                    </section>
                  ))}
              </div>
            )}
            {current === "letter" && (
              <>
                {c.letterImageUrl && (
                  <Image
                    className="letter-photo"
                    alt="A photograph enclosed with your letter"
                    width={700}
                    height={430}
                    src={c.letterImageUrl}
                    unoptimized
                  />
                )}
                <div className="letter-markdown">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{c.letter}</ReactMarkdown>
                </div>
                <p className="signature">{c.signature}</p>
              </>
            )}
            {current === "wishes" && <WishTree wishes={c.wishes} />}
            {(current === "closing" || current === "end") && (
              <div className="closing-lines">
                {current === "closing" && <p>{c.closing}</p>}
                <p className="signature">{c.signature}</p>
                <Postmark />
              </div>
            )}
          </article>
          {atEnd && (
            <aside className="endnotes">
              {c.secretMessage.trim() && (
                <details className="secret-note">
                  <summary>
                    <Sparkle size={16} />
                    {c.secretLabel || "A folded note"}
                    <ChevronDown size={14} />
                  </summary>
                  <p>{c.secretMessage}</p>
                </details>
              )}
              <ReplySlip token={token} />
            </aside>
          )}
          <nav className="chapter-turn" aria-label="Turn the page">
            <button
              type="button"
              className="text-link"
              onClick={() => setPage(index > 0 ? chapters[index - 1] : "arrival")}
            >
              <ArrowLeft size={15} />
              {index > 0 ? "Previous" : "Envelope"}
            </button>
            {atEnd ? (
              <button
                type="button"
                className="button"
                onClick={() =>
                  setPage(chapters.includes("letter") && current !== "letter" ? "letter" : "arrival")
                }
              >
                <BookOpen size={15} />
                {chapters.includes("letter") && current !== "letter"
                  ? "Revisit the letter"
                  : "Back to the envelope"}
              </button>
            ) : (
              <button type="button" className="button" onClick={() => setPage(chapters[index + 1])}>
                {chapterNames[chapters[index + 1]]}
                <ArrowRight size={15} />
              </button>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
