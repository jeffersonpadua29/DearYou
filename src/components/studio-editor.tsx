"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Copy,
  Eye,
  ImagePlus,
  Link2,
  Music2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { chapterNames, type Chapter } from "@/lib/chapters";
import { deliveryLabel, localDateTimeToIso, timezoneOptions, toLocalDateTime } from "@/lib/delivery";
import { spotifyEmbedUrl } from "@/lib/spotify";
import type { ExperienceContent, ExperienceRecord, Memory, Wish } from "@/lib/types";
import { ReaderBook } from "./reader-book";

type Props = {
  item: ExperienceRecord;
  edit: (record: ExperienceRecord) => void;
  busy: boolean;
  setBusy: (value: boolean) => void;
  notify: (message: string) => void;
  shareUrl?: string;
  share: (action: "create" | "revoke") => void;
  remove: () => void;
  duplicate: () => void;
  saved: ReactNode;
  isSaved: boolean;
};
type MediaKind = "letter" | "memory" | "music" | "ambience";

function Field({
  name,
  value,
  change,
  max,
  rows,
  placeholder,
}: {
  name: string;
  value: string;
  change: (v: string) => void;
  max: number;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <label>
      {name}
      {rows ? (
        <textarea
          rows={rows}
          value={value}
          maxLength={max}
          placeholder={placeholder}
          onChange={(e) => change(e.target.value)}
        />
      ) : (
        <input
          value={value}
          maxLength={max}
          placeholder={placeholder}
          onChange={(e) => change(e.target.value)}
        />
      )}
    </label>
  );
}

function NotesEditor({
  title,
  noun,
  items,
  change,
}: {
  title: string;
  noun: string;
  items: Wish[];
  change: (items: Wish[]) => void;
}) {
  function update(index: number, patch: Partial<Wish>) {
    change(items.map((n, i) => (i === index ? { ...n, ...patch } : n)));
  }
  return (
    <section className="editor-group">
      <h3>{title}</h3>
      {items.map((n, i) => (
        <fieldset className="enclosure-fields" key={i}>
          <legend>
            {noun} {i + 1}
          </legend>
          <Field name="Title" value={n.title} max={120} change={(v) => update(i, { title: v })} />
          <Field
            name="Message"
            value={n.message}
            rows={2}
            max={1000}
            change={(v) => update(i, { message: v })}
          />
          <button className="text-link" type="button" onClick={() => change(items.filter((_, j) => j !== i))}>
            <Trash2 size={13} />
            Remove {noun.toLowerCase()}
          </button>
        </fieldset>
      ))}
      <button
        className="button"
        type="button"
        disabled={items.length >= 30}
        onClick={() => change([...items, { title: "", message: "" }])}
      >
        <Plus size={14} />
        Add {noun.toLowerCase()}
      </button>
    </section>
  );
}

function DraftPreview({
  c,
  close,
  savedUrl,
}: {
  c: ExperienceContent;
  close: () => void;
  savedUrl?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog className="draft-preview" ref={dialog} aria-label="Live recipient preview" onCancel={close}>
      <div className="preview-bar">
        <span>
          <Eye size={15} />
          Live recipient preview
        </span>
        {savedUrl && (
          <a className="text-link saved-preview" href={savedUrl} target="_blank" rel="noreferrer">
            Open saved preview
          </a>
        )}
        <button className="button" onClick={close}>
          <X size={15} />
          Back to editing
        </button>
      </div>
      <ReaderBook content={c} spotifyEmbed={spotifyEmbedUrl(c.spotifyUrl)} />
    </dialog>
  );
}

export function StudioEditor({
  item,
  edit,
  busy,
  setBusy,
  notify,
  shareUrl,
  share,
  remove,
  duplicate,
  saved,
  isSaved,
}: Props) {
  const [tab, setTab] = useState<"Letter" | "Enclosures" | "Design" | "Delivery">("Letter");
  const [preview, setPreview] = useState(false);
  const [writingView, setWritingView] = useState(false);
  const chooser = useRef<HTMLInputElement>(null);
  const target = useRef<{ kind: MediaKind; index?: number }>({ kind: "letter" });
  const c = item.content;
  const update = (patch: Partial<ExperienceContent>) => edit({ ...item, content: { ...c, ...patch } });
  function memory(index: number, patch: Partial<Memory>) {
    update({ memories: c.memories.map((m, i) => (i === index ? { ...m, ...patch } : m)) });
  }
  function choose(kind: MediaKind, index?: number) {
    if (!chooser.current) return;
    target.current = { kind, index };
    chooser.current.accept =
      kind === "music" || kind === "ambience"
        ? "audio/mpeg,audio/mp4,audio/ogg,audio/wav"
        : "image/jpeg,image/png,image/webp,image/avif";
    chooser.current.click();
  }
  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      notify("Choose a file of 4 MB or smaller.");
      return;
    }
    const { kind, index } = target.current;
    setBusy(true);
    notify("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("experienceId", item.id);
      const response = await fetch("/api/admin/media", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Upload failed.");
      if (kind === "memory" && index !== undefined)
        memory(index, { imagePath: result.path, imageUrl: result.url });
      else if (kind === "letter") update({ letterImagePath: result.path, letterImageUrl: result.url });
      else if (kind === "music") update({ musicPath: result.path, musicUrl: result.url });
      else update({ ambiencePath: result.path, ambienceUrl: result.url });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }
  function move(index: number, by: number) {
    const order = [...c.chapterOrder];
    const to = index + by;
    if (to < 0 || to >= order.length) return;
    [order[index], order[to]] = [order[to], order[index]];
    update({ chapterOrder: order });
  }
  function delivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const timezone = String(form.get("timezone")).trim();
      new Intl.DateTimeFormat(undefined, { timeZone: timezone });
      const date = String(form.get("date") || "");
      const scheduled = localDateTimeToIso(date, timezone);
      if (scheduled && toLocalDateTime(scheduled, timezone) !== date)
        throw new Error("That local time does not exist in this time zone. Choose another time.");
      const status = form.get("status") as ExperienceRecord["status"];
      if (status === "published" && !c.recipientName.trim())
        throw new Error("Add a recipient’s name before publishing.");
      edit({ ...item, status, timezone, scheduled_at: scheduled });
    } catch (e) {
      notify(
        e instanceof RangeError
          ? "Enter a recognized time zone."
          : e instanceof Error
            ? e.message
            : "Check the delivery time.",
      );
    }
  }
  return (
    <>
      <div className="editor-title">
        <div>
          {saved}
          <h2>{c.recipientName ? `For ${c.recipientName}` : "Untitled letter"}</h2>
        </div>
        <button className="button" type="button" onClick={() => setPreview(true)}>
          <Eye size={15} />
          Live preview
        </button>
      </div>
      <nav className="editor-tabs" aria-label="Editor sections">
        {(["Letter", "Enclosures", "Design", "Delivery"] as const).map((t) => (
          <button key={t} aria-current={tab === t ? "page" : undefined} onClick={() => setTab(t)}>
            {t}
            {t === "Delivery" && item.replies?.length ? ` (${item.replies.length})` : ""}
          </button>
        ))}
      </nav>
      <fieldset className="editor-fields" disabled={busy}>
        <legend className="sr-only">{tab}</legend>
        {tab === "Letter" && (
          <>
            <div className="paired-fields">
              <Field
                name="Recipient’s name"
                max={80}
                value={c.recipientName}
                change={(v) => update({ recipientName: v })}
              />
              <Field
                name="Nickname (optional)"
                max={80}
                value={c.nickname}
                change={(v) => update({ nickname: v })}
              />
            </div>
            <div className="manuscript">
              <div className="manuscript-top">
                <span>December 2026</span>
                <button type="button" aria-pressed={writingView} onClick={() => setWritingView(!writingView)}>
                  {writingView ? "Edit manuscript" : "Read manuscript"}
                </button>
              </div>
              <h3>Dear {c.nickname || c.recipientName || "you"},</h3>
              {writingView ? (
                <div className="manuscript-read">
                  <Manuscript text={c.letter} />
                </div>
              ) : (
                <textarea
                  aria-label="Letter manuscript"
                  rows={10}
                  maxLength={30000}
                  placeholder="What would you like them to keep?"
                  value={c.letter}
                  onChange={(e) => update({ letter: e.target.value })}
                />
              )}
              <Field
                name="Your sign-off"
                value={c.signature}
                change={(v) => update({ signature: v })}
                max={160}
              />
            </div>
            <p className="field-help">Use blank lines for paragraphs, *italics*, and **bold**.</p>
            <section className="editor-group">
              <h3>The opening and farewell</h3>
              <Field
                name="Words on the envelope"
                value={c.openingMessage}
                change={(v) => update({ openingMessage: v })}
                rows={3}
                max={3000}
              />
              <Field
                name="Before the letter"
                value={c.introduction}
                change={(v) => update({ introduction: v })}
                rows={3}
                max={5000}
              />
              <Field
                name="Closing message"
                value={c.closing}
                change={(v) => update({ closing: v })}
                rows={4}
                max={5000}
              />
            </section>
          </>
        )}
        {tab === "Enclosures" && (
          <>
            <section className="editor-group">
              <h3>Photographs & memories</h3>
              <Field
                name="Album introduction"
                value={c.memoriesNote}
                change={(v) => update({ memoriesNote: v })}
                max={2000}
                rows={2}
              />
              {c.memories.map((m, i) => (
                <fieldset className="enclosure-fields" key={i}>
                  <legend>Memory {i + 1}</legend>
                  <div className="paired-fields">
                    <Field
                      name="Caption"
                      max={1000}
                      value={m.caption}
                      change={(v) => memory(i, { caption: v })}
                    />
                    <Field
                      name="Date or occasion"
                      max={80}
                      value={m.date || ""}
                      change={(v) => memory(i, { date: v })}
                    />
                  </div>
                  <Field
                    name="What you remember"
                    rows={2}
                    max={2000}
                    value={m.detail || ""}
                    change={(v) => memory(i, { detail: v })}
                  />
                  {m.imageUrl && (
                    <Image
                      className="attached-photo"
                      width={240}
                      height={180}
                      alt={m.caption || "Attached memory"}
                      src={m.imageUrl}
                      unoptimized
                    />
                  )}
                  <div className="actions">
                    <button className="button" onClick={() => choose("memory", i)}>
                      <ImagePlus size={14} />
                      {m.imageUrl ? "Replace photo" : "Attach photo"}
                    </button>
                    {(m.imagePath || m.imageUrl) && (
                      <button
                        className="text-link"
                        onClick={() => memory(i, { imagePath: undefined, imageUrl: undefined })}
                      >
                        Detach photo
                      </button>
                    )}
                    <button
                      className="text-link"
                      onClick={() => update({ memories: c.memories.filter((_, j) => j !== i) })}
                    >
                      Remove memory
                    </button>
                  </div>
                </fieldset>
              ))}
              <button
                className="button"
                disabled={c.memories.length >= 30}
                onClick={() => update({ memories: [...c.memories, { caption: "" }] })}
              >
                <Plus size={14} />
                Add memory
              </button>
            </section>
            <section className="editor-group">
              <h3>A photograph with the letter</h3>
              {c.letterImageUrl && (
                <Image
                  className="attached-photo"
                  src={c.letterImageUrl}
                  width={240}
                  height={180}
                  alt="Letter attachment"
                  unoptimized
                />
              )}
              <div className="actions">
                <button className="button" onClick={() => choose("letter")}>
                  <ImagePlus size={14} />
                  {c.letterImagePath ? "Replace letter photo" : "Attach letter photo"}
                </button>
                {c.letterImagePath && (
                  <button
                    className="text-link"
                    onClick={() => update({ letterImagePath: "", letterImageUrl: undefined })}
                  >
                    Detach photo
                  </button>
                )}
              </div>
            </section>
            <NotesEditor
              title="Things you appreciate"
              noun="Note"
              items={c.appreciations}
              change={(v) => update({ appreciations: v })}
            />
            <NotesEditor
              title="Wishes for 2027"
              noun="Wish"
              items={c.wishes}
              change={(v) => update({ wishes: v })}
            />
            <section className="editor-group">
              <h3>A hidden note</h3>
              <Field
                name="Clue on the fold"
                value={c.secretLabel}
                change={(v) => update({ secretLabel: v })}
                max={120}
              />
              <Field
                name="Hidden message"
                value={c.secretMessage}
                change={(v) => update({ secretMessage: v })}
                max={2000}
                rows={3}
              />
            </section>
            <section className="editor-group">
              <h3>Sound at the desk</h3>
              <p className="field-help">
                Your recipient chooses when to listen. Each upload can be up to 4 MB.
              </p>
              {(
                [
                  { kind: "music", path: c.musicPath, url: c.musicUrl },
                  { kind: "ambience", path: c.ambiencePath, url: c.ambienceUrl },
                ] as const
              ).map(({ kind: k, path, url }) => (
                <div className="audio-row" key={k}>
                  <div className="actions">
                    <button className="button" onClick={() => choose(k)}>
                      <Music2 size={14} />
                      {path ? "Replace" : "Attach"} {k === "music" ? "recording" : "ambient sound"}
                    </button>
                    {path && (
                      <button
                        className="text-link"
                        onClick={() =>
                          update(
                            k === "music"
                              ? { musicPath: "", musicUrl: undefined }
                              : { ambiencePath: "", ambienceUrl: undefined },
                          )
                        }
                      >
                        Detach
                      </button>
                    )}
                  </div>
                  {url && <audio controls preload="none" src={url} />}
                </div>
              ))}
              <Field
                name="Spotify track or episode link"
                value={c.spotifyUrl}
                change={(v) => update({ spotifyUrl: v })}
                max={400}
              />
              <Field
                name="Note beside the song"
                value={c.spotifyNote}
                change={(v) => update({ spotifyNote: v })}
                max={400}
              />
            </section>
          </>
        )}
        {tab === "Design" && (
          <>
            <section className="editor-group">
              <h3>Stationery</h3>
              <div className="paired-fields">
                <label>
                  Opening composition
                  <select
                    value={c.openingStyle || "envelope"}
                    onChange={(e) =>
                      update({ openingStyle: e.target.value as ExperienceContent["openingStyle"] })
                    }
                  >
                    <option value="envelope">Wax-sealed envelope</option>
                    <option value="bookplate">Personal bookplate</option>
                  </select>
                </label>
                <label>
                  Closing scene
                  <select
                    value={c.closingStyle || "nightfall"}
                    onChange={(e) =>
                      update({ closingStyle: e.target.value as ExperienceContent["closingStyle"] })
                    }
                  >
                    <option value="nightfall">December nightfall</option>
                    <option value="postscript">Paper postscript</option>
                  </select>
                </label>
              </div>
              <div className="ink-swatches">
                {(["pine", "wine", "gold", "paper"] as const).map((k) => (
                  <label key={k}>
                    {k}
                    <input
                      type="color"
                      aria-label={`${k} theme color`}
                      value={c.theme[k]}
                      onChange={(e) => update({ theme: { ...c.theme, [k]: e.target.value } })}
                    />
                  </label>
                ))}
              </div>
            </section>
            <section className="editor-group">
              <h3>Chapter sequence</h3>
              <p className="field-help">
                Choose which chapters to include and their reading order. Empty chapters are skipped.
              </p>
              <ol className="chapter-list">
                {c.chapterOrder.map((id, i) => (
                  <li key={id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={c.chapters[id] !== false}
                        onChange={(e) => update({ chapters: { ...c.chapters, [id]: e.target.checked } })}
                      />
                      {chapterNames[id as Chapter]}
                    </label>
                    <button
                      aria-label={`Move ${chapterNames[id as Chapter]} up`}
                      disabled={!i}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      aria-label={`Move ${chapterNames[id as Chapter]} down`}
                      disabled={i === c.chapterOrder.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown size={15} />
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}
        {tab === "Delivery" && (
          <>
            <form className="editor-group" onSubmit={delivery}>
              <h3>Delivery</h3>
              <p className="delivery-status">
                {deliveryLabel(item)}
                {item.opened_at && ` · First opened ${new Date(item.opened_at).toLocaleDateString()}`}
              </p>
              <label>
                Letter status
                <select name="status" defaultValue={item.status}>
                  <option value="draft">Private draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
              <div className="paired-fields">
                <label>
                  Open after (optional)
                  <input
                    type="datetime-local"
                    name="date"
                    defaultValue={toLocalDateTime(item.scheduled_at, item.timezone)}
                  />
                </label>
                <label>
                  Time zone
                  <input name="timezone" list="zones" defaultValue={item.timezone} required />
                  <datalist id="zones">
                    {timezoneOptions.map((z) => (
                      <option key={z} value={z} />
                    ))}
                  </datalist>
                </label>
              </div>
              <button className="button dark-button" type="submit">
                Save delivery settings
              </button>
            </form>
            <section className="editor-group">
              <h3>Recipient link</h3>
              {shareUrl ? (
                <label>
                  Private address
                  <input readOnly value={shareUrl} onFocus={(e) => e.currentTarget.select()} />
                </label>
              ) : (
                <p className="field-help">
                  {item.share_token_hash
                    ? "A private link already exists. Replacing it gives you a new address to copy."
                    : "Create a link for this recipient when you are ready."}
                </p>
              )}
              <div className="actions">
                {shareUrl && (
                  <button
                    className="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(shareUrl);
                        notify("Private link copied.");
                      } catch {
                        notify("Select the private address and copy it.");
                      }
                    }}
                  >
                    <Copy size={14} />
                    Copy link
                  </button>
                )}
                <button className="button" onClick={() => share("create")}>
                  <Link2 size={14} />
                  {item.share_token_hash ? "Replace link" : "Create link"}
                </button>
                {item.share_token_hash && (
                  <button className="text-link" onClick={() => share("revoke")}>
                    Revoke link
                  </button>
                )}
              </div>
            </section>
            <section className="editor-group">
              <h3>Private replies</h3>
              {item.replies?.length ? (
                item.replies.map((r) => (
                  <blockquote className="received-note" key={r.id}>
                    <p>{r.message}</p>
                    <footer>
                      {r.sender_name || "Your recipient"} · {new Date(r.created_at).toLocaleDateString()}
                    </footer>
                  </blockquote>
                ))
              ) : (
                <p className="field-help">Replies to this letter will appear here.</p>
              )}
            </section>
            <div className="actions">
              <button className="button" onClick={duplicate}>
                <Copy size={14} />
                Duplicate letter
              </button>
              <button className="text-link" onClick={remove}>
                <Trash2 size={14} />
                Delete letter
              </button>
            </div>
          </>
        )}
      </fieldset>
      <input
        type="file"
        hidden
        ref={chooser}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void upload(file);
        }}
      />
      {preview && (
        <DraftPreview
          c={c}
          savedUrl={isSaved ? `/preview/${item.id}` : undefined}
          close={() => setPreview(false)}
        />
      )}
    </>
  );
}

function Manuscript({ text }: { text: string }) {
  return text ? (
    <div className="letter-markdown">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  ) : (
    <p>
      <BookOpen size={18} /> Your manuscript is still blank.
    </p>
  );
}
