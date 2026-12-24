import { AdminConsole } from "@/components/admin-console";
import { Snowfall } from "@/components/snowfall";
import Link from "next/link";

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <Snowfall />
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-7 sm:px-10">
        <Link aria-label="Dear You home" className="font-[var(--font-display)] text-xl tracking-tight text-[var(--paper-light)]" href="/">
          dear you<span className="text-[var(--gold)]">.</span>
        </Link>
        <span className="hidden text-xs tracking-wide text-[rgba(240,233,216,.55)] sm:block">A private little Christmas desk</span>
        <span className="handwriting text-2xl text-[var(--gold-light)]">Christmas, 2026</span>
      </header>
      <section className="relative z-10 mx-auto grid min-h-[calc(100vh-90px)] w-full max-w-7xl items-center gap-12 px-6 pb-16 pt-5 sm:px-10 lg:grid-cols-[1.05fr_.95fr] lg:gap-20">
        <div className="max-w-xl pb-2">
          <div className="mb-7 flex items-center gap-3 text-[var(--gold-light)]">
            <span className="h-px w-9 bg-[var(--gold)]" />
            <p className="text-[11px] tracking-[.22em]">MADE FOR SOMEONE, ALWAYS</p>
          </div>
          <h1 className="font-[var(--font-display)] text-[clamp(3.2rem,7.1vw,6.6rem)] leading-[.99] tracking-[-.045em] text-[var(--paper-light)]">
            A little piece
            <br />
            of Christmas,
            <br />
            <span className="font-normal italic text-[var(--gold-light)]">made just for you.</span>
          </h1>
          <p className="mt-8 max-w-md text-[15px] leading-7 text-[rgba(240,233,216,.69)]">
            A quiet place to gather the small things that mattered — a memory, a few words, a letter someone can keep.
          </p>
          <div className="mt-10 flex items-center gap-5">
            <span className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(196,166,106,.55)] text-[var(--gold-light)]" aria-hidden="true">
              <span className="absolute h-3 w-3 rotate-45 border border-[var(--gold-light)]" />
              <span className="absolute h-7 w-px rotate-45 bg-[var(--gold)] opacity-70" />
            </span>
            <p className="handwriting text-[25px] leading-tight text-[var(--gold-light)]">For the people who made your year.</p>
          </div>
          <Link className="mt-9 inline-flex min-h-11 items-center gap-2 border-b border-[rgba(226,207,157,.45)] px-1 text-sm text-[var(--gold-light)] transition-colors hover:text-white" href="#private-desk">Come to the private desk <span aria-hidden="true">↓</span></Link>
          <p className="mt-16 border-l border-[rgba(196,166,106,.35)] pl-4 text-xs leading-6 text-[rgba(240,233,216,.45)]">
            PRIVATE BY DESIGN
            <br />
            Only the people you choose will ever find their way here.
          </p>
        </div>
        <div className="relative w-full max-w-[500px] justify-self-center lg:justify-self-end">
          <div className="absolute -left-7 top-14 hidden h-40 w-40 rounded-full bg-[rgba(159,119,67,.08)] blur-3xl sm:block" />
          <div className="relative rotate-[-1.2deg] rounded-[3px] border border-[rgba(230,216,185,.24)] bg-[#d6c6a4] p-2.5 shadow-[0_35px_80px_rgba(2,9,6,.45)]">
            <div className="paper-grain relative flex min-h-[420px] flex-col items-center justify-center overflow-hidden border border-[rgba(84,67,44,.19)] bg-[linear-gradient(145deg,#e9dfc8,#d8c8a9)] px-7 text-center sm:min-h-[490px]">
              <span className="absolute left-6 top-5 h-5 w-5 border-l border-t border-[#9f8c66] opacity-60" />
              <span className="absolute right-6 top-5 h-5 w-5 border-r border-t border-[#9f8c66] opacity-60" />
              <span className="absolute bottom-5 left-6 h-5 w-5 border-b border-l border-[#9f8c66] opacity-60" />
              <span className="absolute bottom-5 right-6 h-5 w-5 border-b border-r border-[#9f8c66] opacity-60" />
              <p className="font-[var(--font-display)] text-xs tracking-[.18em] text-[#70644e]">FOR SOMEONE I’M GRATEFUL FOR</p>
              <p className="handwriting mt-7 text-[clamp(3rem,8vw,5.2rem)] leading-none text-[#34382e]">Dear you,</p>
              <div className="my-7 h-px w-12 bg-[#9f8c66]" />
              <p className="max-w-xs font-[var(--font-display)] text-[21px] leading-[1.55] text-[#49473c]">
                I kept a little piece of this year for you.
              </p>
              <div className="mt-10 flex h-14 w-14 items-center justify-center rounded-full border border-[#986654]/50 bg-[#762f39] shadow-[inset_0_1px_3px_rgba(255,255,255,.25),0_5px_13px_rgba(71,33,23,.22)]">
                <span className="font-[var(--font-display)] text-xl text-[#e2cf9d]">d</span>
              </div>
              <p className="handwriting mt-3 text-[22px] text-[#766445]">with love, always</p>
            </div>
          </div>
          <div className="absolute -bottom-5 -right-3 h-24 w-24 rotate-[12deg] rounded-full border border-[rgba(196,166,106,.25)] sm:-right-8">
            <div className="absolute inset-2 rounded-full border border-dashed border-[rgba(196,166,106,.26)]" />
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-[var(--font-display)] text-lg italic text-[rgba(226,207,157,.68)]">’26</span>
          </div>
        </div>
      </section>
      <section className="relative z-10 mx-auto w-full max-w-7xl px-6 pb-24 sm:px-10">
        <AdminConsole />
      </section>
      <footer className="relative z-10 border-t border-[rgba(240,233,216,.08)] px-6 py-6 text-center text-xs text-[rgba(240,233,216,.43)]">
        Made with love, for the people who made your year.
      </footer>
    </main>
  );
}
