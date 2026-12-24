import Link from "next/link";
import { ArrowUpRight, Mail, PenLine, Sprout } from "lucide-react";

export function Imprint({ link = false }: { link?: boolean }) {
  const mark = (
    <>
      <span className="imprint-mark" aria-hidden="true">
        <Mail size={22} strokeWidth={1.35} />
        <i>✦</i>
      </span>
      <span>
        Dear You<span className="imprint-period">.</span>
      </span>
    </>
  );
  return link ? (
    <Link className="imprint" href="/" aria-label="Dear You home">
      {mark}
    </Link>
  ) : (
    <span className="imprint">{mark}</span>
  );
}

export function Masthead({ studio = false }: { studio?: boolean }) {
  return (
    <header className="masthead">
      <div className="masthead-inner">
        <Imprint link />
        <span className="mast-date">Christmas 2026</span>
        <nav aria-label="Main navigation">
          <Link className="keepsake-nav" aria-current={studio ? undefined : "page"} href="/">
            The keepsake
          </Link>
          <Link className="desk-nav" aria-current={studio ? "page" : undefined} href="/studio">
            <PenLine size={15} />
            Writing studio
            <ArrowUpRight size={14} />
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function Postmark() {
  return (
    <div aria-hidden="true" className="postmark">
      <span>CHRISTMAS POST</span>
      <Sprout size={18} strokeWidth={1.2} />
      <b>25 DEC</b>
      <small>2026</small>
    </div>
  );
}

export function DeskPhoto() {
  return (
    <picture className="desk-photo">
      <source media="(max-width: 740px)" srcSet="/art/december-desk-small.webp" />
      <img
        width="1450"
        height="967"
        fetchPriority="high"
        src="/art/december-desk.webp"
        alt="An ivory envelope sealed with red wax and a fir sprig on the writing desk."
      />
    </picture>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <Imprint />
      <span>Christmas correspondence, 2026</span>
    </footer>
  );
}
