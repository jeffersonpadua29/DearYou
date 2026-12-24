"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import {
  Archive,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Feather,
  LockKeyhole,
  LogOut,
  Plus,
  RefreshCw,
} from "lucide-react";
import { prepareContent } from "@/lib/chapters";
import { deliveryLabel } from "@/lib/delivery";
import type { ExperienceRecord } from "@/lib/types";
import { StudioEditor } from "./studio-editor";
import { Postmark } from "./stationery";

async function request(path: string, method = "GET", body?: unknown) {
  const response = await fetch(path, {
    method,
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Please try again.");
  return result;
}
const explain = (error: unknown) =>
  error instanceof Error ? error.message : "The studio could not complete that change.";

async function collection(): Promise<ExperienceRecord[] | null> {
  const response = await fetch("/api/admin/experiences", { cache: "no-store" });
  if (response.status === 401 || response.status === 403) return null;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "The letter collection is unavailable.");
  return result.experiences.map((item: ExperienceRecord) => ({
    ...item,
    content: prepareContent(item.content),
  }));
}

export function AdminConsole() {
  const [session, setSession] = useState<"checking" | "closed" | "open">("checking");
  const [records, setRecords] = useState<ExperienceRecord[]>([]);
  const [active, setActive] = useState<ExperienceRecord | null>(null);
  const [archived, setArchived] = useState(false);
  const [filter, setFilter] = useState("");
  const [links, setLinks] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [save, setSave] = useState<"saved" | "saving" | "error">("saved");
  const pending = useRef<ExperienceRecord | null>(null);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const applyCollection = useCallback((items: ExperienceRecord[] | null) => {
    setRecords(items || []);
    setSession(items ? "open" : "closed");
  }, []);
  const load = async () => {
    const items = await collection();
    applyCollection(items);
    return items;
  };
  useEffect(() => {
    let mounted = true;
    void collection()
      .then((items) => {
        if (mounted) applyCollection(items);
      })
      .catch((e) => {
        if (mounted) {
          setSession("closed");
          setNotice(explain(e));
        }
      });
    return () => {
      mounted = false;
    };
  }, [applyCollection]);
  const flush = useCallback((): Promise<boolean> => {
    clearTimeout(timer.current);
    if (inFlight.current) return inFlight.current;
    if (!pending.current) return Promise.resolve(true);
    async function write() {
      while (pending.current) {
        const item = pending.current;
        pending.current = null;
        try {
          await request(`/api/admin/experiences/${item.id}`, "PATCH", {
            content: item.content,
            status: item.status,
            scheduledAt: item.scheduled_at,
            timezone: item.timezone,
          });
          setRecords((items) =>
            items.map((r) =>
              r.id === item.id
                ? {
                    ...r,
                    content: item.content,
                    recipient_name: item.content.recipientName,
                    status: item.status,
                    scheduled_at: item.scheduled_at,
                    timezone: item.timezone,
                  }
                : r,
            ),
          );
        } catch (error) {
          pending.current ??= item;
          setSave("error");
          setNotice(explain(error));
          return false;
        }
      }
      setSave("saved");
      return true;
    }
    inFlight.current = write().finally(() => {
      inFlight.current = null;
    });
    return inFlight.current;
  }, []);
  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (pending.current || inFlight.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    }
    // A normal in-app navigation has the same save guarantee as switching recipients.
    function leaving(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
      if (
        (!pending.current && !inFlight.current) ||
        !link ||
        link.target === "_blank" ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      if (link.origin !== location.origin || link.href === location.href) return;
      event.preventDefault();
      event.stopPropagation();
      void flush().then((saved) => {
        if (saved) location.assign(link.href);
      });
    }
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", leaving, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", leaving, true);
      void flush();
    };
  }, [flush]);
  function edit(next: ExperienceRecord) {
    setActive(next);
    pending.current = next;
    setSave("saving");
    setNotice("");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 650);
  }
  async function act(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      if (await flush()) await action();
    } catch (error) {
      setNotice(explain(error));
    } finally {
      setBusy(false);
    }
  }
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await act(async () => {
      await request("/api/admin/auth", "POST", Object.fromEntries(form));
      await load();
    });
  }
  function select(item: ExperienceRecord) {
    setActive(item);
    setSave("saved");
    setNotice("");
  }
  function create(duplicateId?: string) {
    return act(async () => {
      const result = await request("/api/admin/experiences", "POST", duplicateId ? { duplicateId } : {});
      const item = { ...result.experience, content: prepareContent(result.experience.content) };
      setRecords((items) => [item, ...items]);
      setLinks((l) => ({ ...l, [item.id]: result.shareUrl }));
      setFilter("");
      select(item);
    });
  }
  function share(action: "create" | "revoke") {
    if (!active) return;
    if (
      active.share_token_hash &&
      !window.confirm(
        action === "revoke"
          ? "Revoke this recipient link? It will stop opening the letter."
          : "Replace the current link? Only the new link will open this letter.",
      )
    )
      return;
    void act(async () => {
      const result = await request(`/api/admin/experiences/${active.id}/share`, "POST", { action });
      setLinks((l) => ({ ...l, [active.id]: result.shareUrl || "" }));
      const change = { share_token_hash: result.shareUrl ? "active" : null };
      setActive((r) => r && { ...r, ...change });
      setRecords((items) => items.map((r) => (r.id === active.id ? { ...r, ...change } : r)));
      setNotice(
        action === "create" ? "Your private link is ready to copy." : "The recipient link has been revoked.",
      );
    });
  }
  function remove() {
    if (
      !active ||
      !window.confirm(
        `Permanently delete the letter for ${active.content.recipientName || "this recipient"} and its replies?`,
      )
    )
      return;
    void act(async () => {
      await request(`/api/admin/experiences/${active.id}`, "DELETE");
      setRecords((items) => items.filter((r) => r.id !== active.id));
      setActive(null);
      setNotice("Letter deleted.");
    });
  }
  const filtered = records.filter(
    (r) =>
      (archived || r.status !== "archived") && r.recipient_name.toLowerCase().includes(filter.toLowerCase()),
  );
  if (session === "checking")
    return (
      <div className="studio-loading" role="status">
        Opening the writing studio…
      </div>
    );
  if (session === "closed")
    return (
      <section className="studio-signin">
        <div className="signin-art">
          <Image src="/art/pen.webp" width={430} height={280} alt="" unoptimized loading="eager" />
          <p>Christmas, 2026</p>
        </div>
        <div>
          <p className="rubric">
            <LockKeyhole size={13} />
            Private desk
          </p>
          <h1>Writing studio</h1>
          <p className="studio-intro">Sign in to write, seal, and share your letters.</p>
          <form onSubmit={signIn}>
            <label>
              Email address
              <input type="email" name="email" autoComplete="username" required />
            </label>
            <label>
              Password
              <input type="password" name="password" autoComplete="current-password" required />
            </label>
            {notice && (
              <p role="alert" className="notice">
                {notice}
              </p>
            )}
            <button className="button dark-button" disabled={busy}>
              {busy ? "Opening…" : "Open my desk"}
              <ArrowRight size={15} />
            </button>
          </form>
        </div>
      </section>
    );
  return (
    <div className="studio-shell">
      <header className="studio-top">
        <div>
          <p className="rubric">
            <Feather size={14} />
            Private correspondence
          </p>
          <h1>Writing studio</h1>
        </div>
        <div className="actions">
          <button
            className="text-link"
            disabled={busy}
            onClick={() =>
              void act(async () => {
                await request("/api/admin/auth", "DELETE");
                setSession("closed");
                setActive(null);
                setRecords([]);
                setLinks({});
              })
            }
          >
            <LogOut size={14} />
            Sign out
          </button>
          <button className="button dark-button" disabled={busy} onClick={() => void create()}>
            <Plus size={15} />
            New letter
          </button>
        </div>
      </header>
      <div className="studio-layout">
        <aside className="letter-index">
          <div className="index-head">
            <h2>Your letters</h2>
            <button
              aria-label="Refresh letters and replies"
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  const items = await load();
                  if (active && items) setActive(items.find((r) => r.id === active.id) || null);
                })
              }
            >
              <RefreshCw size={15} />
            </button>
          </div>
          <input
            aria-label="Find a recipient"
            type="search"
            placeholder="Find a recipient…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <div className="index-items">
            {filtered.map((r) => (
              <button
                key={r.id}
                disabled={busy}
                aria-current={active?.id === r.id ? "true" : undefined}
                onClick={() => {
                  if (active?.id !== r.id) void act(async () => select(r));
                }}
              >
                <span>{r.recipient_name || "Untitled letter"}</span>
                <small>
                  {deliveryLabel(r)}
                  {r.replies?.length
                    ? ` · ${r.replies.length} ${r.replies.length === 1 ? "reply" : "replies"}`
                    : ""}
                </small>
                <ChevronRight size={15} />
              </button>
            ))}
            {!filtered.length && (
              <p>{filter ? "No matching recipients." : "Your letters will appear here."}</p>
            )}
          </div>
          <button className="archive-toggle" aria-pressed={archived} onClick={() => setArchived(!archived)}>
            <Archive size={14} />
            {archived ? "Hide archived" : "Show archived"}
          </button>
        </aside>
        <section className="editor-desk" aria-label="Letter editor">
          {notice && (
            <div className="notice" role="status">
              {notice}
              {save === "error" && (
                <button
                  className="text-link"
                  onClick={() => {
                    setNotice("");
                    void flush();
                  }}
                >
                  Retry save
                </button>
              )}
            </div>
          )}
          {active ? (
            <StudioEditor
              key={active.id}
              item={active}
              edit={edit}
              busy={busy}
              setBusy={setBusy}
              notify={setNotice}
              shareUrl={links[active.id]}
              share={share}
              remove={remove}
              duplicate={() => void create(active.id)}
              isSaved={save === "saved"}
              saved={
                <span className="save-status" role="status">
                  {save === "saved" && <Check size={13} />}
                  {save === "saved"
                    ? "Changes saved"
                    : save === "saving"
                      ? "Saving…"
                      : "Save needs attention"}
                </span>
              }
            />
          ) : (
            <div className="blank-desk">
              <Postmark />
              <BookOpen size={26} strokeWidth={1.1} />
              <h2>{records.length ? "Choose a letter" : "Your first envelope"}</h2>
              <p>
                {records.length
                  ? "Open a recipient’s letter from your collection."
                  : "Start with a name and a blank sheet of paper."}
              </p>
              <button className="button" disabled={busy} onClick={() => void create()}>
                <Feather size={15} />
                Write a new letter
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
