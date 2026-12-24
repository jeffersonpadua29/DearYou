"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Clock3, Music2, Send, Sparkles, Star } from "lucide-react";
import { type CSSProperties, type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { DEFAULT_CONTENT, type ExperienceContent } from "@/lib/types";
import { Snowfall } from "@/components/snowfall";

type ReadyResult = {
  state: "ready";
  content: ExperienceContent;
  spotifyEmbed: string | null;
};
type ScheduledResult = {
  state: "scheduled";
  recipientName: string;
  scheduledAt: string;
  timezone: string;
};
type LetterResult = ReadyResult | ScheduledResult;
type Chapter = { id: string; title: string; render: () => React.ReactNode };

const chapterTitles: Record<string, string> = {
  introduction: "Before anything else",
  memories: "Our little memories",
  appreciations: "Things I don't say enough",
  letter: "My letter to you",
  wishes: "For your 2027",
  closing: "One last thing",
};

function remainingParts(target: string, now: number) {
  const distance = Math.max(0, new Date(target).getTime() - now);
  return {
    days: Math.floor(distance / 86_400_000),
    hours: Math.floor((distance % 86_400_000) / 3_600_000),
    minutes: Math.floor((distance % 3_600_000) / 60_000),
    seconds: Math.floor((distance % 60_000) / 1000),
    done: distance === 0,
  };
}

function ReadingPaper({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`reader-paper paper-grain ${className}`}>{children}</div>;
}

export function LetterExperience({ token, previewId }: { token?: string; previewId?: string }) {
  const [result, setResult] = useState<LetterResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const [step, setStep] = useState(-1);
  const [opening, setOpening] = useState(false);
  const [appreciationOpen, setAppreciationOpen] = useState<Record<number, boolean>>({});
  const [wishesOpen, setWishesOpen] = useState<Record<number, boolean>>({});
  const [secretOpen, setSecretOpen] = useState(false);
  const [reply, setReply] = useState("");
  const [senderName, setSenderName] = useState("");
  const [replyState, setReplyState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [replyError, setReplyError] = useState("");
  const reduceMotion = useReducedMotion();
  const endpoint = previewId ? `/api/admin/experiences/${previewId}/preview` : `/api/letter/${token}`;

  const fetchLetter = useCallback(async () => {
      const response = await fetch(endpoint, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "This letter could not be opened.");
      return data as LetterResult;
  }, [endpoint]);

  useEffect(() => {
    let active = true;
    fetchLetter().then((data) => {
      if (!active) return;
      setResult(data);
      setNow(Date.now());
      setLoading(false);
    }).catch((caught: unknown) => {
      if (!active) return;
      setError(caught instanceof Error ? caught.message : "This letter could not be opened.");
      setLoading(false);
    });
    return () => { active = false; };
  }, [fetchLetter]);
  useEffect(() => {
    if (!result || result.state !== "scheduled") return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
      if (new Date(result.scheduledAt).getTime() <= Date.now()) {
        window.clearInterval(timer);
        fetchLetter().then(setResult).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "This letter could not be opened."));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [fetchLetter, result]);

  const content = useMemo(() => result?.state === "ready" ? { ...DEFAULT_CONTENT, ...result.content } : null, [result]);
  const enabledChapters = useMemo(() => {
    if (!content) return [];
    const order = content.chapterOrder?.length
      ? content.chapterOrder
      : Object.keys(chapterTitles);
    const unique = Array.from(new Set(order.includes("introduction") ? order : ["introduction", ...order]));
    return unique.filter((id) => id === "introduction" || (chapterTitles[id] && content.chapters?.[id] !== false));
  }, [content]);

  const sendReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || !reply.trim()) return;
    setReplyState("sending");
    setReplyError("");
    try {
      const response = await fetch(`/api/letter/${token}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: reply, senderName }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Your note could not be sent.");
      setReplyState("sent");
      setReply("");
    } catch (caught) {
      setReplyState("error");
      setReplyError(caught instanceof Error ? caught.message : "Your note could not be sent.");
    }
  };

  const currentChapter = content && step >= 0 ? enabledChapters[step] : undefined;
  const recipient = content?.nickname || content?.recipientName || "you";
  const chapters: Chapter[] = content ? [
    {
      id: "introduction",
      title: chapterTitles.introduction,
      render: () => (
        <ReadingPaper className="px-7 py-9 sm:px-12 sm:py-12">
          <p className="font-[var(--font-display)] text-[11px] tracking-[.17em] text-[#75694f]">BEFORE ANYTHING ELSE</p>
          <div className="mt-7 whitespace-pre-line font-[var(--font-display)] text-[20px] leading-[1.8] text-[#39392f] sm:text-[22px]">{content.introduction}</div>
          {result?.state === "ready" && result.spotifyEmbed && (
            <div className="mt-9 border-t border-[#847657]/25 pt-6">
              <div className="mb-3 flex items-center gap-2 text-[#6d6046]"><Music2 size={15} strokeWidth={1.5} /><p className="handwriting text-[22px]">A song that made me think of you</p></div>
              {content.spotifyNote && <p className="mb-4 font-[var(--font-display)] text-sm italic leading-6 text-[#665e4d]">{content.spotifyNote}</p>}
              <iframe
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                className="h-[152px] w-full rounded-md border-0"
                loading="lazy"
                src={result.spotifyEmbed}
                title={`A song for ${content.recipientName}`}
              />
            </div>
          )}
          {content.musicUrl && (
            <div className="mt-7">
              <p className="handwriting mb-2 text-[22px] text-[#6d6046]">A song or recording, just for you</p>
              <audio className="w-full" controls preload="none" src={content.musicUrl}>Your browser cannot play this audio recording.</audio>
            </div>
          )}
        </ReadingPaper>
      ),
    },
    {
      id: "memories",
      title: chapterTitles.memories,
      render: () => (
        <div className="space-y-7">
          {content.memoriesNote && <p className="mx-auto max-w-xl text-center font-[var(--font-display)] text-lg italic leading-8 text-[rgba(240,233,216,.75)]">{content.memoriesNote}</p>}
          {content.memories.length ? (
            <div className="grid gap-5 sm:grid-cols-2">
              {content.memories.map((memory, index) => (
                <article className={`${index % 2 ? "rotate-[1deg]" : "rotate-[-1deg]"} bg-[#eee6d4] p-3 pb-5 text-[#34352d] shadow-[0_12px_30px_rgba(0,0,0,.2)]`} key={`${memory.caption}-${index}`}>
                  {memory.imageUrl ? (
                    <div className="relative aspect-[4/3]">
                      <Image alt={memory.caption || "A little memory"} className="object-cover" fill loading="lazy" sizes="(max-width: 640px) 90vw, 42vw" src={memory.imageUrl} unoptimized />
                    </div>
                  ) : <div aria-hidden="true" className="aspect-[4/3] bg-[linear-gradient(145deg,#c8c0aa,#a3a088)]" />}
                  <div className="px-2 pt-3">
                    {memory.date && <p className="font-[var(--font-ui)] text-[10px] tracking-wide text-[#766c57]">{memory.date}</p>}
                    <p className="handwriting mt-1 text-[25px] leading-tight">{memory.caption}</p>
                    {memory.detail && <p className="mt-2 whitespace-pre-line font-[var(--font-display)] text-[13px] leading-5 text-[#5a564a]">{memory.detail}</p>}
                  </div>
                </article>
              ))}
            </div>
          ) : <ReadingPaper className="px-7 py-9 text-center sm:px-12"><p className="handwriting text-3xl">The little moments are here, even if they’re still being gathered.</p></ReadingPaper>}
        </div>
      ),
    },
    {
      id: "appreciations",
      title: chapterTitles.appreciations,
      render: () => (
        <div className="grid gap-3 sm:grid-cols-2">
          {content.appreciations.map((card, index) => (
            <button
              aria-expanded={Boolean(appreciationOpen[index])}
              className="min-h-36 border border-[rgba(226,207,157,.25)] bg-[rgba(240,233,216,.045)] p-5 text-left transition-colors hover:bg-[rgba(240,233,216,.09)] focus-visible:outline-[var(--gold-light)]"
              key={`${card.title}-${index}`}
              onClick={() => setAppreciationOpen((current) => ({ ...current, [index]: !current[index] }))}
              type="button"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="font-[var(--font-display)] text-lg leading-6 text-[var(--gold-light)]">{card.title}</span>
                <span className="handwriting text-xl text-[rgba(226,207,157,.68)]">{appreciationOpen[index] ? "open" : "for you"}</span>
              </span>
              <AnimatePresence initial={false}>
                {appreciationOpen[index] && (
                  <motion.span animate={{ opacity: 1, height: "auto" }} className="mt-4 block overflow-hidden text-sm leading-6 text-[rgba(240,233,216,.84)]" exit={{ opacity: 0, height: 0 }} initial={reduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}>
                    {card.message}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          ))}
          {!content.appreciations.length && <ReadingPaper className="col-span-full px-7 py-9 text-center sm:px-12"><p className="handwriting text-3xl">There are things I should say more often.</p></ReadingPaper>}
        </div>
      ),
    },
    {
      id: "letter",
      title: chapterTitles.letter,
      render: () => (
        <ReadingPaper className="mx-auto max-w-2xl px-7 py-9 sm:px-14 sm:py-14">
          <div className="mb-8 flex items-center justify-between gap-4">
            <span className="handwriting text-[25px] text-[#6c614e]">Dear {content.nickname || content.recipientName || "you"},</span>
            <span aria-hidden="true" className="font-[var(--font-display)] text-xs tracking-[.14em] text-[#827357]">CHRISTMAS · 2026</span>
          </div>
          {content.letterImageUrl && (
            <Image alt={`A photograph in the letter for ${content.recipientName}`} className="mb-7 max-h-[360px] w-full object-cover" height={360} loading="lazy" sizes="(max-width: 640px) 90vw, 672px" src={content.letterImageUrl} unoptimized width={672} />
          )}
          <div className="letter-scroll letter-markdown max-w-none font-[var(--font-display)] text-[17px] leading-[1.9] text-[#37372f]">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{content.letter || "Your letter is still being written."}</ReactMarkdown>
          </div>
          <div className="mt-10">
            <p className="handwriting text-[24px] text-[#6c614e]">{content.signature}</p>
          </div>
        </ReadingPaper>
      ),
    },
    {
      id: "wishes",
      title: chapterTitles.wishes,
      render: () => (
        <div className="grid gap-3 sm:grid-cols-2">
          {content.wishes.map((wish, index) => (
            <button
              aria-expanded={Boolean(wishesOpen[index])}
              className="group min-h-36 border border-[rgba(226,207,157,.22)] bg-[rgba(240,233,216,.035)] p-5 text-left transition-colors hover:bg-[rgba(240,233,216,.08)]"
              key={`${wish.title}-${index}`}
              onClick={() => setWishesOpen((current) => ({ ...current, [index]: !current[index] }))}
              type="button"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(226,207,157,.42)] text-[var(--gold-light)] transition-transform group-hover:scale-105"><Star aria-hidden="true" fill={wishesOpen[index] ? "currentColor" : "none"} size={15} strokeWidth={1.3} /></span>
                <span className="font-[var(--font-display)] text-lg leading-6 text-[var(--gold-light)]">{wish.title}</span>
              </span>
              <AnimatePresence initial={false}>
                {wishesOpen[index] && (
                  <motion.span animate={{ opacity: 1, height: "auto" }} className="mt-4 block overflow-hidden text-sm leading-6 text-[rgba(240,233,216,.82)]" exit={{ opacity: 0, height: 0 }} initial={reduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}>
                    {wish.message}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          ))}
          {!content.wishes.length && <ReadingPaper className="col-span-full px-7 py-9 text-center sm:px-12"><p className="handwriting text-3xl">May the year ahead be kind to you.</p></ReadingPaper>}
        </div>
      ),
    },
    {
      id: "closing",
      title: chapterTitles.closing,
      render: () => (
        <div className="relative py-4 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[rgba(226,207,157,.42)] text-[var(--gold-light)]"><Sparkles size={21} strokeWidth={1.2} /></div>
          <p className="mt-6 font-[var(--font-display)] text-4xl leading-tight text-[var(--gold-light)] sm:text-5xl">Merry Christmas, {content.nickname || content.recipientName || "you"}.</p>
          <p className="mx-auto mt-7 max-w-xl whitespace-pre-line font-[var(--font-display)] text-[18px] leading-[1.8] text-[rgba(240,233,216,.86)]">{content.closing}</p>
          <p className="handwriting mt-9 text-[32px] leading-none text-[var(--gold-light)]">{content.signature}</p>
        </div>
      ),
    },
  ] : [];

  const activeSection = currentChapter ? chapters.find((chapter) => chapter.id === currentChapter) : undefined;
  const previous = () => setStep((current) => Math.max(0, current - 1));
  const next = () => setStep((current) => Math.min(enabledChapters.length - 1, current + 1));
  const openLetter = () => {
    if (opening) return;
    setOpening(true);
    window.setTimeout(() => setStep(0), reduceMotion ? 30 : 520);
  };

  if (loading) {
    return <ReaderFrame><div className="flex min-h-[65vh] items-center justify-center"><p className="handwriting animate-pulse text-3xl text-[var(--gold-light)]">A little letter is finding its way…</p></div></ReaderFrame>;
  }

  if (error || !result) {
    return (
      <ReaderFrame theme={content?.theme}>
        <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
          <p className="handwriting text-4xl text-[var(--gold-light)]">This little letter can’t be found.</p>
          <p className="mt-4 max-w-sm text-sm leading-6 text-[rgba(240,233,216,.62)]">{error || "The link may have expired or been replaced by a new one."}</p>
          <Link className="quiet-link mt-7 text-sm underline" href="/">Go back</Link>
        </div>
      </ReaderFrame>
    );
  }

  if (result.state === "scheduled") {
    const remaining = remainingParts(result.scheduledAt, now);
    const available = new Intl.DateTimeFormat(undefined, {
      timeZone: result.timezone,
      dateStyle: "long",
      timeStyle: "short",
    }).format(new Date(result.scheduledAt));
    return (
      <ReaderFrame theme={content?.theme}>
        <div className="relative flex min-h-[90vh] flex-col items-center justify-center px-6 py-20 text-center">
          <div className="absolute top-[15%] h-56 w-56 rounded-full bg-[rgba(196,166,106,.07)] blur-3xl" />
          <span className="relative flex h-16 w-16 items-center justify-center rounded-full border border-[rgba(226,207,157,.4)] text-[var(--gold-light)]"><Clock3 size={22} strokeWidth={1.2} /></span>
          <p className="handwriting mt-7 text-[27px] text-[var(--gold-light)]">Something special is waiting for you, {result.recipientName}.</p>
          <h1 className="mt-3 max-w-xl font-[var(--font-display)] text-[clamp(2.4rem,6vw,4.6rem)] leading-[1.08]">Some gifts are worth waiting for.</h1>
          <p className="mt-5 text-sm text-[rgba(240,233,216,.55)]">A letter will be here for you on {available} ({result.timezone}).</p>
          <div aria-label={`${remaining.days} days, ${remaining.hours} hours, ${remaining.minutes} minutes until the letter is ready`} className="mt-9 flex gap-2 sm:gap-4">
            {Object.entries({ days: remaining.days, hours: remaining.hours, minutes: remaining.minutes, seconds: remaining.seconds }).map(([label, number]) => (
              <div className="min-w-[67px] border border-[rgba(226,207,157,.18)] bg-[rgba(240,233,216,.035)] px-2 py-3 sm:min-w-[82px] sm:px-4" key={label}>
                <span className="font-[var(--font-display)] text-2xl text-[var(--gold-light)]">{String(number).padStart(2, "0")}</span>
                <span className="mt-1 block text-[9px] text-[rgba(240,233,216,.48)]">{label}</span>
              </div>
            ))}
          </div>
          <p className="handwriting mt-10 text-[24px] text-[rgba(226,207,157,.72)]">I’ll be right here.</p>
        </div>
      </ReaderFrame>
    );
  }

  if (!content) {
    return <ReaderFrame><div className="flex min-h-[70vh] items-center justify-center px-6 text-center"><p className="handwriting text-3xl text-[var(--gold-light)]">This letter isn’t ready just yet.</p></div></ReaderFrame>;
  }

  if (step < 0) {
    return (
      <ReaderFrame theme={content?.theme}>
        <motion.section animate={opening ? { opacity: 0, scale: reduceMotion ? 1 : 0.97, y: reduceMotion ? 0 : -5 } : { opacity: 1, scale: 1, y: 0 }} className="relative flex min-h-[90vh] flex-col items-center justify-center px-5 py-20 text-center" transition={{ duration: reduceMotion ? 0.02 : 0.42 }}>
          <p className="mb-10 max-w-xl whitespace-pre-line font-[var(--font-display)] text-[18px] leading-8 text-[rgba(240,233,216,.82)] sm:text-[20px]">{content?.openingMessage}</p>
          <div className="relative w-full max-w-[410px] rotate-[-1deg] border border-[rgba(226,207,157,.36)] bg-[#d8caa9] p-2.5 shadow-[0_35px_80px_rgba(2,9,6,.45)]">
            <div className="paper-grain relative flex min-h-[300px] flex-col items-center justify-center overflow-hidden bg-[linear-gradient(145deg,#eee4ce,#d9c9a8)] px-6 text-center sm:min-h-[355px]">
              <span className="font-[var(--font-display)] text-[10px] tracking-[.15em] text-[#70644e]">A LETTER, MADE JUST FOR YOU</span>
              <p className="handwriting mt-6 text-[clamp(3.1rem,9vw,5rem)] leading-none text-[#34382e]">Dear {content?.recipientName || "you"},</p>
              {content?.nickname && <p className="mt-3 font-[var(--font-display)] text-xs italic text-[#75664b]">who I know as {content.nickname}</p>}
              <div className="mt-7 h-px w-12 bg-[#9f8c66]" />
              <motion.button animate={opening ? { scale: 1.45, rotate: 18, opacity: 0 } : { scale: 1, rotate: 0, opacity: 1 }} className="seal mt-7 flex h-[50px] w-[50px] items-center justify-center rounded-full border border-[#ac6256]/45 text-[#ead6a4] transition-transform hover:scale-105 active:scale-95" onClick={openLetter} type="button" aria-label="Break the wax seal and open your letter" disabled={opening} transition={{ duration: reduceMotion ? 0.02 : 0.28 }}>
                <span className="font-[var(--font-display)] text-xl italic">d</span>
              </motion.button>
              <p className="handwriting mt-3 text-[21px] text-[#766445]">with love, always</p>
            </div>
          </div>
          <button className="mt-9 min-h-11 border-b border-[rgba(226,207,157,.55)] px-2 font-[var(--font-display)] text-sm tracking-wide text-[var(--gold-light)] transition-colors hover:text-white disabled:opacity-0" onClick={openLetter} type="button" disabled={opening}>This is for you.</button>
          <p className="mt-5 text-[10px] tracking-wide text-[rgba(240,233,216,.36)]">Take your time. This little letter isn’t going anywhere.</p>
        </motion.section>
      </ReaderFrame>
    );
  }

  return (
    <ReaderFrame theme={content?.theme}>
      <main className="relative mx-auto min-h-[85vh] w-full max-w-4xl px-5 pb-20 pt-10 sm:px-9 sm:pt-14">
        <div className="mb-7 flex items-center justify-between gap-4">
          <Link className="font-[var(--font-display)] text-lg text-[var(--paper-light)]" href="/">dear you<span className="text-[var(--gold)]">.</span></Link>
          <p className="text-right text-[10px] tracking-[.15em] text-[rgba(240,233,216,.47)]">A LITTLE PIECE OF 2026</p>
        </div>
        <div aria-label="Letter chapters" className="mb-7 flex gap-1.5">
          {enabledChapters.map((chapter, index) => <span aria-current={index === step ? "step" : undefined} className={`h-[2px] flex-1 transition-colors ${index <= step ? "bg-[var(--gold)]" : "bg-[rgba(240,233,216,.18)]"}`} key={chapter} />)}
        </div>
        <AnimatePresence mode="wait">
          <motion.section
            animate={{ opacity: 1, y: 0 }}
            className="min-h-[55vh]"
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            key={currentChapter}
            transition={{ duration: reduceMotion ? 0.01 : 0.32 }}
          >
            <p className="handwriting mb-3 text-[24px] text-[var(--gold-light)]">{step === 0 ? `For ${recipient}, with love` : "A little piece of our year"}</p>
            <h1 className="mb-7 font-[var(--font-display)] text-[clamp(2.1rem,5vw,3.3rem)] leading-tight tracking-[-.025em]">{activeSection?.title}</h1>
            {activeSection?.render()}
          </motion.section>
        </AnimatePresence>

        {content.secretMessage && (
          <div className="mt-4 flex flex-col items-center">
            <button
              aria-expanded={secretOpen}
              aria-label={secretOpen ? "Close your little surprise" : "Find your little Christmas surprise"}
              className="flex h-11 w-11 items-center justify-center rounded-full text-[rgba(226,207,157,.55)] transition-colors hover:bg-[rgba(226,207,157,.08)] hover:text-[var(--gold-light)]"
              onClick={() => setSecretOpen((value) => !value)}
              title={content.secretLabel || "A small star, just for you"}
              type="button"
            >
              <Star aria-hidden="true" fill={secretOpen ? "currentColor" : "none"} size={15} strokeWidth={1.4} />
            </button>
            <AnimatePresence>
              {secretOpen && <motion.p animate={{ opacity: 1, y: 0 }} className="mt-2 max-w-md text-center font-[var(--font-display)] text-lg italic leading-7 text-[var(--gold-light)]" exit={{ opacity: 0, y: -6 }} initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}>{content.secretMessage}</motion.p>}
            </AnimatePresence>
          </div>
        )}

        <div className="mt-9 flex items-center justify-between gap-3 border-t border-[rgba(240,233,216,.14)] pt-5">
          <button className="inline-flex min-h-11 items-center gap-2 rounded-sm px-2 text-sm text-[rgba(240,233,216,.64)] transition-colors hover:text-white disabled:invisible" disabled={step === 0} onClick={previous} type="button"><ArrowLeft size={15} />Back</button>
          <span className="text-[10px] text-[rgba(240,233,216,.4)]">{step + 1} of {enabledChapters.length}</span>
          {step < enabledChapters.length - 1
            ? <button className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-[rgba(226,207,157,.42)] px-4 text-sm text-[var(--gold-light)] transition-colors hover:bg-[rgba(226,207,157,.1)]" onClick={next} type="button">When you’re ready<ArrowRight size={14} /></button>
            : <span className="handwriting text-xl text-[var(--gold-light)]">keep this little piece.</span>}
        </div>

        {step === enabledChapters.length - 1 && token && (
          <section className="mx-auto mt-16 max-w-xl border-t border-[rgba(240,233,216,.13)] pt-9">
            <h2 className="font-[var(--font-display)] text-2xl">Is there anything you’d like to tell me, too?</h2>
            <p className="mt-2 text-sm leading-6 text-[rgba(240,233,216,.55)]">Only if you want to. Your note will stay private, just between us.</p>
            {replyState === "sent" ? (
              <p className="mt-5 flex items-center gap-2 text-sm text-[var(--gold-light)]" role="status"><Check size={16} />Your note made it safely to me. Thank you.</p>
            ) : (
              <form className="mt-5 space-y-3" onSubmit={sendReply}>
                <label className="block text-xs text-[rgba(240,233,216,.62)]">Your note<textarea className="admin-input mt-2 min-h-32 resize-y font-[var(--font-hand)] text-xl leading-7" maxLength={4000} onChange={(event) => setReply(event.target.value)} placeholder="Write as much or as little as you like…" value={reply} /></label>
                <label className="block max-w-xs text-xs text-[rgba(240,233,216,.62)]">Your name, if you’d like<input className="admin-input mt-2" maxLength={80} onChange={(event) => setSenderName(event.target.value)} placeholder="You can leave this blank" value={senderName} /></label>
                {replyError && <p className="text-sm text-[#edb5aa]" role="alert">{replyError}</p>}
                <button className="inline-flex min-h-11 items-center gap-2 border border-[rgba(226,207,157,.42)] px-4 text-sm text-[var(--gold-light)] hover:bg-[rgba(226,207,157,.1)] disabled:opacity-45" disabled={!reply.trim() || replyState === "sending"} type="submit"><Send size={14} />{replyState === "sending" ? "Sending gently…" : "Send a private note"}</button>
              </form>
            )}
          </section>
        )}
        <footer className="mt-16 border-t border-[rgba(240,233,216,.09)] pt-5 text-center text-xs text-[rgba(240,233,216,.42)]">Made with love, for the people who made my year.</footer>
      </main>
    </ReaderFrame>
  );
}

function ReaderFrame({ children, theme }: { children: React.ReactNode; theme?: ExperienceContent["theme"] }) {
  const style: CSSProperties = theme
    ? { "--pine": theme.pine, "--wine": theme.wine, "--gold": theme.gold, "--gold-light": theme.gold, "--paper": theme.paper } as CSSProperties
    : {};
  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--pine)] text-[var(--paper-light)]" style={style}>
      <Snowfall />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
