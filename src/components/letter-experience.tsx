"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Imprint, Postmark } from "./stationery";
import { ReaderBook } from "./reader-book";
import { prepareContent } from "@/lib/chapters";
import type { ExperienceContent } from "@/lib/types";

type LetterResult =
  | { state: "ready"; content: ExperienceContent; spotifyEmbed: string | null }
  | { state: "scheduled"; scheduledAt: string; timezone: string; recipientName: string };

export function LetterExperience({ token, previewId }: { token?: string; previewId?: string }) {
  const [result, setResult] = useState<LetterResult | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(0);
  const endpoint = previewId ? `/api/admin/experiences/${previewId}/preview` : `/api/letter/${token}`;
  useEffect(() => {
    const controller = new AbortController();
    let refresh: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const response = await fetch(endpoint, { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Please try opening your letter again.");
        if (controller.signal.aborted) return;
        setError("");
        setResult(data.state === "ready" ? { ...data, content: prepareContent(data.content) } : data);
        setNow(Date.now());
        if (data.state === "scheduled") {
          const delay = Math.max(1000, Date.parse(data.scheduledAt) - Date.now() + 250);
          refresh = setTimeout(load, Math.min(delay, 2_147_000_000));
        }
      } catch (failure) {
        if (!controller.signal.aborted)
          setError(failure instanceof Error ? failure.message : "Please try again.");
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(refresh);
    };
  }, [endpoint, attempt]);
  useEffect(() => {
    if (result?.state !== "scheduled") return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [result]);
  if (!error && result?.state === "ready")
    return (
      <main>
        <ReaderBook content={result.content} token={token} spotifyEmbed={result.spotifyEmbed} />
      </main>
    );
  const scheduled = !error && result?.state === "scheduled" ? result : null;
  const seconds = scheduled ? Math.max(0, Math.ceil((Date.parse(scheduled.scheduledAt) - now) / 1000)) : 0;
  return (
    <main className="reader-state">
      <div className="reader-state-sheet">
        <Imprint />
        <Postmark />
        {error ? (
          <>
            <h1>{previewId ? "The preview is closed." : "This envelope is unavailable."}</h1>
            <p role="alert">{error}</p>
            <div className="actions">
              <button
                className="button"
                onClick={() => {
                  setError("");
                  setResult(null);
                  setAttempt((a) => a + 1);
                }}
              >
                Try again
              </button>
              <Link className="text-link" href={previewId ? "/studio" : "/"}>
                {previewId ? "Writing studio" : "Dear You home"}
              </Link>
            </div>
          </>
        ) : scheduled ? (
          <>
            <p className="script">For {scheduled.recipientName || "you"},</p>
            <h1>
              Open on{" "}
              {new Intl.DateTimeFormat(undefined, {
                month: "long",
                day: "numeric",
                timeZone: scheduled.timezone,
              }).format(new Date(scheduled.scheduledAt))}
              .
            </h1>
            <p>
              Your letter will open on{" "}
              {new Intl.DateTimeFormat(undefined, {
                dateStyle: "long",
                timeStyle: "short",
                timeZone: scheduled.timezone,
              }).format(new Date(scheduled.scheduledAt))}{" "}
              ({scheduled.timezone}).
            </p>
            <div className="countdown" role="timer">
              {[
                [Math.floor(seconds / 86400), "days"],
                [Math.floor(seconds / 3600) % 24, "hours"],
                [Math.floor(seconds / 60) % 60, "minutes"],
                [seconds % 60, "seconds"],
              ].map(([n, label]) => (
                <span key={label}>
                  <b>{String(n).padStart(2, "0")}</b>
                  {label}
                </span>
              ))}
            </div>
          </>
        ) : (
          <h1 role="status">Finding your envelope…</h1>
        )}
      </div>
    </main>
  );
}
