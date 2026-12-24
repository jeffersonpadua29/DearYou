"use client";

import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import {
  Archive, ArrowDown, ArrowUp, Check, Copy, ExternalLink, Eye,
  Feather, ImagePlus, LogOut, Music2, Plus, RotateCw, Send,
  Trash2, X,
} from "lucide-react";
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_CONTENT, type Appreciation, type ExperienceContent, type ExperienceRecord, type Memory, type Wish } from "@/lib/types";

const buttonClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border border-[rgba(226,207,157,.36)] px-4 py-2 text-sm text-[var(--paper-light)] transition-colors hover:bg-[rgba(226,207,157,.1)] disabled:cursor-not-allowed disabled:opacity-45";
const solidButtonClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-sm bg-[var(--gold-light)] px-4 py-2 text-sm font-medium text-[var(--pine)] transition-colors hover:bg-[#f1dfb2] disabled:cursor-not-allowed disabled:opacity-45";
const chapterNames: Record<string, string> = {
  introduction: "Before anything else",
  memories: "Our little memories",
  appreciations: "Things I don't say enough",
  letter: "My letter to you",
  wishes: "For your 2027",
  closing: "One last thing",
};
const timezoneOptions = ["Asia/Manila", "America/Los_Angeles", "America/New_York", "Europe/London", "Europe/Paris", "Asia/Tokyo", "Australia/Sydney"];

function toLocalDateTime(value: string | null, timeZone: string) {
  if (!value) return "";
  const date = new Date(value);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

function localDateTimeToIso(value: string, timeZone: string) {
  if (!value) return null;
  const [datePart, timePart] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const desired = Date.UTC(year, month - 1, day, hour, minute);
  let guess = desired;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(guess));
    const read = (type: string) => Number(parts.find((entry) => entry.type === type)?.value ?? 0);
    guess += desired - Date.UTC(read("year"), read("month") - 1, read("day"), read("hour"), read("minute"));
  }
  return new Date(guess).toISOString();
}

function parseCardLines(value: string): Appreciation[] {
  return value.split("\n").filter((line) => line.trim()).map((line) => {
    const [title, ...message] = line.split("|");
    return { title: title.trim(), message: message.join("|").trim() };
  });
}

function serializeCards(cards: { title: string; message: string }[]) {
  return cards.map((card) => `${card.title}${card.message ? ` | ${card.message}` : ""}`).join("\n");
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export function AdminConsole() {
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [experiences, setExperiences] = useState<ExperienceRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [content, setContent] = useState<ExperienceContent>(DEFAULT_CONTENT);
  const [status, setStatus] = useState<ExperienceRecord["status"]>("draft");
  const [scheduledAt, setScheduledAt] = useState("");
  const [timezone, setTimezone] = useState("Asia/Manila");
  const [shareUrls, setShareUrls] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [busy, setBusy] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showReplies, setShowReplies] = useState(false);
  const uploadRef = useRef<HTMLInputElement>(null);

  const active = experiences.find((item) => item.id === activeId) ?? null;
  const visibleExperiences = useMemo(
    () => experiences.filter((item) => showArchived || item.status !== "archived"),
    [experiences, showArchived],
  );

  const loadExperiences = useCallback(async () => {
    setMessage("");
    const response = await fetch("/api/admin/experiences", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "Letters could not be loaded.");
    setExperiences(result.experiences as ExperienceRecord[]);
    setSignedIn(true);
  }, []);

  const updateContent = (update: Partial<ExperienceContent>) => {
    setContent((current) => ({ ...current, ...update }));
    setSaveState("saving");
  };

  useEffect(() => {
    if (!signedIn || !activeId) return;
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/admin/experiences/${activeId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content,
            status,
            scheduledAt: localDateTimeToIso(scheduledAt, timezone),
            timezone,
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Changes could not be saved.");
        setExperiences((current) => current.map((item) => item.id === activeId
          ? { ...item, recipient_name: content.recipientName, content, status, scheduled_at: localDateTimeToIso(scheduledAt, timezone), timezone }
          : item));
        setSaveState("saved");
        setMessage("");
      } catch (error) {
        setSaveState("error");
        setMessage(error instanceof Error ? error.message : "Changes could not be saved.");
      }
    }, 850);
    return () => window.clearTimeout(timer);
  }, [activeId, content, scheduledAt, signedIn, status, timezone]);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Sign in failed.");
      setPassword("");
      await loadExperiences();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sign in failed.");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    try {
      const response = await fetch("/api/admin/auth", { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "You could not be signed out.");
      setSignedIn(false);
      setExperiences([]);
      setActiveId(null);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "You could not be signed out.");
    }
  };

  const selectExperience = (experience: ExperienceRecord) => {
    setActiveId(experience.id);
    setContent({ ...DEFAULT_CONTENT, ...experience.content });
    setStatus(experience.status);
    setTimezone(experience.timezone || "Asia/Manila");
    setScheduledAt(toLocalDateTime(experience.scheduled_at, experience.timezone || "Asia/Manila"));
    setMessage("");
  };

  const createExperience = async (duplicateId?: string) => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/experiences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(duplicateId ? { duplicateId } : {}),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "A new letter could not be created.");
      const experience = result.experience as ExperienceRecord;
      setExperiences((current) => [experience, ...current]);
      setShareUrls((current) => ({ ...current, [experience.id]: result.shareUrl }));
      selectExperience(experience);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "A new letter could not be created.");
    } finally {
      setBusy(false);
    }
  };

  const changeShareLink = async (action: "create" | "revoke") => {
    if (!active) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/experiences/${active.id}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "The recipient link could not be changed.");
      setShareUrls((current) => {
        const next = { ...current };
        if (result.shareUrl) next[active.id] = result.shareUrl;
        else delete next[active.id];
        return next;
      });
      setExperiences((current) => current.map((item) => item.id === active.id
        ? { ...item, share_token_hash: result.shareUrl ? "generated" : null }
        : item));
      setMessage(action === "revoke" ? "The old link no longer works." : "A new private link is ready.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The recipient link could not be changed.");
    } finally {
      setBusy(false);
    }
  };

  const copyShareLink = async () => {
    if (!active || !shareUrls[active.id]) return;
    try {
      await navigator.clipboard.writeText(shareUrls[active.id]);
      setMessage("The private link is copied and ready to share.");
    } catch {
      setMessage("Copying isn’t available here. Select the link and copy it instead.");
    }
  };

  const deleteExperience = async () => {
    if (!active || !window.confirm(`Permanently delete the letter for ${active.recipient_name || "this recipient"}?`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/experiences/${active.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "The letter could not be deleted.");
      setExperiences((current) => current.filter((item) => item.id !== active.id));
      setActiveId(null);
      setMessage("The letter was deleted.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The letter could not be deleted.");
    } finally {
      setBusy(false);
    }
  };

  const uploadFile = async (file: File, kind: "memory" | "letter" | "music", memoryIndex?: number) => {
    if (!active) return;
    setBusy(true);
    setMessage("");
    const form = new FormData();
    form.set("file", file);
    form.set("experienceId", active.id);
    try {
      const response = await fetch("/api/admin/media", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Upload failed.");
      if (kind === "memory" && memoryIndex !== undefined) {
        const memories = [...content.memories];
        memories[memoryIndex] = { ...memories[memoryIndex], imagePath: result.path, imageUrl: result.url };
        updateContent({ memories });
      } else if (kind === "letter") updateContent({ letterImagePath: result.path, letterImageUrl: result.url });
      else updateContent({ musicPath: result.path, musicUrl: result.url });
      setMessage("Uploaded. Your changes are saving.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const openFilePicker = (kind: "memory" | "letter" | "music", memoryIndex?: number) => {
    const input = uploadRef.current;
    if (!input) return;
    input.accept = kind === "music" ? "audio/*" : "image/*";
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) void uploadFile(file, kind, memoryIndex);
      input.value = "";
    };
    input.click();
  };

  const updateMemory = (index: number, patch: Partial<Memory>) => {
    const memories = [...content.memories];
    memories[index] = { ...memories[index], ...patch };
    updateContent({ memories });
  };

  const moveChapter = (index: number, direction: -1 | 1) => {
    const chapterOrder = [...content.chapterOrder];
    const next = index + direction;
    if (next < 0 || next >= chapterOrder.length) return;
    [chapterOrder[index], chapterOrder[next]] = [chapterOrder[next], chapterOrder[index]];
    updateContent({ chapterOrder });
  };

  const activeReplies = active?.replies ?? [];

  return (
    <div id="private-desk" className="relative scroll-mt-12">
      {!signedIn ? (
        <div className="mx-auto max-w-[500px] border border-[rgba(226,207,157,.2)] bg-[rgba(7,15,11,.42)] px-6 py-7 shadow-[0_20px_70px_rgba(0,0,0,.2)] sm:px-9 sm:py-9">
          <div className="flex items-center gap-3 text-[var(--gold-light)]">
            <Feather size={17} strokeWidth={1.4} />
            <p className="text-[11px] tracking-[.18em]">YOUR PRIVATE DESK</p>
          </div>
          <h2 className="mt-4 font-[var(--font-display)] text-3xl text-[var(--paper-light)]">The letters are yours.</h2>
          <p className="mt-2 text-sm leading-6 text-[rgba(240,233,216,.62)]">Sign in to make a letter, gather the year, and send a little piece of it to someone you love.</p>
          <form className="mt-7 space-y-4" onSubmit={signIn}>
            <label className="block text-xs text-[rgba(240,233,216,.72)]">
              Email
              <input autoComplete="email" className="admin-input mt-2" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
            </label>
            <label className="block text-xs text-[rgba(240,233,216,.72)]">
              Password
              <input autoComplete="current-password" className="admin-input mt-2" onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
            </label>
            {message && <p aria-live="polite" className="text-sm leading-6 text-[#edb5aa]">{message}</p>}
            <button className={`${solidButtonClass} w-full`} disabled={busy} type="submit">{busy ? "Opening your desk…" : "Open my desk"}</button>
          </form>
          <p className="mt-5 text-center text-[11px] leading-5 text-[rgba(240,233,216,.42)]">Only the address set up for this project can sign in.</p>
        </div>
      ) : (
        <div className="border border-[rgba(226,207,157,.2)] bg-[rgba(7,15,11,.44)]">
          <div className="flex flex-col justify-between gap-5 border-b border-[rgba(240,233,216,.11)] px-5 py-5 sm:flex-row sm:items-center sm:px-7">
            <div>
              <div className="flex items-center gap-3 text-[var(--gold-light)]"><Feather size={16} /><p className="text-[11px] tracking-[.17em]">YOUR PRIVATE DESK</p></div>
              <h2 className="mt-2 font-[var(--font-display)] text-3xl">The letters you’re keeping.</h2>
              <p className="mt-1 text-xs text-[rgba(240,233,216,.5)]">Drafts stay private. Each shared link opens only its own letter.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className={buttonClass} onClick={() => setShowArchived((value) => !value)} type="button"><Archive size={15} />{showArchived ? "Hide keepsakes" : "View keepsakes"}</button>
              <button className={buttonClass} onClick={() => void signOut()} type="button"><LogOut size={15} />Sign out</button>
              <button className={solidButtonClass} disabled={busy} onClick={() => void createExperience()} type="button"><Plus size={16} />New letter</button>
            </div>
          </div>
          <div className="grid min-h-[550px] lg:grid-cols-[270px_minmax(0,1fr)]">
            <aside className="border-b border-[rgba(240,233,216,.11)] p-4 lg:border-b-0 lg:border-r">
              <p className="px-2 py-2 text-[10px] tracking-[.16em] text-[rgba(240,233,216,.45)]">LETTERS · {visibleExperiences.length}</p>
              <div className="space-y-1">
                {visibleExperiences.map((item) => (
                  <button
                    className={`w-full rounded-sm border px-3 py-3 text-left transition-colors ${activeId === item.id ? "border-[rgba(196,166,106,.43)] bg-[rgba(196,166,106,.1)]" : "border-transparent hover:bg-[rgba(240,233,216,.05)]"}`}
                    key={item.id}
                    onClick={() => selectExperience(item)}
                    type="button"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate font-[var(--font-display)] text-lg">{item.recipient_name || "A new letter"}</span>
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.status === "published" ? "bg-[#a9c49b]" : item.status === "archived" ? "bg-[var(--gold)]" : "bg-[rgba(240,233,216,.35)]"}`} />
                    </span>
                    <span className="mt-1 flex justify-between text-[10px] text-[rgba(240,233,216,.48)]">
                      <span>{item.status === "published" ? (item.opened_at ? "Opened" : "Sent") : item.status === "archived" ? "Keepsake" : "Draft"}</span>
                      <span>{formatDate(item.created_at)}</span>
                    </span>
                    {item.replies?.length ? <span className="mt-2 inline-flex items-center gap-1 text-[10px] text-[var(--gold-light)]"><Send size={10} />{item.replies.length} private {item.replies.length === 1 ? "reply" : "replies"}</span> : null}
                  </button>
                ))}
                {!visibleExperiences.length && <p className="px-2 py-4 text-xs leading-5 text-[rgba(240,233,216,.5)]">No letters here yet. Make the first one when you’re ready.</p>}
              </div>
            </aside>
            <section className="min-w-0 p-5 sm:p-7">
              {!active ? (
                <div className="flex min-h-[450px] flex-col items-center justify-center text-center">
                  <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[rgba(196,166,106,.35)] text-[var(--gold-light)]"><Feather size={21} strokeWidth={1.3} /></span>
                  <h3 className="font-[var(--font-display)] text-2xl">A quiet place to begin.</h3>
                  <p className="mt-2 max-w-xs text-sm leading-6 text-[rgba(240,233,216,.55)]">Choose a letter on the left, or make a new one for someone who made your year.</p>
                </div>
              ) : (
                <div className="space-y-8">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-[10px] tracking-[.16em] text-[var(--gold-light)]">LETTER DETAILS</p>
                      <h3 className="mt-2 font-[var(--font-display)] text-[28px]">{content.recipientName || "Someone dear"}</h3>
                    </div>
                    <div className="flex min-h-8 items-center gap-2 text-xs text-[rgba(240,233,216,.55)]" aria-live="polite">
                      {saveState === "saved" ? <Check size={14} className="text-[#b8c5a6]" /> : saveState === "saving" ? <RotateCw size={14} className="animate-spin" /> : <X size={14} className="text-[#edb5aa]" />}
                      {saveState === "saved" ? "All changes saved" : saveState === "saving" ? "Saving quietly…" : "Not saved"}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-xs text-[rgba(240,233,216,.72)]">Recipient’s name<input className="admin-input mt-2" maxLength={80} onChange={(event) => updateContent({ recipientName: event.target.value })} placeholder="Their name" value={content.recipientName} /></label>
                    <label className="text-xs text-[rgba(240,233,216,.72)]">What you call them<input className="admin-input mt-2" maxLength={80} onChange={(event) => updateContent({ nickname: event.target.value })} placeholder="A nickname, if you have one" value={content.nickname} /></label>
                  </div>

                  <label className="block text-xs text-[rgba(240,233,216,.72)]">The words on the envelope
                    <textarea className="admin-input mt-2 min-h-24 resize-y" maxLength={3000} onChange={(event) => updateContent({ openingMessage: event.target.value })} value={content.openingMessage} />
                  </label>
                  <label className="block text-xs text-[rgba(240,233,216,.72)]">A few words before the letter
                    <textarea className="admin-input mt-2 min-h-24 resize-y" maxLength={5000} onChange={(event) => updateContent({ introduction: event.target.value })} value={content.introduction} />
                  </label>

                  <div className="border-t border-[rgba(240,233,216,.12)] pt-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div><h4 className="font-[var(--font-display)] text-xl">Our little memories</h4><p className="mt-1 text-xs text-[rgba(240,233,216,.5)]">One moment at a time; the small things are enough.</p></div>
                      <button className={buttonClass} onClick={() => updateContent({ memories: [...content.memories, { caption: "", detail: "" }] })} type="button"><Plus size={14} />Add a memory</button>
                    </div>
                    <label className="mt-4 block text-xs text-[rgba(240,233,216,.72)]">A note above the photographs
                      <textarea className="admin-input mt-2 min-h-16 resize-y" maxLength={2000} onChange={(event) => updateContent({ memoriesNote: event.target.value })} value={content.memoriesNote} />
                    </label>
                    <div className="mt-4 space-y-4">
                      {content.memories.map((memory, index) => (
                        <div className="grid gap-3 border border-[rgba(240,233,216,.12)] p-3 sm:grid-cols-[1fr_auto]" key={index}>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <input aria-label={`Memory ${index + 1} caption`} className="admin-input" onChange={(event) => updateMemory(index, { caption: event.target.value })} placeholder="A little moment…" value={memory.caption} />
                            <input aria-label={`Memory ${index + 1} date`} className="admin-input" onChange={(event) => updateMemory(index, { date: event.target.value })} placeholder="When it was" value={memory.date ?? ""} />
                            <textarea aria-label={`Memory ${index + 1} story`} className="admin-input min-h-16 resize-y sm:col-span-2" onChange={(event) => updateMemory(index, { detail: event.target.value })} placeholder="What you remember about it" value={memory.detail ?? ""} />
                            {memory.imageUrl && <Image alt={memory.caption || "Memory photograph"} className="h-24 w-24 object-cover" height={96} src={memory.imageUrl} unoptimized width={96} />}
                          </div>
                          <div className="flex gap-2 sm:flex-col">
                            <button aria-label={`Add photo to memory ${index + 1}`} className={buttonClass} onClick={() => openFilePicker("memory", index)} type="button"><ImagePlus size={15} /></button>
                            <button aria-label={`Remove memory ${index + 1}`} className={buttonClass} onClick={() => updateContent({ memories: content.memories.filter((_, itemIndex) => itemIndex !== index) })} type="button"><Trash2 size={15} /></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-5 border-t border-[rgba(240,233,216,.12)] pt-6 lg:grid-cols-2">
                    <label className="block text-xs text-[rgba(240,233,216,.72)]">Things you don’t say enough
                      <span className="mt-1 block text-[10px] text-[rgba(240,233,216,.43)]">One card per line: title | what you want to tell them</span>
                      <textarea className="admin-input mt-2 min-h-32 resize-y" maxLength={30000} onChange={(event) => updateContent({ appreciations: parseCardLines(event.target.value) })} placeholder={"Something I admire about you | How you show up for people\nWhat you’ve taught me | The way you make room for a different point of view"} value={serializeCards(content.appreciations)} />
                    </label>
                    <label className="block text-xs text-[rgba(240,233,216,.72)]">Wishes for their 2027
                      <span className="mt-1 block text-[10px] text-[rgba(240,233,216,.43)]">One wish per line: title | your personal wish</span>
                      <textarea className="admin-input mt-2 min-h-32 resize-y" maxLength={30000} onChange={(event) => updateContent({ wishes: parseCardLines(event.target.value) as Wish[] })} placeholder={"A little more room to dream | I hope the idea you keep circling gets a real beginning.\nGood people nearby | May you keep finding the kind of company that feels like exhaling."} value={serializeCards(content.wishes)} />
                    </label>
                  </div>

                  <div className="border-t border-[rgba(240,233,216,.12)] pt-6">
                    <h4 className="font-[var(--font-display)] text-xl">My letter to you</h4>
                    <p className="mt-1 text-xs text-[rgba(240,233,216,.5)]">Paragraphs, **bold**, *italic*, and links are supported.</p>
                    <textarea className="admin-input mt-3 min-h-52 resize-y font-[var(--font-display)] text-base leading-7" maxLength={30000} onChange={(event) => updateContent({ letter: event.target.value })} placeholder={`Dear ${content.nickname || content.recipientName || "you"},\n\nI keep thinking about…`} value={content.letter} />
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <button className={buttonClass} onClick={() => openFilePicker("letter")} type="button"><ImagePlus size={14} />{content.letterImagePath ? "Replace letter photo" : "Add a photo to the letter"}</button>
                      {content.letterImagePath && <button className="text-xs text-[rgba(240,233,216,.54)] underline underline-offset-4" onClick={() => updateContent({ letterImagePath: "", letterImageUrl: undefined })} type="button">Remove photo</button>}
                    </div>
                    {content.letterImageUrl && <Image alt="Photograph inside the letter" className="mt-3 max-h-52 max-w-full object-cover" height={208} src={content.letterImageUrl} unoptimized width={420} />}
                    <label className="mt-4 block max-w-xs text-xs text-[rgba(240,233,216,.72)]">Your sign-off<input className="admin-input mt-2" maxLength={160} onChange={(event) => updateContent({ signature: event.target.value })} value={content.signature} /></label>
                  </div>

                  <div className="grid gap-5 border-t border-[rgba(240,233,216,.12)] pt-6 lg:grid-cols-2">
                    <div>
                      <h4 className="font-[var(--font-display)] text-xl">A song that feels like them</h4>
                      <label className="mt-3 block text-xs text-[rgba(240,233,216,.72)]">Spotify track or episode link
                        <input className="admin-input mt-2" maxLength={400} onChange={(event) => updateContent({ spotifyUrl: event.target.value })} placeholder="https://open.spotify.com/track/…" value={content.spotifyUrl} />
                      </label>
                      <label className="mt-3 block text-xs text-[rgba(240,233,216,.72)]">The note beside it
                        <input className="admin-input mt-2" maxLength={400} onChange={(event) => updateContent({ spotifyNote: event.target.value })} placeholder="The song that always takes me back to…" value={content.spotifyNote} />
                      </label>
                      <button className={`${buttonClass} mt-3`} onClick={() => openFilePicker("music")} type="button"><Music2 size={14} />{content.musicPath ? "Replace an audio recording" : "Upload an audio recording"}</button>
                      <p className="mt-2 text-[10px] leading-5 text-[rgba(240,233,216,.45)]">The Spotify player and recording are always started by the recipient.</p>
                    </div>
                    <div>
                      <h4 className="font-[var(--font-display)] text-xl">One last thing</h4>
                      <label className="mt-3 block text-xs text-[rgba(240,233,216,.72)]">A private little surprise
                        <input className="admin-input mt-2" maxLength={120} onChange={(event) => updateContent({ secretLabel: event.target.value })} placeholder="A tiny star, an inside joke…" value={content.secretLabel} />
                      </label>
                      <textarea aria-label="Secret message" className="admin-input mt-3 min-h-20 resize-y" maxLength={2000} onChange={(event) => updateContent({ secretMessage: event.target.value })} placeholder="A note only they will find" value={content.secretMessage} />
                      <textarea aria-label="Closing message" className="admin-input mt-3 min-h-28 resize-y" maxLength={5000} onChange={(event) => updateContent({ closing: event.target.value })} placeholder="Your last words for them this year" value={content.closing} />
                    </div>
                  </div>

                  <div className="border-t border-[rgba(240,233,216,.12)] pt-6">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div><h4 className="font-[var(--font-display)] text-xl">A little chapter order</h4><p className="mt-1 text-xs text-[rgba(240,233,216,.5)]">Move chapters with the arrows; untick any that aren’t part of this letter.</p></div>
                    </div>
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {content.chapterOrder.map((chapter, index) => (
                        <div className="flex min-h-11 items-center gap-2 border border-[rgba(240,233,216,.12)] px-3 py-1.5" key={chapter}>
                          <input aria-label={`Include ${chapterNames[chapter]} chapter`} checked={content.chapters[chapter] !== false} className="h-4 w-4 accent-[#c4a66a]" onChange={(event) => updateContent({ chapters: { ...content.chapters, [chapter]: event.target.checked } })} type="checkbox" />
                          <span className="min-w-0 flex-1 truncate text-xs">{chapterNames[chapter] ?? chapter}</span>
                          <button aria-label={`Move ${chapterNames[chapter]} up`} className="rounded p-1.5 text-[rgba(240,233,216,.63)] hover:bg-white/10 disabled:opacity-25" disabled={index === 0} onClick={() => moveChapter(index, -1)} type="button"><ArrowUp size={13} /></button>
                          <button aria-label={`Move ${chapterNames[chapter]} down`} className="rounded p-1.5 text-[rgba(240,233,216,.63)] hover:bg-white/10 disabled:opacity-25" disabled={index === content.chapterOrder.length - 1} onClick={() => moveChapter(index, 1)} type="button"><ArrowDown size={13} /></button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-[rgba(240,233,216,.12)] pt-6">
                    <h4 className="font-[var(--font-display)] text-xl">A shade that feels like them</h4>
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {(["pine", "wine", "gold", "paper"] as const).map((tone) => (
                        <label className="text-xs capitalize text-[rgba(240,233,216,.72)]" key={tone}>
                          {tone}
                          <span className="mt-2 flex min-h-11 items-center gap-2 border border-[rgba(240,233,216,.14)] px-2">
                            <input aria-label={`${tone} theme color`} className="h-7 w-8 cursor-pointer border-0 bg-transparent p-0" onChange={(event) => updateContent({ theme: { ...content.theme, [tone]: event.target.value } })} type="color" value={content.theme[tone]} />
                            <span className="text-[10px] text-[rgba(240,233,216,.57)]">{content.theme[tone]}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-4 border-t border-[rgba(240,233,216,.12)] pt-6 sm:grid-cols-[1fr_1.2fr]">
                    <label className="text-xs text-[rgba(240,233,216,.72)]">When it’s ready
                      <select className="admin-input mt-2" onChange={(event) => { setStatus(event.target.value as ExperienceRecord["status"]); setSaveState("saving"); }} value={status}>
                        <option value="draft">Keep as a draft</option>
                        <option value="published">Publish this letter</option>
                        <option value="archived">Archive as a keepsake</option>
                      </select>
                    </label>
                    <div>
                      <label className="block text-xs text-[rgba(240,233,216,.72)]">Deliver on this date and time (optional)
                        <input className="admin-input mt-2" onChange={(event) => { setScheduledAt(event.target.value); setSaveState("saving"); }} type="datetime-local" value={scheduledAt} />
                      </label>
                      <label className="mt-2 block text-xs text-[rgba(240,233,216,.72)]">Time zone
                        <input className="admin-input mt-2" list="time-zone-options" onChange={(event) => { setTimezone(event.target.value); setSaveState("saving"); }} placeholder="Asia/Manila" value={timezone} />
                        <datalist id="time-zone-options">{timezoneOptions.map((item) => <option key={item} value={item} />)}</datalist>
                      </label>
                    </div>
                  </div>

                  {active.share_token_hash && !shareUrls[active.id] && <p className="text-xs leading-5 text-[rgba(240,233,216,.53)]">A private link exists, but its original token is not stored. Create a fresh link here to copy it; that replaces the older link.</p>}
                  {shareUrls[active.id] && (
                    <div className="border border-[rgba(196,166,106,.3)] bg-[rgba(196,166,106,.06)] p-4">
                      <p className="text-xs text-[var(--gold-light)]">PRIVATE RECIPIENT LINK</p>
                      <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
                        <input aria-label="Recipient link" className="admin-input min-w-0 flex-1" readOnly value={shareUrls[active.id]} />
                        <button className={buttonClass} onClick={() => void copyShareLink()} type="button"><Copy size={14} />Copy link</button>
                        <a aria-label="Preview recipient link" className={buttonClass} href={shareUrls[active.id]} rel="noreferrer" target="_blank"><ExternalLink size={14} />Preview</a>
                      </div>
                    </div>
                  )}
                  {message && <p aria-live="polite" className="text-sm leading-6 text-[var(--gold-light)]">{message}</p>}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(240,233,216,.12)] pt-5">
                    <div className="flex flex-wrap gap-2">
                      <Link className={buttonClass} href={`/preview/${active.id}`} target="_blank"><Eye size={14} />Preview the letter</Link>
                      <button className={buttonClass} disabled={busy || saveState === "saving"} onClick={() => void changeShareLink("create")} type="button"><RotateCw size={14} />{active.share_token_hash ? "Create new link" : "Create recipient link"}</button>
                      {active.share_token_hash && <button className={buttonClass} disabled={busy} onClick={() => void changeShareLink("revoke")} type="button"><X size={14} />Revoke link</button>}
                      <button className={buttonClass} disabled={busy} onClick={() => void createExperience(active.id)} type="button"><Copy size={14} />Duplicate</button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activeReplies.length > 0 && <button className={buttonClass} onClick={() => setShowReplies((value) => !value)} type="button"><Eye size={14} />{showReplies ? "Hide replies" : `Read ${activeReplies.length} private ${activeReplies.length === 1 ? "reply" : "replies"}`}</button>}
                      <button className={buttonClass} disabled={busy} onClick={() => void deleteExperience()} type="button"><Trash2 size={14} />Delete</button>
                    </div>
                  </div>
                  <AnimatePresence>
                    {showReplies && activeReplies.length > 0 && (
                      <motion.div animate={{ opacity: 1, height: "auto" }} className="space-y-3 overflow-hidden" exit={{ opacity: 0, height: 0 }} initial={{ opacity: 0, height: 0 }}>
                        {activeReplies.map((reply) => (
                          <article className="border-l border-[var(--gold)] bg-[rgba(240,233,216,.04)] px-4 py-3" key={reply.id}>
                            <p className="handwriting text-xl text-[var(--gold-light)]">{reply.sender_name || "A little note back"}</p>
                            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[var(--paper-light)]">{reply.message}</p>
                            <p className="mt-2 text-[10px] text-[rgba(240,233,216,.42)]">{formatDate(reply.created_at)}</p>
                          </article>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
      <input className="hidden" ref={uploadRef} type="file" />
    </div>
  );
}
